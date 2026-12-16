"use server";

import { revalidatePath } from "next/cache";
import { pool } from "@/server/db";
import { requireAdmin } from "@/server/admin";
import { enqueue } from "@/worker/queue";
import { getOrder, markRefunded } from "@/server/orders";
import { refund } from "@/server/payments/stripe";

export async function rerender(form: FormData) {
  await requireAdmin();
  const kidId = String(form.get("kidId"));
  await pool.query("UPDATE kids SET status='queued', error=NULL WHERE id=?", [kidId]);
  await enqueue("render.kid", { kidId }, new Date(), `render:${kidId}:admin:${Date.now()}`, 4);
  revalidatePath("/admin");
}

export async function refundOrder(form: FormData) {
  await requireAdmin();
  const o = await getOrder(String(form.get("orderId")));
  if (!o || o.status !== "paid" || !o.stripePaymentIntent) return;
  await refund(o.stripePaymentIntent, o.id);
  await markRefunded(o.id);
  revalidatePath("/admin");
}

export async function closeReport(form: FormData) {
  await requireAdmin();
  await pool.query("UPDATE reports SET status='done' WHERE id=?", [Number(form.get("id"))]);
  revalidatePath("/admin");
}
