# Database

MariaDB schema (12 tables), migrations and how to reach the dev and prod databases.

## Documents

| Document | Description |
|----------|-------------|
| [SCHEMA.md](SCHEMA.md) | Every table and column: `orders`, `kids` (status, stage, Bunny fields), `name_clips` and `name_audio` (the name library), `previews`, `api_calls` (spend log), `reports`, `jobs`, `webhook_events`, `messages_log`, `rate_limits`, `alerts`; enums, indexes, unique keys |
| [SETUP.md](SETUP.md) | Connection settings, dev vs prod databases, the SSH hop to the prod DB server, drizzle-kit migrations (generate, apply on dev and prod), MariaDB gotchas |

## Quick Reference

- Schema source: `src/server/db/schema.ts`; migrations in `drizzle/` (`0000_init`, `0001_kid_stage`, `0002_order_host`)
- Dev: DB `santa` on this server (local socket) · Prod: DB `santa` on `10.116.0.3`, user `santa@10.116.0.5`
- Apply migrations: `set -a; . ./.env; set +a; npx drizzle-kit migrate` (on each server)
