import { createApiApp } from '@rexezuge/http/hono';
import type { ApiApp } from '@rexezuge/http/hono';
import { AbstractEntrypointWorker, createLogger } from '@rexezuge/runtime';
import { registerUuidRoutes } from './routes';

/**
 * The API's two routes. Both are public and neither carries secret material;
 * marking them no-store still keeps generated values out of shared caches.
 */
export const API_PATHS: readonly string[] = ['/api/uuid', '/api/uuid/batch'];

/**
 * One minute.
 */
export const RATE_LIMIT_WINDOW_MS = 60_000;

/**
 * Requests per window per client. Sixty is well above interactive SPA use and
 * well below enumerating the API. The limiter is per-isolate — Cloudflare rate
 * limiting rules can add a shared budget later — but a per-isolate ceiling
 * still turns an unbounded surface into a bounded one.
 */
export const RATE_LIMIT_MAX_REQUESTS = 60;

export const RATE_LIMIT_KEY_PREFIX = 'uuid-generator';

export class UuidWorker extends AbstractEntrypointWorker {
  private readonly app: ApiApp<Env> = createApiApp<Env>({
    logger: (env) => createLogger('api', 'Rexezuge-CloudflareWorkers/UUID-Generator', env),
    // Public API: the SPA runs from this origin on the worker deployment and
    // from a second one on Pages, so cross-origin callers keep working.
    cors: { origin: '*' },
    // Exact-match no-store on both endpoints, leaving /docs and /openapi.json alone.
    sensitivePaths: [...API_PATHS],
    // Both routes are GET, so there is no body-shape guard to configure. The
    // default `/api/*` guard would never fire for a bodyless GET in any case.
    hardening: { contentType: { paths: [] } },
    rateLimits: [
      {
        path: '*',
        keyPrefix: RATE_LIMIT_KEY_PREFIX,
        windowMs: RATE_LIMIT_WINDOW_MS,
        max: RATE_LIMIT_MAX_REQUESTS,
        key: 'ip',
      },
    ],
    routes: registerUuidRoutes,
  });

  protected onRequest(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return Promise.resolve(this.app.fetch(request, env, ctx));
  }
}
