# Key facts

The facts needed most often (hosts, paths, ids), with no secrets. Details live in the linked category docs.

---

## Hosts and paths

| What | Value |
|---|---|
| Prod URLs | https://santa.tyo.ai (canonical, `APP_URL`) and https://noel.tyo.ai (Brazil, `APP_HOSTS`) |
| Dev URL | https://dev-santa.tyo.ai |
| Dev server | 10.116.0.7, code `/var/www/santa.tyo.ai`, DB `santa` local |
| Prod server | 10.116.0.5, code `/var/www/santa.tyo.ai` |
| Prod DB | `santa` on 10.116.0.3, user `santa@10.116.0.5` (reach the DB server via 10.116.0.5) |
| PM2 | `santa` (Next, 127.0.0.1:3090), `santa-worker`; deploy smoke test on 3991 |
| Repo | https://github.com/juliowriter/santa.tyo.ai (public, branch `main`) |
| nginx | dev `/etc/nginx/conf.d/dev-santa.tyo.ai.conf`, prod `/etc/nginx/conf.d/santa.tyo.ai.conf` (sources in `deploy/`) |
| Storage | `/var/www/santa.tyo.ai/storage` (`base`, `names`, `videos`, `samples`) on each server |
| Architecture template | the gogetit app (same stack) |

## Services

| What | Value |
|---|---|
| Stripe | JobApply/Tayon account; objects tagged `metadata.app = "santa"` |
| Stripe webhooks | one test-mode (dev) and one live (prod) endpoint, both at `/api/webhooks/stripe` |
| Bunny Stream | one library per environment (dev, `santa-prod`); ids and CDN hosts in each `.env` |
| Replicate | lip-sync `prunaai/p-video-avatar` 720p ($0.025/s), fallback `kwaivgi/kling-avatar-v2`; TTS `minimax/speech-2.6-hd` voice `English_Deep-VoicedGentleman` |
| Anthropic | `claude-haiku-5-5` for the name check |
| Email | Rexset `send.rexset.com`, sender `santa@tyo.ai` |
| DNS / edge | Cloudflare (proxy needed for country pricing; SSL Full strict) |

## Business

| What | Value |
|---|---|
| Prices | $2.99 + $1.99 per extra kid; R$ 19,90 + R$ 9,90 in Brazil; max 6 kids |
| Santas offered | Classic (`white`), Black (`black`); Latino and Asian on hold |
| Languages | en, pt (Papai Noel), es (neutral Latin American) |
| Launch | 2026-12-17; peak 2026-12-23/24 |
| Cost per new name | ≈ $0.18; library hit $0 |
| Free test orders | `FREE_ORDER_EMAILS` (owner's test address), 10/day |

## Common commands

```bash
npm run typecheck && npm run lint && npm test
./scripts/deploy.sh                                   # deploy on the current server
pm2 logs santa-worker --lines 100
set -a; . ./.env; set +a; npx drizzle-kit migrate      # migrations
https://dev-santa.tyo.ai/dev/country?c=BR              # dev: pose as Brazil (c=clear to undo)
```
