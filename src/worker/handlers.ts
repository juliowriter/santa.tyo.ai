import { eq } from "drizzle-orm";
import { db, pool } from "@/server/db";
import { kids } from "@/server/db/schema";
import { enqueue, registerHandler, RetryLater } from "./queue";
import { renderKid, upgradeKid } from "@/server/render";
import { getKid, getKids, getOrder } from "@/server/orders";
import { createVideo, deleteVideo, uploadVideo, videoStatus, bunnyEnabled } from "@/server/video/bunny";
import { abs } from "@/server/storage";
import { raiseAlert } from "@/server/alerts";
import { sendOrderEmails } from "@/server/emails";

registerHandler("render.kid", async (p, job) => {
  const kidId = String(p.kidId);
  try {
    await renderKid(kidId, job.attempts);
  } catch (e) {
    if (e instanceof RetryLater) throw e;
    await db.update(kids).set({ error: (e instanceof Error ? e.message : String(e)).slice(0, 2000) }).where(eq(kids.id, kidId));
    if (job.attempts >= job.maxAttempts) {
      await db.update(kids).set({ status: "failed" }).where(eq(kids.id, kidId));
      await raiseAlert("render_failed", `Kid ${kidId} failed after ${job.attempts} attempts: ${e instanceof Error ? e.message : e}. Re-render or refund from /admin.`, `failed:${kidId}`);
    }
    throw e;
  }
});

registerHandler("render.upgrade", async (p) => upgradeKid(String(p.kidId)));

registerHandler("bunny.upload", async (p) => {
  if (!bunnyEnabled()) return; // local file keeps serving
  const kid = await getKid(String(p.kidId));
  if (!kid?.videoKey || kid.status !== "ready") return;
  await db.update(kids).set({ bunnyStatus: "uploading" }).where(eq(kids.id, kid.id));
  const guid = await createVideo(`${kid.orderId}/${kid.id}`);
  try {
    await uploadVideo(guid, abs(kid.videoKey));
  } catch (e) {
    await deleteVideo(guid);
    await db.update(kids).set({ bunnyStatus: "failed" }).where(eq(kids.id, kid.id));
    throw e; // retried with backoff; the page keeps using the local file meanwhile
  }
  await db.update(kids).set({ bunnyGuid: guid, bunnyStatus: "processing" }).where(eq(kids.id, kid.id));
  if (typeof p.replaceGuid === "string" && p.replaceGuid) await deleteVideo(p.replaceGuid);
  await enqueue("bunny.check", { kidId: kid.id, guid, n: 1 }, new Date(Date.now() + 30_000), `bcheck:${guid}:1`);
});

registerHandler("bunny.check", async (p) => {
  const kid = await getKid(String(p.kidId));
  const guid = String(p.guid);
  const n = Number(p.n) || 1;
  if (!kid || kid.bunnyGuid !== guid) return; // replaced meanwhile
  const s = await videoStatus(guid);
  if (s.status === 4) {
    await db.update(kids).set({ bunnyStatus: "ready" }).where(eq(kids.id, kid.id));
    return;
  }
  if (s.status === 5 || s.status === 6 || n > 40) {
    await db.update(kids).set({ bunnyStatus: "failed", bunnyGuid: null }).where(eq(kids.id, kid.id));
    await deleteVideo(guid);
    await raiseAlert("bunny_failed", `Bunny encode failed for kid ${kid.id} (status ${s.status}); serving local file, retrying upload.`, `bunny:${guid}`);
    if (n <= 40) await enqueue("bunny.upload", { kidId: kid.id }, new Date(Date.now() + 5 * 60_000), `bunny-retry:${kid.id}:${guid}`);
    return;
  }
  await enqueue("bunny.check", { kidId: kid.id, guid, n: n + 1 }, new Date(Date.now() + 30_000), `bcheck:${guid}:${n + 1}`);
});

/** Email once every kid in the order is ready (atomic claim on emailed_at). */
registerHandler("order.notify", async (p) => {
  const order = await getOrder(String(p.orderId));
  if (!order || order.status !== "paid" || order.emailedAt) return;
  const all = await getKids(order.id);
  if (all.some((k) => k.status !== "ready" && k.status !== "failed")) return; // the last kid's job will send it
  const [r] = await pool.query("UPDATE orders SET emailed_at=UTC_TIMESTAMP() WHERE id=? AND emailed_at IS NULL", [order.id]);
  if ((r as { affectedRows: number }).affectedRows === 0) return;
  try {
    await sendOrderEmails(order, all);
  } catch (e) {
    await pool.query("UPDATE orders SET emailed_at=NULL WHERE id=?", [order.id]);
    throw e;
  }
});

/** 15 min after payment: everything should be ready. If not, a human looks. */
registerHandler("order.watchdog", async (p) => {
  const order = await getOrder(String(p.orderId));
  if (!order || order.status !== "paid") return;
  const late = (await getKids(order.id)).filter((k) => k.status !== "ready");
  if (late.length) await raiseAlert("order_late", `Order ${order.id} paid 15+ min ago; not ready: ${late.map((k) => `${k.name}(${k.status})`).join(", ")}`, `late:${order.id}`);
});

registerHandler("noop", async () => {});

