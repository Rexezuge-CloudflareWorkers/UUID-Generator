import { ServiceError } from '@rexezuge/errors';
import { describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import { createUuidApi, UUID_BATCH_PATH, UUID_BATCH_QUERY } from '../../apps/web/src/lib/api';
import type { UuidBatchResponse } from '../../apps/web/src/lib/api';

/**
 * The API client over a fake transport: the GET it sends and the two failure
 * shapes it turns into one error type.
 */

const BATCH: UuidBatchResponse = {
  random: ['550e8400-e29b-41d4-a716-446655440000'],
  startsWithLetter: ['a50e8400-e29b-41d4-a716-446655440000'],
  startsWithNumber: ['150e8400-e29b-41d4-a716-446655440000'],
};

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Content-Type': 'application/json' } });
}

function createFetch(respond: () => Promise<Response>): Mock<FetchFn> {
  return vi.fn<FetchFn>().mockImplementation(respond);
}

function urlOf(call: [string, RequestInit?]): URL {
  return new URL(call[0], 'https://uuid.example');
}

describe('createUuidApi', () => {
  it('gets the batch endpoint with the fixed 1/1/1 query', async () => {
    const fetchFn = createFetch(() => Promise.resolve(jsonResponse(BATCH)));
    const api = createUuidApi(fetchFn);

    await api.generateBatch();

    expect(fetchFn).toHaveBeenCalledTimes(1);
    const call = fetchFn.mock.calls[0];
    const url = urlOf(call);
    expect(url.pathname).toBe(UUID_BATCH_PATH);
    for (const [key, value] of Object.entries(UUID_BATCH_QUERY)) {
      expect(url.searchParams.get(key)).toBe(String(value));
    }
  });

  it('returns the parsed batch', async () => {
    const api = createUuidApi(createFetch(() => Promise.resolve(jsonResponse(BATCH))));

    await expect(api.generateBatch()).resolves.toEqual(BATCH);
  });

  it('forwards the abort signal', async () => {
    const fetchFn = createFetch(() => Promise.resolve(jsonResponse(BATCH)));
    const api = createUuidApi(fetchFn);
    const controller = new AbortController();

    await api.generateBatch(controller.signal);

    expect(fetchFn.mock.calls[0][1]?.signal).toBe(controller.signal);
  });

  it('turns an HTTP failure into an error carrying the envelope message', async () => {
    const message = 'Invalid request parameters: count: Count must be between 1 and 200.';
    const api = createUuidApi(
      createFetch(() => Promise.resolve(jsonResponse({ Exception: { Type: 'BadRequest', Message: message } }, 400))),
    );

    await expect(api.generateBatch()).rejects.toMatchObject({ status: 400, message });
  });

  it('turns a transport failure into a 500-shaped error', async () => {
    const api = createUuidApi(createFetch(() => Promise.reject(new TypeError('Failed to fetch'))));

    const failure = await api.generateBatch().catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ServiceError);
    expect(failure).toMatchObject({ status: 500, message: 'Failed to fetch' });
  });
});
