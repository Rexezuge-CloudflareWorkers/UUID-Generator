import { createContractClient } from '@rexezuge/web';
import type { FetchFn } from '@rexezuge/web';
import { uuidContract } from '@uuid-generator/contracts';
import type { UuidBatchResponse } from '@uuid-generator/contracts';

export type { UuidBatchResponse } from '@uuid-generator/contracts';

/**
The batch endpoint's path, from the contract rather than a string literal.
*/
export const UUID_BATCH_PATH = uuidContract.generateUuidBatch.path;

/**
One of each kind — the SPA's fixed request, kept in one place.
*/
export const UUID_BATCH_QUERY = { randomCount: 1, letterCount: 1, numberCount: 1 } as const;

export interface UuidApi {
  generateBatch(signal?: AbortSignal): Promise<UuidBatchResponse>;
}

/**
Factory over a specific fetch so tests can use a fake transport.
*/
export function createUuidApi(fetchFn: FetchFn): UuidApi {
  const client = createContractClient(uuidContract, { fetchFn });
  return {
    generateBatch(signal) {
      return client.generateUuidBatch({ query: { ...UUID_BATCH_QUERY } }, { signal });
    },
  };
}

/**
Ambient-fetch client; the arrow defers the global lookup so later stubs are seen.
*/
export const uuidApi: UuidApi = createUuidApi((input, init) => fetch(input, init));
