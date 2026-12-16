# Open issues

Known open items and owner-side to-dos. Remove an entry when it is done.

---

| Since | Item | Owner | Notes |
|---|---|---|---|
| 2026-12-15 | Set up backups: prod `santa` database, and `storage/base` + `storage/names` | Owner / dev | Nothing backs them up today. `base/` costs Replicate credit to rebuild; the DB holds orders and the name library. `/srv/tayon/backup_databases.sh` on prod does not include `santa` |
| 2026-12-15 | Free disk space on dev | Owner | Dev disk 94% used (5.4 GB free) on 2026-12-15; shared with many apps. Renders need temp space |
| 2026-12-12 | Turn on the Cloudflare proxy for santa.tyo.ai and noel.tyo.ai, SSL mode Full (strict) | Owner | Then check that orders in `/admin` show real countries and Brazil sees R$ |
| 2026-12-12 | Confirm PIX is enabled for **live** payments on the JobApply Stripe account | Owner | If not, BRL Checkout silently falls back to card only (logged `[stripe] PIX unavailable`) |
| 2026-12-12 | Choose the brand name | Owner | `BRAND_NAME=Santa` placeholder in the header; `BRAND_HANDLE` empty |
| 2026-12-12 | Latino and Asian Santas | Owner | On hold until the Replicate balance allows; needs base clips for 3 languages (about $8 per Santa) before `SANTAS_ENABLED` can list them |
| 2026-12-15 | Decide what "online until January 31" means | Owner | Emails promise it, but nothing removes videos then: Bunny keeps them and `/v` keeps working |
| 2026-12-12 | Spanish flag: Spain or Mexico | Owner | Spain today; the Spanish is Latin American |

## Known trade-offs (kept on purpose)

| Area | Note |
|---|---|
| Name check | The LLM check fails open (API error → allowed); local shape and profanity rules still run |
| Free test orders | Based on the typed email only (not verified); capped at 10/day in total |
| Refunds | A refund makes the video page 404 but leaves the files in storage and Bunny |
| Gift email | A failed gift email is logged, not retried |
| Single worker | One `santa-worker` per server; the queue would also work with more (SKIP LOCKED) |
