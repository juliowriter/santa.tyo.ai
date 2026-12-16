import { and, asc, eq, inArray } from "drizzle-orm";
import { db, pool } from "./db";
import { kids, orders } from "./db/schema";
import { newPublicId } from "./ids";
import { createCheckout, stripe } from "./payments/stripe";
import { enqueue } from "@/worker/queue";
import { priceFor, type Edition } from "@/domain/pricing";
import type { Gender, Lang, Santa } from "@/domain/catalog";

export type Order = typeof orders.$inferSelect;
export type Kid = typeof kids.$inferSelect;

export type NewKid = { santa: Santa; lang: Lang; name: string; spoken: string; gender: Gender; achievement: string };

const ITEM_NAME: Record<Lang, (n: string) => string> = {
  en: (n) => `Santa video for ${n}`,
  pt: (n) => `Vídeo do Papai Noel para ${n}`,
  es: (n) => `Video de Santa para ${n}`,
};

/**
 * Test accounts (env FREE_ORDER_EMAILS): orders skip Stripe and go straight to rendering.
 * The email isn't verified, so free orders are capped per day; past the cap they pay like anyone else.
 */
const FREE_PER_DAY = 10;
const isFreeEmail = (email: string) =>
  (process.env.FREE_ORDER_EMAILS || "").toLowerCase().split(",").map((e) => e.trim()).filter(Boolean).includes(email.trim().toLowerCase());

async function freeOrderAllowed(email: string): Promise<boolean> {
  if (!isFreeEmail(email)) return false;
  const [rows] = await pool.query("SELECT COUNT(*) n FROM orders WHERE amount=0 AND stripe_session_id IS NULL AND created_at >= UTC_DATE()");
  return Number((rows as { n: number }[])[0]?.n ?? 0) < FREE_PER_DAY;
}

export async function createOrder(o: {
  kids: NewKid[]; email: string; locale: Lang; edition: Edition; ip: string; country: string | null; origin: string;
  gift?: { toEmail?: string; from?: string; note?: string };
}) {
  const price = priceFor(o.edition, o.kids.length);
  const id = newPublicId(16);
  const free = await freeOrderAllowed(o.email);
  await db.transaction(async (tx) => {
    await tx.insert(orders).values({
      id, email: o.email, locale: o.locale, edition: o.edition, currency: price.currency, amount: free ? 0 : price.amount, ip: o.ip, country: o.country, host: new URL(o.origin).host,
      giftToEmail: o.gift?.toEmail || null, giftFrom: o.gift?.from || null, giftNote: o.gift?.note || null,
    });
    await tx.insert(kids).values(o.kids.map((k, i) => ({ id: newPublicId(16), orderId: id, position: i, ...k })));
  });
  if (free) {
    console.log(`[order] free test order ${id} for ${o.email}`);
    await markPaid(id);
    return { id, url: `${o.origin}/o/${id}` };
  }
  const p = priceFor(o.edition, 1);
  const extra = o.edition === "br" ? 990 : 199;
  const items = o.kids.map((k, i) => ({ name: ITEM_NAME[o.locale](k.name), amount: i === 0 ? p.amount : extra }));
  const session = await createCheckout({ origin: o.origin, orderId: id, email: o.email, currency: price.currency, locale: o.locale, items });
  await db.update(orders).set({ stripeSessionId: session.id }).where(eq(orders.id, id));
  return { id, url: session.url };
}

export async function getOrder(id: string): Promise<Order | null> {
  const [o] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  return o ?? null;
}

export async function getKids(orderId: string): Promise<Kid[]> {
  return db.select().from(kids).where(eq(kids.orderId, orderId)).orderBy(asc(kids.position));
}

export async function getKid(id: string): Promise<Kid | null> {
  const [k] = await db.select().from(kids).where(eq(kids.id, id)).limit(1);
  return k ?? null;
}

/** Idempotent: only pending → paid, then one render job per kid (dedupe key). Returns true if it changed. */
export async function markPaid(orderId: string, paymentIntent?: string): Promise<boolean> {
  const conn = await pool.getConnection();
  let changed = false;
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query("SELECT status FROM orders WHERE id=? FOR UPDATE", [orderId]);
    const st = (rows as { status: string }[])[0]?.status;
    if (st === "pending" || st === "expired" || st === "failed") {
      await conn.query("UPDATE orders SET status='paid', paid_at=UTC_TIMESTAMP(), stripe_payment_intent=COALESCE(?, stripe_payment_intent) WHERE id=?", [paymentIntent ?? null, orderId]);
      await conn.query("UPDATE kids SET status='queued' WHERE order_id=? AND status='waiting'", [orderId]);
      changed = true;
    }
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
  if (changed) {
    for (const k of await getKids(orderId)) await enqueue("render.kid", { kidId: k.id }, new Date(), `render:${k.id}`, 4);
    await enqueue("order.watchdog", { orderId }, new Date(Date.now() + 15 * 60_000), `watchdog:${orderId}`);
  }
  return changed;
}

export async function markOrderStatus(orderId: string, status: "expired" | "failed") {
  await db.update(orders).set({ status }).where(and(eq(orders.id, orderId), eq(orders.status, "pending")));
}

export async function markRefunded(orderId: string) {
  await db.update(orders).set({ status: "refunded" }).where(eq(orders.id, orderId));
}

/** Success page: ask Stripe directly (doesn't wait for the webhook). */
export async function confirmWithStripe(order: Order): Promise<Order> {
  if (order.status !== "pending" || !order.stripeSessionId) return order;
  try {
    const s = await stripe().checkout.sessions.retrieve(order.stripeSessionId);
    if (s.payment_status === "paid") await markPaid(order.id, typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id);
    else if (s.status === "expired") await markOrderStatus(order.id, "expired");
  } catch (e) {
    console.error("[confirm]", order.id, e);
  }
  return (await getOrder(order.id)) ?? order;
}

export async function ordersPendingWithSession(olderThanMin: number) {
  const [rows] = await pool.query(
    "SELECT id FROM orders WHERE status='pending' AND stripe_session_id IS NOT NULL AND created_at < UTC_TIMESTAMP() - INTERVAL ? MINUTE AND created_at > UTC_TIMESTAMP() - INTERVAL 1 DAY",
    [olderThanMin],
  );
  return (rows as { id: string }[]).map((r) => r.id);
}

export async function kidsByIds(ids: string[]) {
  return ids.length ? db.select().from(kids).where(inArray(kids.id, ids)) : [];
}
