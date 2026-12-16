# Schema

All tables of the Santa database, as defined in `src/server/db/schema.ts`. Reference before writing queries or changing a column.

---

## orders

One checkout. Each kid in it gets its own video.

| Column | Type | Notes |
|---|---|---|
| `id` | varchar(24) PK | Public, unguessable (`/o/<id>`) |
| `email` | varchar(191) | Buyer, lower-cased |
| `locale` | varchar(5) | UI language at checkout (emails use it) |
| `edition` | enum `us`,`br` | Price edition from the country |
| `currency` | varchar(3) | `usd` / `brl` |
| `amount` | int | Cents. `0` = free test order |
| `status` | enum `pending`,`paid`,`expired`,`failed`,`refunded` | Default `pending` |
| `stripe_session_id` | varchar(191) unique | Null for free test orders |
| `stripe_payment_intent` | varchar(191) | Needed for refunds |
| `gift_to_email`, `gift_from`, `gift_note` | varchar(191/80/300) | Optional gift |
| `emailed_at` | datetime | Set atomically when the delivery email goes out (claim) |
| `paid_at` | datetime | |
| `ip`, `country` | varchar(64), varchar(2) | Country = what decided the price |
| `host` | varchar(64) | Host the buyer used (`santa.tyo.ai` / `noel.tyo.ai`); links we send stay there |
| `created_at` | datetime | |

Indexes: `orders_email`, `orders_status (status, created_at)`, unique `orders_session`.

## kids

One video.

| Column | Type | Notes |
|---|---|---|
| `id` | varchar(24) PK | Public, unguessable (`/v/<id>`) |
| `order_id`, `position` | varchar(24), smallint | |
| `santa` | varchar(12) | `white`, `black` (`latino`, `asian` on hold) |
| `lang` | varchar(2) | Video language |
| `name` | varchar(40) | Written in the book |
| `spoken` | varchar(60) | What the TTS says (phonetic spelling if given) |
| `gender` | enum `m`,`f` | Used for PT/ES achievement lines |
| `achievement` | varchar(32) | Key from `content/script.json` |
| `status` | enum `waiting`,`queued`,`rendering`,`ready`,`failed` | `waiting` until paid |
| `variant` | enum `full`,`voiceover` | `voiceover` = delivered without lip-sync, upgrade scheduled |
| `video_key` | varchar(191) | Local file in `storage/`. Set to NULL when the local copy is purged (14 days after Bunny is ready) |
| `duration_s` | decimal(6,2) | |
| `bunny_guid` | varchar(64) | |
| `bunny_status` | enum `none`,`uploading`,`processing`,`ready`,`failed` | Only `ready` switches the page to Bunny |
| `name_clip_id` | bigint | → `name_clips.id` |
| `attempts` | tinyint | Render attempts |
| `stage` | tinyint | Progress shown to the buyer: 0 queued, 1 voice, 2 name clip, 3 editing, 4 ready |
| `started_at`, `ready_at` | datetime | |
| `error` | text | Last error (also kept when delivered as voice-over) |
| `views` | int | `/v` page views |
| `created_at` | datetime | |

Indexes: `kids_order`, `kids_status`.

## Name library

**`name_clips`**: one lip-synced take per Santa + language + pronunciation, reused forever.

| Column | Notes |
|---|---|
| `id` bigint PK auto | |
| `santa`, `lang`, `pron_key` | Unique together (`name_clips_key`) |
| `status` | `rendering`, `ready`, `failed`. A `rendering` row younger than 10 min means another job is rendering it |
| `clip_a`, `clip_b` | `names/clips/<santa>/<lang>/<slug>.A.mp4` / `.B.mp4` |
| `model`, `cost_usd`, `uses`, `error` | `uses` counts reuses |

**`name_audio`**: TTS cache, PK (`lang`, `pron_key`). Same voice for every Santa, so it is shared across Santas. `audio_key` (WAV, render input), `preview_key` (MP3, browser), `duration_s`.

## Logs and limits

| Table | Purpose |
|---|---|
| `previews` | Every preview request: `device`, `ip`, `lang`, `name`, `result` (`ok`,`blocked`,`limited`,`error`), `reason`, `cached` |
| `api_calls` | Every paid API call: `provider` (`replicate`, `anthropic`), `model`, `purpose` (`name_tts`, `name_clip`, `name_check`), `prediction_id`, `status`, `cost_usd`, `seconds`, `error`. Feeds the admin spend figures and the daily cap |
| `reports` | Problem reports from the video page: `kid_id`, `message`, `status` (`open`,`done`) |
| `messages_log` | Every email attempt: `order_id`, `to_addr`, `kind`, `subject`, `status` (`stub`,`sent`,`failed`), `error` |
| `rate_limits` | Fixed-window counters: `rl_key` PK, `count`, `expires_at`. Cleaned hourly |
| `alerts` | Things that need a human: `kind`, `message`, unique `dedupe_key` |
| `webhook_events` | Processed Stripe events, PK (`provider`, `event_id`), so a redelivered event is handled once |

## jobs

The worker queue (see `docs/operations/WORKER.md`).

| Column | Notes |
|---|---|
| `type` | `render.kid`, `render.upgrade`, `bunny.upload`, `bunny.check`, `order.notify`, `order.watchdog`, `noop` |
| `payload` | JSON |
| `run_at` | Due time |
| `status` | `pending`, `running`, `done`, `failed` |
| `attempts`, `max_attempts` | Default max 5 (`render.kid` 4, `render.upgrade` 6) |
| `locked_until` | `running` lock, 20 min |
| `last_error` | |
| `dedupe_key` | Unique: enqueueing the same key twice is a no-op (`INSERT IGNORE`) |

Index `jobs_due (status, run_at)`.
