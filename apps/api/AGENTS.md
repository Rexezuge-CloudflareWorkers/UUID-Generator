# AGENTS.md - apps/api

`@uuid-generator/api`: Cloudflare Worker built on the `@rexezuge/*` kit. Also serves the SPA shell (`apps/web/dist`) as static assets.

## Layout

- Entry: `src/index.ts` — `export default new UuidWorker()`.
- `src/UuidWorker.ts` — an `AbstractEntrypointWorker` whose `createApiApp` config owns CORS, security headers, the content-type guard, the per-IP rate limit and the `RATE_LIMIT_*` constants.
- `src/routes.ts` — `registerUuidRoutes(app)` registers `uuidContract` with `registerContract` and supplies the two handlers.
- `src/lib/uuid.ts` — the v4 UUID generation logic. It used to live in `packages/uuid-core`; the contract package replaces that package.
- `src/types.d.ts` — bridges the generated `CloudflareEnv` to the runtime's `Env`. No bindings are declared.
- Tests: `test/api/*.test.ts`, run from the repo root via the unit vitest config.

## Conventions

- The endpoints, validation, defaults, cross-field constraints and OpenAPI metadata live in `packages/contracts/src/index.ts`. Never duplicate validation in a handler.
- Both routes are GET and both carry `Cache-Control: no-store` via `sensitivePaths`; `/docs` and `/openapi.json` deliberately do not.
- Keep the public paths `/api/uuid` and `/api/uuid/batch` — the Pages `_routes.json` and existing clients depend on them.

## Wrangler

- Template: `wrangler.template.jsonc` (in this dir). `wrangler.jsonc` is generated and gitignored — run `pnpm run prepare-config` from the repo root.
- `main: apps/api/src/index.ts`, static assets: `apps/web/dist` (built by `@uuid-generator/web`).
- Typegen: `pnpm run typegen` from the repo root writes `worker-configuration.d.ts` (gitignored) from this dir's template.
- Never run `wrangler deploy`/`dev` from inside this dir without `--config`; root scripts pass `--config ./wrangler.jsonc` for you.
