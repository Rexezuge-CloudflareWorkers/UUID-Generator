import { registerContract } from '@rexezuge/http/hono';
import type { ApiApp } from '@rexezuge/http/hono';
import { uuidContract } from '@uuid-generator/contracts';
import { generateUUIDs } from './lib/uuid';

/**
 * Register the contract's two endpoints. Validation, defaults, cross-field
 * constraints and the OpenAPI document come from the contract; what is left
 * here is generating the UUIDs.
 */
export function registerUuidRoutes(app: ApiApp<Env>): void {
  registerContract(app, uuidContract, {
    generateUuid: async ({ query }) => ({
      uuids: generateUUIDs(query.count, query.startWithLetter, query.startWithNumber),
    }),
    generateUuidBatch: async ({ query }) => ({
      random: generateUUIDs(query.randomCount, false, false),
      startsWithLetter: generateUUIDs(query.letterCount, true, false),
      startsWithNumber: generateUUIDs(query.numberCount, false, true),
    }),
  });
}
