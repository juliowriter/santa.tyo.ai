# Orders and prices

How an order is created and priced, and how it moves between statuses. Reference before changing prices, the order API or country detection.

---

## Lifecycle

| Status | Meaning | Set by |
|---|---|---|
| `pending` | Created, Checkout session open (1 h) | `createOrder()` |
| `paid` | Payment confirmed; kids queued for render | `markPaid()` (webhook, success page, reconcile, free order) |
| `expired` | Checkout session expired unpaid | webhook `checkout.session.expired`, reconcile |
| `failed` | Async payment failed | webhook `checkout.session.async_payment_failed` |
| `refunded` | Refunded | admin refund, webhook `charge.refunded` |

`markPaid()` accepts `pending`, `expired` or `failed` (a late payment still counts), sets `paid_at` and the payment intent, moves kids `waiting → queued`, and enqueues one `render.kid` per kid (dedupe `render:<kidId>`) plus `order.watchdog` in 15 min. Calling it twice does nothing the second time.

Order and video pages only work for `paid` orders: a refunded order's `/v` links return 404.

## Creating an order (`POST /api/order`)

1. Validate the body (zod), 20 orders/hour per IP.
2. Run every kid's name through the name gate (`docs/video-pipeline/NAMES.md`).
3. Work out the country and edition. If the page sent an `edition` that differs, answer `price_changed` (409): the page shows the message and reloads with the right price, keeping the form (sessionStorage).
4. `createOrder()`: insert the order + kids in one transaction (`host` = the site the buyer used), then the Stripe Checkout session; return its URL. Line items: first kid full price, each extra kid the extra price, named "Santa video for <name>" in the order language.

All kids in an order share the order's language (`lang`). Each kid has its own Santa, name, gender and achievement.

## Prices (editions)

| Edition | Currency | First kid | Each extra | Country |
|---|---|---|---|---|
| `us` | USD | 299 | 199 | anything but Brazil, or unknown |
| `br` | BRL | 1990 | 990 | `BR` |

`priceFor(edition, kids)` and `formatMoney()` in `src/domain/pricing.ts`. Language and price are independent: an English page in Brazil shows R$.

## Country detection (`visitorCountry()`, `src/server/geo.ts`)

In order:

1. **Dev only** (`APP_ENV=dev`): the `sc_dev_country` cookie set by `/dev/country?c=BR`.
2. **Cloudflare** `CF-IPCountry` (`XX` and `T1` count as unknown). nginx passes this header to the app **only when the request comes from a Cloudflare IP** (`geo $santa_from_cf` + `map $santa_cf_country`), so a visitor cannot fake `BR` by sending the header to the origin.
3. **Time-zone cookie** `sc_country`: `OrderFlow` sets it from the browser time zone (`countryFromTimezone`: Brazilian zones → `BR`, others → `ZZ`). If it changes the edition on the first visit, the page refreshes once so the right price shows.

The order stores `country` and `ip`; `/admin` shows the country next to each order.

Requires the Cloudflare proxy (orange cloud) and Cloudflare "IP Geolocation" on. Without the proxy, only the time-zone fallback works.

## Free test orders

- Emails in `FREE_ORDER_EMAILS` (comma-separated; dev and prod both list the owner's test address) skip Stripe: `amount = 0`, no session, `markPaid()` right away, redirect to `/o/<id>`.
- The email is not verified, so at most **10 free orders per day** in total (UTC); past that they pay like anyone else.
- Renders still spend Replicate credit for new names.
- In `/admin` they show with amount 0 and no refund button.

## Refunds

Admin "Refund" (`refundOrder`): Stripe refund on the payment intent (idempotency key `santa-refund-<orderId>`) and `status = refunded`. A refund made in the Stripe dashboard arrives as `charge.refunded` and does the same. Videos already rendered stay in storage and Bunny, but their pages stop working.
