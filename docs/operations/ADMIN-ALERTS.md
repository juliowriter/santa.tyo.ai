# Admin and alerts

The admin dashboard and the alerts that tell a human something needs attention. Reference when checking on the business or reacting to an alert.

---

## Login

- `/admin/login`: enter an address listed in `ADMIN_EMAILS`. A login link valid 15 minutes is emailed (sent even on dev, where email is stubbed).
- The link (`/admin/auth`) sets `sc_admin` (httpOnly, secure, 7 days).
- Any other visitor gets a 404 on `/admin`: the admin area is not advertised.

## Dashboard (`/admin`)

Figures for today (UTC):

| Card | Source |
|---|---|
| Paid orders today (kids) | `orders` paid since `UTC_DATE()` |
| Revenue today | Sum of paid amounts, USD + BRL |
| Preview → checkout → paid | Distinct devices with an ok preview → orders created → orders paid |
| API spend today / all (cap) | `api_calls.cost_usd`, `REPLICATE_DAILY_CAP_USD` |
| Name library | Ready clips and total reuses |
| Queue | Pending and failed jobs |

Tables:

| Section | Shows | Actions |
|---|---|---|
| Needs attention | Paid kids still queued/rendering/failed, voice-over deliveries, Bunny failures (with error and tries) | **Re-render** (queue a new `render.kid`), **Refund order** (Stripe refund + `refunded`) |
| Problem reports | Open reports from video pages | **Close** |
| Alerts | Last 25 alerts | — |
| Recent orders | Last 50: id (link to `/o`), email, status, amount, country, kids with status, emailed | — |

## Alerts (`raiseAlert`, `src/server/alerts.ts`)

Each alert is stored in `alerts`; if its `dedupe_key` is new, every `ADMIN_EMAILS` address gets an email "[Santa <env>] <kind>" with a link to `/admin`. Alerts never throw.

| Kind | Fires when | Dedupe |
|---|---|---|
| `spend_cap` | Replicate spend reached the daily cap; new paid generation stops until 00:00 UTC | once per day |
| `voiceover_fallback` | A kid was delivered without lip-sync; upgrade scheduled | per kid |
| `render_failed` | A kid failed all render attempts | per kid |
| `bunny_failed` | Bunny encode failed or took over 20 min; local file keeps serving, upload retried | per Bunny video |
| `order_late` | 15 min after payment some kid is not ready | per order |
| `jobs_failed` | Jobs failed in the last hour | once per hour |
| `job_failed` | A job reached its max attempts | none (each time) |
| `disk` | Disk over 85% | once per day |
| `report` | A parent sent a problem report | none |

## Daily checks during the season

- `/admin`: needs-attention list empty, no unread alerts, spend vs cap.
- Replicate balance (replicate.com) covers the next days of new names.
- Disk space on prod (`df -h /var/www`).
