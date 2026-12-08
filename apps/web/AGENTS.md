# AGENTS.md - apps/web

`@uuid-generator/web`: Vite + TailwindCSS v4 + React 19 SPA built on `@rexezuge/web` components. Built to `dist/`, served by the Worker (`apps/api`) or Pages.

## Layout

- Entry: `index.html` → `src/main.tsx` → `src/App.tsx` (a narrow `AppPage` with `NoticeBar`, a header and three cards).
- `src/globals.css` — the family dark theme and the `@source` that compiles the kit's Tailwind classes.
- `src/lib/api.ts` — `createUuidApi` over `createContractClient(uuidContract, …)`; the fixed 1/1/1 batch query lives here.
- `src/lib/uuid.ts` — pure helpers: `formatUuid`, placeholders, and the persisted `include-dashes` preference.
- `src/hooks/useUuidBatch.ts` — the state machine: 500 ms debounce, abort of superseded requests, error notice and request log.
- `src/components/` — `ParameterCard` (format toggle + refresh), `UuidCard` (three rows with copy buttons), `RequestLogCard` (last request and expandable error).
- `public/_routes.json` controls which paths hit the Pages Function (`/api/uuid*`, `/docs`, `/openapi.json`); `public/favicon.svg` is the tab icon.

## Commands (run from the repo root)

```bash
pnpm run build          # SPA → dist, then the Tailwind kit check
pnpm run test:web       # jsdom suite
pnpm run typecheck      # all packages plus test/, functions/ and scripts/
```

## Conventions

- Use `@rexezuge/web` primitives and the `--color-*` CSS variables from `globals.css` rather than hand-rolled Tailwind palettes.
- Copy buttons: one per row via `useCopyToClipboard`; the global format toggle uses `role="group"` and `aria-pressed`, and display and clipboard follow the same `formatUuid` helper.
- The format preference is persisted under `uuid-generator:include-dashes`; storage failures are swallowed.
- The docs link points at `/docs` and is the only external navigation.
