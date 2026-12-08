/**
 * `wrangler types` generates `CloudflareEnv` from the template (`pnpm run
 * typegen`, wired into `postinstall`), while the kit's bases and this repo's
 * tests refer to the binding interface as `Env` — the one-line bridge every
 * repo in the family carries. No bindings: no KV, D1, queues or vars.
 */
type Env = CloudflareEnv;
