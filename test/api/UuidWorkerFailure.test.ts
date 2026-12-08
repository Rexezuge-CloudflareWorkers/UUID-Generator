import { INTERNAL_SERVER_MESSAGE } from '@rexezuge/http';
import { resetRateLimitForTests } from '@rexezuge/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '@uuid-generator/api';

/**
 * The 5xx boundary, in its own file: `vi.mock` is per-file, so generation can
 * fail here without changing every other suite. The assertion this file exists
 * for is that the raw failure reaches neither the client nor the log.
 */

const { generateUUIDs } = vi.hoisted(() => ({ generateUUIDs: vi.fn() }));

vi.mock('@uuid-generator/api/lib/uuid', () => ({ generateUUIDs }));

const RAW_FAILURE = 'the UUID generator blew up with a caller identifier in the message';

const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

function createContext(): ExecutionContext {
  return { waitUntil: vi.fn(), passThroughOnException: vi.fn() } as unknown as ExecutionContext;
}

function fetchWorker(path: string, init?: RequestInit): Promise<Response> {
  return worker.fetch(new Request(`https://uuid.example${path}`, init), {} as Env, createContext());
}

/**
The kit logs a static message with type, status and request id — never the caught value.
*/
function expectStaticLog(): void {
  const logged = JSON.stringify(consoleErrorSpy.mock.calls);
  expect(logged).toContain('Request failed with a server error');
  expect(logged).not.toContain(RAW_FAILURE);
}

beforeEach(() => {
  resetRateLimitForTests();
  consoleErrorSpy.mockClear();
  generateUUIDs.mockReset();
  generateUUIDs.mockImplementation(() => {
    throw new Error(RAW_FAILURE);
  });
  vi.useFakeTimers();
  vi.setSystemTime(new Date(0));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('an unexpected generation failure', () => {
  it('is masked as a 500 on the single route', async () => {
    const response = await fetchWorker('/api/uuid');

    expect(response.status).toBe(500);
    const body = await response.text();
    expect(JSON.parse(body)).toEqual({ Exception: { Type: 'InternalError', Message: INTERNAL_SERVER_MESSAGE } });
    expect(body).not.toContain(RAW_FAILURE);

    expectStaticLog();
  });

  it('is masked as a 500 on the batch route', async () => {
    const response = await fetchWorker('/api/uuid/batch');

    expect(response.status).toBe(500);
    const body = await response.text();
    expect(JSON.parse(body)).toEqual({ Exception: { Type: 'InternalError', Message: INTERNAL_SERVER_MESSAGE } });
    expect(body).not.toContain(RAW_FAILURE);

    expectStaticLog();
  });
});
