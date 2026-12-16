# Architecture

How the app is built and how an order becomes a delivered video. Reference before touching more than one layer.

---

## Stack

| Layer | Choice |
|---|---|
| Web | Next.js 16.4.5 (App Router, Turbopack build), React 19, TypeScript, Tailwind CSS 4 |
| i18n | next-intl 4.14 (`en`, `pt`, `es`), messages in `messages/*.json` |
| Data | MariaDB, Drizzle ORM 0.45 (`src/server/db/schema.ts`), `mysql2` pool for raw SQL |
| Jobs | Own MariaDB job queue (`jobs` table, `SELECT … FOR UPDATE SKIP LOCKED`), worker process run by `tsx` |
| Video | ffmpeg/ffprobe on the server; Replicate for TTS and lip-sync; Bunny Stream for delivery |
| Payments | Stripe Checkout (shared JobApply/Tayon account) |
| Email | Rexset API (`send.rexset.com`) |
| Name check | Anthropic `claude-haiku-5-5` (`AI_MODEL_FAST`) |
| Edge | Cloudflare → nginx → Next on `127.0.0.1:3090` |
| Process manager | PM2 (`ecosystem.config.js`) |

The architecture was copied from the owner's gogetit app.

## Processes

| PM2 name | What | Notes |
|---|---|---|
| `santa` | `next start -H 127.0.0.1 -p 3090` | Pages + API. Fork mode, 1 instance, restarts at 450 MB |
| `santa-worker` | `tsx --env-file=.env src/worker/index.ts` | Job queue + scheduler. Render lane (`RENDER_CONCURRENCY`, dev 1 / prod 2) and light lane (4). Polls every 3 s. `kill_timeout` 30 s |

## Order → video flow

1. **Home page** (`src/app/page.tsx` → `OrderFlow`): Name → Santa (skipped if only one is enabled) → achievement → email/gift → pay. "Hear Santa say it" calls `POST /api/preview`, which checks the name and returns Santa's voice (MP3) through a signed `/media` link.
2. **`POST /api/order`**: checks every name again, checks the price edition the page showed against the visitor's country, creates `orders` + `kids` rows, then a Stripe Checkout session (or marks a free test order paid at once).
3. **Payment**: Stripe webhook (`/api/webhooks/stripe`), the success page (`/o/<id>?paid=1` asks Stripe directly) and a 1-minute reconcile in the worker all call `markPaid()`. It is idempotent: `pending → paid`, kids `waiting → queued`, one `render.kid` job per kid, plus an `order.watchdog` 15 min later.
4. **Render** (`src/server/render.ts`, worker): name audio (cached from the preview) → name clip from the library or rendered once → `assemble()` builds the MP4 with ffmpeg → kid `ready` (stage 4) → jobs `bunny.upload` and `order.notify`.
5. **Order page** `/o/<id>` polls `GET /api/order/<id>` and shows per-kid progress (stages 0–4) until each video is ready.
6. **Delivery**: `order.notify` emails the buyer (and the gift recipient) once every kid is ready. `/v/<kidId>` plays our local MP4 until Bunny finishes encoding, then Bunny's player.

Details: `docs/video-pipeline/`, `docs/orders-payments/`, `docs/operations/WORKER.md`.

## Source layout

| Path | What |
|---|---|
| `src/app/` | Pages (`page.tsx`, `o/[id]`, `v/[id]`, `admin`, `privacy`, `terms`) and routes (`api/*`, `media/[...key]`, `lang/[l]`, `dev/country`) |
| `src/components/` | Client UI: `OrderFlow`, `OrderStatus`, `VideoPage`, `SampleVideo`, `Chrome` (header/footer/language flags), `Flags`, `Legal` |
| `src/domain/` | Pure logic, unit-tested: `catalog.ts` (Santas, languages, achievements, timeline), `pricing.ts`, `geo.ts`, `names.ts` (name rules, profanity, pronunciation key) |
| `src/server/` | Server-only: `orders.ts`, `render.ts`, `public.ts` (what the browser may see), `site.ts` (hosts), `geo.ts` (country/IP), `ids.ts` (ids, HMAC signing), `rate-limit.ts`, `alerts.ts`, `emails.ts`, `admin.ts`, `samples.ts`, `storage.ts`, `replicate.ts`, `name-gate.ts`, `ai/name-check.ts`, `payments/stripe.ts`, `messaging/email.ts`, `video/*` |
| `src/worker/` | `index.ts` (lanes, polling), `queue.ts` (enqueue/claim/retry), `handlers.ts` (job types), `scheduler.ts` (periodic tasks) |
| `src/i18n/` | Locale resolution (`request.ts`, `locales.ts`) |
| `content/script.json` | Santa's lines per language, voice settings, achievements, name-clip template |
| `content/samples.json` | Bunny GUIDs of the home-page sample videos per Bunny library |
| `messages/` | UI strings `en.json`, `pt.json`, `es.json` |
| `scripts/` | `deploy.sh`, `assets/build_base.py` (base clips), `upload-samples.ts`, `sample.ts`, `dev-markpaid.ts` (dev only, never synced to prod) |
| `drizzle/` | SQL migrations `0000_init`, `0001_kid_stage`, `0002_order_host` |
| `deploy/` | nginx configs for dev and prod |
| `storage/` | Not in git. `base/` (rendered base clips, images, fonts, music, end cards), `names/` (name library), `videos/` (final MP4s), `samples/`, `tmp/` |
| `tests/domain.test.ts` | vitest unit tests for `src/domain` |

## Multiple hosts

Prod answers on `santa.tyo.ai` (canonical, `APP_URL`) and `noel.tyo.ai` (`APP_HOSTS`, nicer for Brazil). `src/server/site.ts`:

- `requestOrigin()`: origin of the current request if its host is one of ours, otherwise the canonical origin (arbitrary `Host` headers are never trusted).
- `orders.host` stores the host the buyer used. Stripe return URLs, emails and share links use `originFor(order.host)`, so a buyer on noel.tyo.ai stays there.
- `endCardHost(lang)`: Portuguese videos print `noel.tyo.ai` on the end card; others print the canonical host (`dev-` is stripped on dev).

## Signed links and ids

- `newPublicId(16)`: 16 base64url chars (96 bits) for order and kid ids. Knowing the id is the access to the order/video page.
- `sign(payload, ttl)` / `verify()`: HMAC tokens (`LINK_SECRET`) for `/media/...?t=` links (preview audio 24 h, local video 7 days) and admin sessions.

## Security headers

Set in nginx: HSTS, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, nosniff, referrer policy, permissions policy. Pages that must not be indexed (`/v`, `/o`, `/admin`) send `noindex`.
