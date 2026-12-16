# Stripe

Stripe Checkout setup, webhooks and reconciliation. Reference before changing payment code or webhook settings.

---

## Account

Santa uses the **JobApply/Tayon Stripe account**. Other apps share it, so every Santa object carries `metadata.app = "santa"` and `metadata.orderId`. The webhook ignores events without `app = "santa"`.

| Env | Mode | Keys |
|---|---|---|
| Dev | Test | `sk_test_…` in dev `.env` |
| Prod | Live | `sk_live_…` in prod `.env` |

## Checkout session (`createCheckout`, `src/server/payments/stripe.ts`)

| Parameter | Value |
|---|---|
| `mode` | `payment` |
| `payment_method_types` | `["card"]` for USD; `["card","pix"]` for BRL. If Stripe refuses PIX, the session is created again with card only (logged) |
| `locale` | `en`, `pt-BR`, `es-419` from the order language |
| `customer_email` | Buyer email |
| `line_items` | One per kid, `price_data` with the order currency |
| `metadata` and `payment_intent_data.metadata` | `{ orderId, app: "santa" }` |
| `statement_descriptor_suffix` | `SANTA VIDEO` |
| `success_url` | `<buyer origin>/o/<orderId>?paid=1` |
| `cancel_url` | `<buyer origin>/?cancelled=<orderId>` |
| `expires_at` | now + 1 h |
| Idempotency key | `santa-checkout-<orderId>-<methods>` |

Apple Pay and Google Pay come through `card`.

## Three ways an order becomes paid

All call the idempotent `markPaid()`:

1. **Webhook** `checkout.session.completed` / `async_payment_succeeded` with `payment_status = paid`.
2. **Success page**: `/o/<id>?paid=1` retrieves the session (`confirmWithStripe`), so renders start even if the webhook is late.
3. **Reconcile**: the worker checks every minute for orders `pending` with a session, 3 min to 1 day old, and asks Stripe.

## Webhooks

| Env | Endpoint id | URL |
|---|---|---|
| Dev (test) | test-mode endpoint | `https://dev-santa.tyo.ai/api/webhooks/stripe` |
| Prod (live) | live-mode endpoint | `https://santa.tyo.ai/api/webhooks/stripe` |

Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`.

Handling (`src/app/api/webhooks/stripe/route.ts`):

- Signature checked with `STRIPE_WEBHOOK_SECRET` (400 on failure).
- Each event id is stored in `webhook_events` first; a duplicate answers `{ duplicate: true }`.
- If handling throws, the stored event id is deleted and the route answers 500, so Stripe retries.
- nginx allows 1 MB bodies on `/api/webhooks/`.

## Refunds

`refund(paymentIntent, orderId)` creates a full refund with metadata and idempotency key `santa-refund-<orderId>`. See `ABOUT.md` for what a refund changes.

## Testing on dev

- Test card `4242 4242 4242 4242`, any future date and CVC.
- BRL Checkout: `https://dev-santa.tyo.ai/dev/country?c=BR`, then order.
- `scripts/dev-markpaid.ts` marks a dev order paid without Stripe (dev only; never synced to prod).
