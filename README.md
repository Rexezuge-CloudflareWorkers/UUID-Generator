# UUID-Generator

A web-based UUID generator: a Cloudflare Worker API and a React SPA. The worker serves the SPA from its assets binding; the same SPA also deploys to Cloudflare Pages, where a Function proxies the API paths to the worker over a service binding.

## API

### `GET /api/uuid`

```
GET /api/uuid?count=1&startWithLetter=false&startWithNumber=false
```

| Parameter         | Description                              | Default |
| ----------------- | ---------------------------------------- | ------- |
| `count`           | Number of UUIDs to generate (1-200)      | 1       |
| `startWithLetter` | Only return UUIDs starting with a letter | false   |
| `startWithNumber` | Only return UUIDs starting with a number | false   |

`startWithLetter` and `startWithNumber` cannot both be true.

```json
{
  "uuids": ["550e8400-e29b-41d4-a716-446655440000"]
}
```

### `GET /api/uuid/batch`

One round trip for the three kinds the SPA displays:

```
GET /api/uuid/batch?randomCount=1&letterCount=1&numberCount=1
```

Each count is 0-200; at least one must be greater than 0 and the total cannot exceed 200.

```json
{
  "random": ["550e8400-e29b-41d4-a716-446655440000"],
  "startsWithLetter": ["a50e8400-e29b-41d4-a716-446655440000"],
  "startsWithNumber": ["150e8400-e29b-41d4-a716-446655440000"]
}
```

All values are v4 UUIDs with dashes. Interactive documentation is served at `/docs`; the OpenAPI document at `/openapi.json`.

### Errors

Every error, at every status, is the shared envelope:

```json
{ "Exception": { "Type": "BadRequest", "Message": "Invalid request: query.count: Count must be between 1 and 200." } }
```

| Status | When                                                   | `Type`          |
| ------ | ------------------------------------------------------ | --------------- |
| `400`  | a parameter is missing, malformed or out of range      | `BadRequest`    |
| `404`  | no route matches the request                           | `NotFound`      |
| `429`  | the rate limit was hit; `Retry-After` carries the wait | `RateLimited`   |
| `500`  | an unexpected failure; the message is masked           | `InternalError` |

### Rate limit

60 requests per minute per client address (`CF-Connecting-IP`), per isolate. The 61st request in a window answers `429` with `Retry-After: 60`. The SPA debounces refresh bursts by 500 ms, which keeps interactive use far below the budget.

### Compatibility notes

These behaviours changed with the layout refactor and the `@rexezuge/*` SDK adoption. They are breaking for an existing client:

- **The error envelope.** A `400` used to be `{ "error": "Invalid request parameters", "details": … }`; it is now `{ "Exception": { "Type", "Message" } }`.
- **`details` is gone.** Validation failures are one sentence naming the offending field.
- **Range bounds are enforced.** `count` is now actually limited to 1-200 as its OpenAPI document always claimed, and the batch total is checked against the 200 cap.

## Repository Layout

- `packages/contracts/` — both endpoints as `@rexezuge/contracts` definitions, shared by the worker and the SPA
- `apps/api/` — the worker: `createApiApp` + `registerContract`, UUID generation in `src/lib/uuid.ts`, rate limit and security headers
- `apps/web/` — the SPA: Vite + React 19 + TailwindCSS v4 with `@rexezuge/web` components
- `functions/[[path]].ts` — the Pages Function proxying `/api/uuid*`, `/docs` and `/openapi.json` to the worker
- `test/` — both suites: `test/api` and `test/web`
- `rexezuge prepare-wrangler` (`pnpm run prepare-config`) — materialises `wrangler.jsonc` from its template
- `scripts/verify-tailwind-kit.ts` — asserts the kit's Tailwind classes reached the built CSS

### Styling

`@rexezuge/web`'s components are class-based: their Tailwind classes live in the package's own `dist/*.js`. Tailwind's automatic source detection skips `node_modules`, so those classes are only compiled when the stylesheet says where to look:

```css
/* apps/web/src/globals.css */
@source '../node_modules/@rexezuge/web/dist';
```

Without that line the build still succeeds and this repo's own classes still apply — the kit's components simply render unstyled. `pnpm run build` therefore runs `scripts/verify-tailwind-kit.ts` afterwards, which fails the build when the kit's utilities are absent from the emitted CSS.

## Development

```bash
pnpm install               # installs the workspace and generates worker types
pnpm run dev               # worker dev server on :8787; Vite proxies the API paths to it
pnpm run checks            # typecheck, lint, format:check, god-files, both suites with coverage
pnpm run test:coverage     # API suite
pnpm run test:web:coverage # SPA suite
pnpm run build             # SPA → apps/web/dist, then the Tailwind kit check
pnpm run verify:tailwind   # asserts the kit's classes reached the built CSS
```

## Deployment

Worker (`wrangler.jsonc` is generated, never committed):

```bash
pnpm run deploy            # prepare-config + wrangler deploy
```

Pages:

```bash
pnpm run build
cp apps/web/wrangler.template.jsonc wrangler.jsonc   # pages_build_output_dir + API_WORKER binding
pnpm exec wrangler pages deploy apps/web/dist --project-name uuid-generator-app
```

Both are what `.github/workflows/continuous-deployment.yml` runs after CI passes on `main`.

## License

MIT
