# Database setup

Where the databases are, how to connect, and how to change the schema safely. Reference before a migration or a manual query.

---

## Databases

| Env | Server | Database | User | Connect from |
|---|---|---|---|---|
| Dev | this server (10.116.0.7), local socket (`DB_SOCKET`) | `santa` | from dev `.env` | dev server |
| Prod | 10.116.0.3 | `santa` | `santa@10.116.0.5` | prod app server 10.116.0.5 only |

Connection settings come from `.env`: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, or `DB_SOCKET` (dev may use a socket; prod uses TCP). Pool in `src/server/db/index.ts`.

The prod DB server is reached only through the prod app server. Admin work on the DB server itself (create database, grants) needs an SSH hop: `ssh root@10.116.0.5`, then `ssh 10.116.0.3`. The app user cannot `CREATE DATABASE`.

Manual query on prod, without printing secrets:

```bash
ssh root@10.116.0.5 'cd /var/www/santa.tyo.ai && set -a && . ./.env && set +a && \
  mysql -h $DB_HOST -u $DB_USER -p"$DB_PASSWORD" $DB_NAME -e "SELECT id,name,lang,status FROM kids ORDER BY created_at DESC LIMIT 10"'
```

## Migrations

Drizzle Kit, config in `drizzle.config.ts`, SQL in `drizzle/`.

```bash
# 1. change src/server/db/schema.ts, then on dev:
npm run db:generate                          # writes drizzle/000N_<name>.sql (rename to something meaningful)
set -a; . ./.env; set +a; npx drizzle-kit migrate

# 2. on prod, after the code is synced (see docs/environments/DEPLOYMENT.md):
ssh root@10.116.0.5 'cd /var/www/santa.tyo.ai && set -a && . ./.env && set +a && npx drizzle-kit migrate'
```

Run the prod migration **before** deploying code that needs the new column. Add columns as nullable or with a default so the running build keeps working during the deploy.

Applied on dev and prod: `0000_init`, `0001_kid_stage` (`kids.stage`, `kids.started_at`), `0002_order_host` (`orders.host`).

## MariaDB gotchas

- Use `UTC_TIMESTAMP()` / `UTC_DATE()` in SQL. The daily spend cap and the free-order cap count from `UTC_DATE()`.
- JSON columns (`jobs.payload`) may come back as strings: `runJob` parses them.
- `INSERT IGNORE` on unique keys is the idempotency tool (jobs dedupe, name clip claim).
- Booleans are `tinyint` (`previews.cached`): use truthy checks.

## Backups

**None yet for the Santa database.** The prod backup script on 10.116.0.5 (`/srv/tayon/backup_databases.sh`) does not include `santa`. See `docs/project_notes/issues.md`.
