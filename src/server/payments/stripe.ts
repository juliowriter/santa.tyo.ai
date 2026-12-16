import Stripe from "stripe";

/** Stripe (Tayon/JobApply account). Only events with metadata.app = "santa" are ours. */
export const STRIPE_APP = "santa";

let client: Stripe | null = null;
export function stripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("STRIPE_SECRET_KEY missing");
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY, { maxNetworkRetries: 2, timeout: 20_000 });
  return client;
}

export type LineItem = { name: string; amount: number };

export async function createCheckout(o: { origin: string; orderId: string; email: string; currency: "usd" | "brl"; locale: "en" | "pt" | "es"; items: LineItem[] }) {
  const app = o.origin;
  const brl = o.currency === "brl";
  const create = (methods: Stripe.Checkout.SessionCreateParams.PaymentMethodType[]) =>
    stripe().checkout.sessions.create(
      {
        mode: "payment",
        payment_method_types: methods, // Apple/Google Pay show up through "card"
        client_reference_id: o.orderId,
        customer_email: o.email,
        locale: o.locale === "pt" ? "pt-BR" : o.locale === "es" ? "es-419" : "en",
        line_items: o.items.map((i) => ({ quantity: 1, price_data: { currency: o.currency, unit_amount: i.amount, product_data: { name: i.name } } })),
        metadata: { orderId: o.orderId, app: STRIPE_APP },
        payment_intent_data: { metadata: { orderId: o.orderId, app: STRIPE_APP }, statement_descriptor_suffix: "SANTA VIDEO" },
        success_url: `${app}/o/${o.orderId}?paid=1`,
        cancel_url: `${app}/?cancelled=${o.orderId}`,
        expires_at: Math.floor(Date.now() / 1000) + 60 * 60, // 1h
      },
      { idempotencyKey: `santa-checkout-${o.orderId}-${methods.join("-")}` },
    );
  let session: Stripe.Checkout.Session;
  try {
    session = await create(brl ? ["card", "pix"] : ["card"]);
  } catch (e) {
    if (!brl) throw e;
    console.error("[stripe] PIX unavailable, card only:", e instanceof Error ? e.message : e);
    session = await create(["card"]);
  }
  return { id: session.id, url: session.url! };
}

export function verifyStripeEvent(raw: string, signature: string | null) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !signature) throw new Error("missing stripe webhook secret/signature");
  return stripe().webhooks.constructEvent(raw, signature, secret);
}

export async function refund(paymentIntent: string, orderId: string) {
  return stripe().refunds.create({ payment_intent: paymentIntent, metadata: { orderId, app: STRIPE_APP } }, { idempotencyKey: `santa-refund-${orderId}` });
}
