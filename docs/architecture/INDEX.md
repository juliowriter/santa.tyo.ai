# Architecture

Stack, processes, source layout and every route (pages and API) of the Santa app.

## Documents

| Document | Description |
|----------|-------------|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Stack and versions, the two PM2 processes (web + worker), end-to-end flow from order to delivered video, directory/file map of `src/`, `content/`, `scripts/`, `storage/`, multi-host handling (`src/server/site.ts`), signed links |
| [ROUTES.md](ROUTES.md) | Every page and API route: method, input, output, rate limits, auth (admin magic link), dev-only routes, the `/media` allow-list |

## Quick Reference

- Next.js 16.4.5 App Router + React 19 + TypeScript + Tailwind 4 + next-intl 4; MariaDB via Drizzle; worker = `tsx src/worker/index.ts`
- PM2: `santa` (Next on `127.0.0.1:3090`) and `santa-worker` (job queue)
- Public ids: orders `/o/<16 chars>`, videos `/v/<16 chars>` (96-bit random, `newPublicId`)
- Pure logic in `src/domain/` (unit-tested), server code in `src/server/`, worker in `src/worker/`
