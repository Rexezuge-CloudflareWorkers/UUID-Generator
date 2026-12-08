import { defineContract, defineEndpoint } from '@rexezuge/contracts';
import { z } from 'zod';

/**
 * The UUID API's two endpoints, shared by the worker (which registers them)
 * and the SPA (which calls them through `createContractClient`).
 */

/**
The batch cap. Kept here so the schema, the docs and the SPA agree.
*/
export const MAX_BATCH_TOTAL = 200;

const SINGLE_COUNT_MESSAGE = 'Count must be between 1 and 200.';
const BATCH_COUNT_MESSAGE = 'Each count must be between 0 and 200.';
const BOTH_FLAGS_MESSAGE = 'startWithLetter and startWithNumber cannot both be true.';
const BATCH_TOTAL_MESSAGE = 'At least one count must be greater than 0 and the total cannot exceed 200.';

/**
 * Query booleans are strings on the wire. `z.coerce.boolean()` would turn the
 * string `"false"` into `true`, so the two literals are mapped explicitly.
 */
const flagSchema = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const singleQuery = z
  .object({
    count: z.coerce.number().int().min(1, SINGLE_COUNT_MESSAGE).max(MAX_BATCH_TOTAL, SINGLE_COUNT_MESSAGE).default(1),
    startWithLetter: flagSchema,
    startWithNumber: flagSchema,
  })
  // `check` (rather than `refine`) keeps this a `ZodObject`, which is what
  // `defineEndpoint`'s `query` slot requires.
  .check((payload) => {
    if (payload.value.startWithLetter && payload.value.startWithNumber) {
      payload.issues.push({ code: 'custom', message: BOTH_FLAGS_MESSAGE, input: payload.value });
    }
  });

const batchCountSchema = z.coerce.number().int().min(0, BATCH_COUNT_MESSAGE).max(MAX_BATCH_TOTAL, BATCH_COUNT_MESSAGE).default(1);

const batchQuery = z
  .object({
    randomCount: batchCountSchema,
    letterCount: batchCountSchema,
    numberCount: batchCountSchema,
  })
  .check((payload) => {
    const { randomCount, letterCount, numberCount } = payload.value;
    const total = randomCount + letterCount + numberCount;
    if (total === 0 || total > MAX_BATCH_TOTAL) {
      payload.issues.push({ code: 'custom', message: BATCH_TOTAL_MESSAGE, input: payload.value });
    }
  });

const singleResponse = z.object({ uuids: z.array(z.string()) });

const batchResponse = z.object({
  random: z.array(z.string()),
  startsWithLetter: z.array(z.string()),
  startsWithNumber: z.array(z.string()),
});

export const uuidContract = defineContract({
  generateUuid: defineEndpoint({
    method: 'GET',
    path: '/api/uuid',
    summary: 'Generate UUIDs',
    description: 'Generates v4 UUIDs, optionally constrained to start with a letter or a number.',
    tags: ['UUID'],
    auth: 'public',
    query: singleQuery,
    response: singleResponse,
    errors: { 400: 'Invalid request parameters' },
  }),
  generateUuidBatch: defineEndpoint({
    method: 'GET',
    path: '/api/uuid/batch',
    summary: 'Generate multiple UUIDs in a single request',
    description:
      'Generates random UUIDs, UUIDs starting with a letter and UUIDs starting with a number in one round trip. The total is capped at 200.',
    tags: ['UUID'],
    auth: 'public',
    query: batchQuery,
    response: batchResponse,
    errors: { 400: 'Invalid request parameters' },
  }),
});

export type UuidBatchResponse = z.infer<typeof batchResponse>;
export type UuidBatchQuery = z.input<typeof batchQuery>;
