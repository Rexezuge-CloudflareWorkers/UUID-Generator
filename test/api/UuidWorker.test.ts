import { resetRateLimitForTests } from '@rexezuge/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '@uuid-generator/api';
import { RATE_LIMIT_MAX_REQUESTS, RATE_LIMIT_WINDOW_MS } from '@uuid-generator/api/UuidWorker';

/**
 * The worker as the platform drives it: one `fetch` per request, through the
 * whole stack — CORS, security headers, the limiter, chanfana and the routes —
 * so a header or a status that only exists in the wiring is asserted here.
 */

const CLIENT_IP = '203.0.113.7';
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

function createContext(): ExecutionContext {
  return { waitUntil: vi.fn(), passThroughOnException: vi.fn() } as unknown as ExecutionContext;
}

function fetchWorker(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (!headers.has('CF-Connecting-IP')) {
    headers.set('CF-Connecting-IP', CLIENT_IP);
  }
  const request = new Request(`https://uuid.example${path}`, { ...init, headers });
  return worker.fetch(request, {} as Env, createContext());
}

beforeEach(() => {
  consoleErrorSpy.mockClear();
  resetRateLimitForTests();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(0));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('GET /api/uuid', () => {
  it('generates one v4 UUID by default', async () => {
    const response = await fetchWorker('/api/uuid');

    expect(response.status).toBe(200);
    const body = (await response.json()) as { uuids: string[] };
    expect(body.uuids).toHaveLength(1);
    expect(body.uuids[0]).toMatch(UUID_V4);
  });

  it('honours the requested count', async () => {
    const response = await fetchWorker('/api/uuid?count=3');

    const body = (await response.json()) as { uuids: string[] };
    expect(body.uuids).toHaveLength(3);
    expect(new Set(body.uuids).size).toBe(3);
  });

  it('honours both first-character constraints', async () => {
    const letters = await fetchWorker('/api/uuid?count=5&startWithLetter=true');
    const numbers = await fetchWorker('/api/uuid?count=5&startWithNumber=true');

    const letterBody = (await letters.json()) as { uuids: string[] };
    const numberBody = (await numbers.json()) as { uuids: string[] };
    expect(letterBody.uuids).toHaveLength(5);
    for (const uuid of letterBody.uuids) expect(uuid).toMatch(/^[A-Z]/i);
    for (const uuid of numberBody.uuids) expect(uuid).toMatch(/^\d/);
  });

  it('marks the response as no-store and nosniff', async () => {
    const response = await fetchWorker('/api/uuid');

    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  it('answers cross-origin callers and their preflight', async () => {
    const response = await fetchWorker('/api/uuid', { headers: { Origin: 'https://example.com' } });
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');

    const preflight = await fetchWorker('/api/uuid', {
      method: 'OPTIONS',
      headers: { Origin: 'https://example.com', 'Access-Control-Request-Method': 'GET' },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it.each([
    ['count=0', 'Count must be between 1 and 200.'],
    ['count=201', 'Count must be between 1 and 200.'],
    ['count=many', 'count'],
  ])('rejects an invalid %s', async (query, message) => {
    const response = await fetchWorker(`/api/uuid?${query}`);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      Exception: { Type: 'BadRequest', Message: expect.stringContaining(message) },
    });
  });

  it('rejects a flag that is not a boolean literal', async () => {
    const response = await fetchWorker('/api/uuid?startWithLetter=yes');

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      Exception: { Type: 'BadRequest', Message: expect.stringContaining('startWithLetter') },
    });
  });

  it('rejects the both-flags combination', async () => {
    const response = await fetchWorker('/api/uuid?startWithLetter=true&startWithNumber=true');

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      Exception: { Type: 'BadRequest', Message: expect.stringContaining('cannot both be true') },
    });
  });
});

describe('GET /api/uuid/batch', () => {
  it('generates one of each kind by default', async () => {
    const response = await fetchWorker('/api/uuid/batch');

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    const body = (await response.json()) as { random: string[]; startsWithLetter: string[]; startsWithNumber: string[] };
    expect(body.random).toHaveLength(1);
    expect(body.startsWithLetter).toHaveLength(1);
    expect(body.startsWithNumber).toHaveLength(1);
    expect(body.random[0]).toMatch(UUID_V4);
    expect(body.startsWithLetter[0]).toMatch(/^[A-Z]/i);
    expect(body.startsWithNumber[0]).toMatch(/^\d/);
  });

  it('honours the requested counts', async () => {
    const response = await fetchWorker('/api/uuid/batch?randomCount=2&letterCount=3&numberCount=4');

    const body = (await response.json()) as { random: string[]; startsWithLetter: string[]; startsWithNumber: string[] };
    expect(body.random).toHaveLength(2);
    expect(body.startsWithLetter).toHaveLength(3);
    expect(body.startsWithNumber).toHaveLength(4);
  });

  it('rejects a count outside 0-200', async () => {
    const response = await fetchWorker('/api/uuid/batch?randomCount=201');

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      Exception: { Type: 'BadRequest', Message: expect.stringContaining('Each count must be between 0 and 200.') },
    });
  });

  it.each([
    ['randomCount=0&letterCount=0&numberCount=0', 'At least one count must be greater than 0'],
    ['randomCount=100&letterCount=100&numberCount=1', 'the total cannot exceed 200'],
  ])('rejects an invalid total for %s', async (query, message) => {
    const response = await fetchWorker(`/api/uuid/batch?${query}`);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      Exception: { Type: 'BadRequest', Message: expect.stringContaining(message) },
    });
  });
});

describe('the worker boundary', () => {
  it('answers an unknown path with the JSON envelope', async () => {
    const response = await fetchWorker('/no-such-route');

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      Exception: { Type: 'NotFound', Message: 'No route matches GET /no-such-route.' },
    });
  });

  it('publishes the OpenAPI document for both routes', async () => {
    const response = await fetchWorker('/openapi.json');

    expect(response.status).toBe(200);
    const document = (await response.json()) as { paths?: Record<string, unknown> };
    expect(Object.keys(document.paths ?? {})).toEqual(expect.arrayContaining(['/api/uuid', '/api/uuid/batch']));
  });

  it('serves the docs page without no-store', async () => {
    const response = await fetchWorker('/docs');

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).not.toBe('no-store');
  });

  it('is a no-op when the platform invokes the schedule', async () => {
    const event = { cron: '0 0 * * *', scheduledTime: 0, noRetry: vi.fn() };

    await expect(worker.scheduled(event, {} as Env, createContext())).resolves.toBeUndefined();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});

describe('the rate limit', () => {
  it(`allows ${RATE_LIMIT_MAX_REQUESTS} requests and the next one is a 429`, async () => {
    for (let request = 0; request < RATE_LIMIT_MAX_REQUESTS; request += 1) {
      const response = await fetchWorker('/api/uuid?count=0');
      expect(response.status).toBe(400);
    }

    const throttled = await fetchWorker('/api/uuid?count=0');
    const retryAfterSeconds = RATE_LIMIT_WINDOW_MS / 1000;

    expect(throttled.status).toBe(429);
    expect(throttled.headers.get('Retry-After')).toBe(String(retryAfterSeconds));
    expect(await throttled.json()).toEqual({
      Exception: { Type: 'RateLimited', Message: `Too many requests. Retry after ${retryAfterSeconds}s.` },
    });
  });

  it('keys the budget per client address', async () => {
    for (let request = 0; request < RATE_LIMIT_MAX_REQUESTS; request += 1) {
      await fetchWorker('/api/uuid?count=0');
    }

    const otherClient = await fetchWorker('/api/uuid?count=0', { headers: { 'CF-Connecting-IP': '198.51.100.9' } });

    expect(otherClient.status).toBe(400);
  });
});
