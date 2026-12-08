import { BadRequestError } from '@rexezuge/errors';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useUuidBatch } from '../../apps/web/src/hooks/useUuidBatch';
import type { UuidApi } from '../../apps/web/src/lib/api';
import type { UuidBatchResponse } from '../../apps/web/src/lib/api';
import { PLACEHOLDER_UUID } from '../../apps/web/src/lib/uuid';

/**
 * The SPA's state machine, driven by a fake API and a fake clock. Moving the
 * clock advances the debounce; deferred promises exercise abort and supersession.
 */

const BATCH: UuidBatchResponse = {
  random: ['550e8400-e29b-41d4-a716-446655440000'],
  startsWithLetter: ['a50e8400-e29b-41d4-a716-446655440000'],
  startsWithNumber: ['150e8400-e29b-41d4-a716-446655440000'],
};

const DEBOUNCE_MS = 500;

const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

function createApi(overrides: Partial<UuidApi> = {}): UuidApi {
  return { generateBatch: vi.fn().mockResolvedValue(BATCH), ...overrides };
}

async function advance(milliseconds: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

interface Deferred {
  resolve: (value: UuidBatchResponse) => void;
  reject: (reason?: unknown) => void;
}

beforeEach(() => {
  consoleErrorSpy.mockClear();
  localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(0);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useUuidBatch', () => {
  it('waits for the debounce, then publishes the three UUIDs and the request log', async () => {
    const api = createApi();
    const { result } = renderHook(() => useUuidBatch(api));

    expect(api.generateBatch).not.toHaveBeenCalled();

    await advance(DEBOUNCE_MS);

    expect(api.generateBatch).toHaveBeenCalledTimes(1);
    expect(api.generateBatch).toHaveBeenCalledWith(expect.any(AbortSignal));
    expect(result.current.uuids).toEqual({
      random: BATCH.random[0],
      startsWithLetter: BATCH.startsWithLetter[0],
      startsWithNumber: BATCH.startsWithNumber[0],
    });
    expect(result.current.request).toMatchObject({ ok: true, status: 200, errorMessage: null, method: 'GET' });
    expect(result.current.notice).toBeNull();
  });

  it('keeps placeholders when a batch is missing values', async () => {
    const api = createApi({
      generateBatch: vi.fn().mockResolvedValue({ random: [], startsWithLetter: [], startsWithNumber: [] }),
    });
    const { result } = renderHook(() => useUuidBatch(api));

    await advance(DEBOUNCE_MS);

    expect(result.current.uuids).toEqual({
      random: PLACEHOLDER_UUID,
      startsWithLetter: PLACEHOLDER_UUID,
      startsWithNumber: PLACEHOLDER_UUID,
    });
  });

  it('surfaces the envelope message when the request fails', async () => {
    const message = 'Invalid request parameters: count: Count must be between 1 and 200.';
    const api = createApi({ generateBatch: vi.fn().mockRejectedValue(new BadRequestError(message)) });
    const { result } = renderHook(() => useUuidBatch(api));

    await advance(DEBOUNCE_MS);

    expect(result.current.request).toMatchObject({ ok: false, status: 400, errorMessage: message });
    expect(result.current.notice).toEqual({ kind: 'error', message });
  });

  it('refetches on an explicit refresh', async () => {
    const api = createApi();
    const { result } = renderHook(() => useUuidBatch(api));

    await advance(DEBOUNCE_MS);
    await act(async () => {
      result.current.refresh();
    });
    await advance(DEBOUNCE_MS);

    expect(api.generateBatch).toHaveBeenCalledTimes(2);
  });

  it('keeps a superseded request silent and publishes the newer one', async () => {
    const deferreds: Deferred[] = [];
    const api = createApi({
      generateBatch: vi.fn(
        (signal?: AbortSignal) =>
          new Promise<UuidBatchResponse>((resolve, reject) => {
            deferreds.push({ resolve, reject });
            signal?.addEventListener('abort', () => {
              reject(new DOMException('The operation was aborted.', 'AbortError'));
            });
          }),
      ),
    });
    const { result } = renderHook(() => useUuidBatch(api));

    await advance(DEBOUNCE_MS);
    await act(async () => {
      result.current.refresh();
    });
    await advance(DEBOUNCE_MS);

    expect(deferreds).toHaveLength(2);
    expect(result.current.request).toBeNull();
    expect(result.current.notice).toBeNull();

    const second = deferreds.at(1);
    if (second === undefined) throw new Error('The second request was never issued.');
    await act(async () => {
      second.resolve(BATCH);
    });

    expect(result.current.uuids.random).toBe(BATCH.random[0]);
    expect(result.current.request).toMatchObject({ ok: true, status: 200 });
  });

  it('aborts an in-flight request on unmount', async () => {
    const signal = vi.fn();
    const api = createApi({
      generateBatch: vi.fn((abortSignal?: AbortSignal) => {
        signal(abortSignal);
        return new Promise<UuidBatchResponse>(() => {});
      }),
    });
    const { unmount } = renderHook(() => useUuidBatch(api));

    await advance(DEBOUNCE_MS);
    const captured = signal.mock.calls[0]?.[0];
    expect(captured).toBeInstanceOf(AbortSignal);
    expect(captured?.aborted).toBe(false);

    unmount();

    expect(captured?.aborted).toBe(true);
  });
});
