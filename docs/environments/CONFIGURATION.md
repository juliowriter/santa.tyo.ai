# Configuration

Every environment variable the app reads, with dev and prod values (secrets left out). Reference before changing `.env` on either server.

---

`.env` lives in the project root on each server and is never synced or committed. `.env.example` (committed) lists every variable with no secrets; keep it in step when adding a variable. Values are read at process start: after a change run `pm2 reload santa --update-env && pm2 reload santa-worker --update-env` (or redeploy).

## App and hosts

| Var | Dev | Prod | Meaning |
|---|---|---|---|
| `APP_ENV` | `dev` | `prod` | Enables dev-only routes and the dev country override |
| `APP_URL` | `https://dev-santa.tyo.ai` | `https://santa.tyo.ai` | Canonical origin (admin links, fallback for unknown hosts) |
| `APP_HOSTS` | — | `noel.tyo.ai` | Extra hosts served; links stay on the buyer's host |
| `LINK_SECRET` | secret | secret (different) | HMAC key for signed media links and admin sessions. Changing it breaks links already sent |
| `BRAND_NAME` | `Santa` | `Santa` | Name in the header (placeholder: brand not chosen yet) |
| `STORAGE_DIR` | `/var/www/santa.tyo.ai/storage` | same | Root of `storage/` |
| `NEXT_DIST_DIR` | — | — | Set only by `deploy.sh` for the staging build |

## Database

| Var | Dev | Prod |
|---|---|---|
| `DB_HOST`, `DB_PORT` | `127.0.0.1` | `10.116.0.3` |
| `DB_SOCKET` | set (local socket) | — (TCP) |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | `santa`, secret | `santa`, `santa`, secret |

## Payments

| Var | Dev | Prod |
|---|---|---|
| `STRIPE_SECRET_KEY` | test key (JobApply account) | live key (JobApply account) |
| `STRIPE_WEBHOOK_SECRET` | secret of the dev test endpoint | secret of the prod live endpoint |
| `FREE_ORDER_EMAILS` | owner's test address | same | Orders from these emails skip Stripe (10/day) |

## Video and AI

| Var | Dev | Prod | Meaning |
|---|---|---|---|
| `REPLICATE_API_TOKEN` | secret | secret | Replicate (TTS + lip-sync) |
| `REPLICATE_DAILY_CAP_USD` | `15` | `15` | Daily Replicate spend cap (code default 25) |
| `RENDER_CONCURRENCY` | `1` | `2` | Parallel renders in the worker |
| `SANTAS_ENABLED` | `white,black` | `white,black` | Santas offered (only Santas with rendered base clips) |
| `ANTHROPIC_API_KEY` | secret | secret | Name check; without it the check is skipped |
| `AI_MODEL_FAST` | `claude-haiku-5-5` | `claude-haiku-5-5` | Name-check model |
| `BUNNY_LIBRARY_ID` | dev library id | prod library id | Bunny Stream library |
| `BUNNY_LIBRARY_API_KEY` | secret | secret | Library API key; Bunny is off without it |
| `BUNNY_CDN_HOST` | dev `vz-….b-cdn.net` | prod `vz-….b-cdn.net` | MP4 and poster host |

## Email and admin

| Var | Dev | Prod | Meaning |
|---|---|---|---|
| `MESSAGING_MODE` | `stub` | `live` | See `docs/operations/EMAIL.md` |
| `REXSET_API_KEY` | secret | secret | Rexset sending |
| `EMAIL_FROM` | `Santa <santa@tyo.ai>` | same | Sender |
| `ADMIN_EMAILS` | owner | owner | Admin login + alert emails (comma-separated) |

## Present in `.env` but not used by the code

`BRAND_HANDLE` (empty), `BUNNY_API_KEY` (account key, used only for setup), `ELEVENLABS_API_KEY`, `STRIPE_PUBLISHABLE_KEY`, `TURNSTILE_ENABLED=false`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`. Kept from the gogetit template and setup; safe to ignore.
