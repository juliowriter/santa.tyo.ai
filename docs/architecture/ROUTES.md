# Routes

Every page and API route of the app, with input, output, limits and access rules. Reference when adding or changing an endpoint.

---

## Pages

| Path | File | What |
|---|---|---|
| `/` | `src/app/page.tsx` | Hero, sample video (`SampleVideo`), order flow (`OrderFlow`). Prices come from the visitor's country (`visitorEdition()`). Takes `?cancelled=<orderId>` from Stripe |
| `/o/[id]` | `src/app/o/[id]/page.tsx` | Order status: per-kid progress (`OrderStatus`), polls `/api/order/[id]`. `?paid=1` asks Stripe directly so it does not wait for the webhook |
| `/v/[id]` | `src/app/v/[id]/page.tsx` | Delivery page for one kid: player, download, WhatsApp, copy link, gift note, TV tips, problem report. 404 unless the order is paid. Counts views. Link preview (title/description/image) in the **video's** language |
| `/privacy`, `/terms` | `src/app/{privacy,terms}/page.tsx` | Legal pages (`Legal` component) |
| `/admin` | `src/app/admin/page.tsx` | Admin dashboard (404 for non-admins). See `docs/operations/ADMIN-ALERTS.md` |
| `/admin/login` | `src/app/admin/login/page.tsx` | Email form: sends a 15-minute magic link to an address in `ADMIN_EMAILS` |

## API

| Method + path | Input | Output | Limits / notes |
|---|---|---|---|
| `POST /api/preview` | `{ name, spoken?, lang, device }` | `{ ok, name, spoken, url }` (signed MP3, 24 h) or `{ ok:false, reason }`: `shape`, `profanity`, `not_a_name`, `limited` (429), `busy` (spend cap, 503), `error` | 12/day per device, 40/day per IP, 120/min global (MariaDB counters) + nginx 10 req/min per IP, burst 5. Every call logged in `previews` |
| `POST /api/order` | `{ edition?, lang, email, kids:[{santa, name, spoken?, gender, achievement}] (1–6), gift?:{toEmail, from, note} }` | `{ ok, url, orderId }` (`url` = Stripe Checkout, or `/o/<id>` for a free test order) | 20/hour per IP. Every name passes the name gate again. `santa` must be enabled. `reason`: `bad_request`, `limited`, `shape`/`profanity`/`not_a_name` (+ `kid` index), `price_changed` (409, the page showed another edition), `payment_unavailable` (503) |
| `GET /api/order/[id]` | — | `{ ok, status, kids:[KidPublic] }` | `no-store`. Polled by the order page |
| `GET /api/kid/[id]` | — | `{ ok, kid: KidPublic }` | 404 unless the order is paid. Used by the video page to pick up Bunny once it is ready |
| `POST /api/report` | `{ kidId, message }` | `{ ok }` | 5/hour per IP. Stores a `reports` row and raises an alert |
| `POST /api/webhooks/stripe` | Stripe event | 200 | Signature checked with `STRIPE_WEBHOOK_SECRET`; only events with `metadata.app = "santa"` are handled. See `docs/orders-payments/STRIPE.md` |
| `GET /api/health` | — | 200 | Used by `scripts/deploy.sh` |

`KidPublic` (`src/server/public.ts`) is the only kid data the browser sees: `id, name, santa, status` (`failed` is shown as `rendering`), `player` (Bunny embed URL when Bunny is ready), `mp4`, `local` (signed local MP4), `poster`, `stage` (0–4), `elapsedS`.

## Other routes

| Path | What |
|---|---|
| `GET /media/[...key]?t=<sig>` | Signed local files. Only keys matching the allow-list: `samples/white-(en\|pt\|es)-<name>.mp4`, `names/audio/<lang>/<slug>.mp3`, `videos/<order>/<kid>[.vN].mp4`. Range requests supported (Safari, TVs, seeking). `&dl=1` forces download |
| `GET /lang/[l]?next=/path` | Sets the `sc_locale` cookie (1 year) and redirects back. Used by the flag buttons |
| `GET /admin/auth?e=&t=` | Magic-link landing: sets `sc_admin` (httpOnly, 7 days) and redirects to `/admin` |
| `GET /dev/country` | **Dev only** (404 when `APP_ENV` is not `dev`). No parameter: JSON `{ cfCountry, tzCookie, devOverride, edition }`. `?c=BR` / `?c=US` sets the `sc_dev_country` override, `?c=clear` removes it |

## Cookies

| Cookie | Set by | Meaning |
|---|---|---|
| `sc_locale` | `/lang/[l]` | UI language chosen with a flag; beats the browser language |
| `sc_country` | `OrderFlow` (browser time zone) | Fallback country when Cloudflare gives none |
| `sc_dev_country` | `/dev/country` | Dev-only country override |
| `sc_admin` | `/admin/auth` | Admin session (`email|signature`, 7 days) |
