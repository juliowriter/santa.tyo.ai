# Orders & Payments

Order creation, prices by country, free test orders, Stripe Checkout, webhooks, reconciliation and refunds.

## Documents

| Document | Description |
|----------|-------------|
| [ABOUT.md](ABOUT.md) | Order lifecycle (`pending → paid → refunded`, `expired`, `failed`), editions and prices, country detection (Cloudflare header, time-zone cookie, dev override, anti-spoofing in nginx), the `price_changed` check, free test orders (`FREE_ORDER_EMAILS`, 10/day), what refunds do |
| [STRIPE.md](STRIPE.md) | Shared JobApply Stripe account and the `metadata.app = "santa"` rule, Checkout session parameters (card, PIX, locale, line items, 1 h expiry), the three ways an order becomes paid, webhook endpoints (dev test / prod live) and events, refunds |

## Quick Reference

- Prices: `src/domain/pricing.ts` (`us` 299 + 199 cents USD; `br` 1990 + 990 cents BRL), max 6 kids
- Country → edition: `editionForCountry()` in `src/domain/geo.ts` (`BR` → `br`, anything else → `us`)
- `markPaid()` (`src/server/orders.ts`) is the only way to start renders, and it is idempotent
- Webhook: `https://santa.tyo.ai/api/webhooks/stripe` (live) · `https://dev-santa.tyo.ai/api/webhooks/stripe` (test)
- Free test email: `FREE_ORDER_EMAILS` (dev and prod)
