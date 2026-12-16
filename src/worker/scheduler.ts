import { statfs, unlink } from "node:fs/promises";
import { pool } from "@/server/db";
import { confirmWithStripe, getOrder, ordersPendingWithSession } from "@/server/orders";
import { abs, STORAGE_ROOT } from "@/server/storage";
import { raiseAlert } from "@/server/alerts";
import { cleanupRateLimits } from "@/server/rate-limit";

let lastMinute = -1;

/** Runs every loop; each task decides its own cadence. Never throws. */
export async function schedule() {
  const now = new Date();
  const minute = Math.floor(now.getTime() / 60_000);
  if (minute === lastMinute) return;
  lastMinute = minute;
  const m = now.getUTCMinutes();
  await safe("reconcile", reconcileStripe); // every minute: missed webhooks
  if (m % 10 === 0) await safe("disk", checkDisk);
  if (m === 7) await safe("cleanup", cleanupLocalVideos);
  if (m === 30) await safe("ratelimits", cleanupRateLimits);
  if (m % 5 === 0) await safe("failedjobs", checkFailedJobs);
}

async function safe(name: string, fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    console.error(`[scheduler] ${name}`, e);
  }
}

/** Webhook missed/delayed: ask Stripe about sessions still pending after 3 minutes. */
async function reconcileStripe() {
  for (const id of await ordersPendingWithSession(3)) {
    const o = await getOrder(id);
    if (o) await confirmWithStripe(o);
  }
}

async function checkDisk() {
  const s = await statfs(STORAGE_ROOT);
  const usedPct = 100 - (Number(s.bavail) / Number(s.blocks)) * 100;
  if (usedPct > 85) await raiseAlert("disk", `Disk ${usedPct.toFixed(0)}% used on ${process.env.APP_ENV}. Local video copies purge after 14 days.`, `disk:${new Date().toISOString().slice(0, 10)}`);
}

/** Local copies are a fallback: drop them 14 days after Bunny has them. */
async function cleanupLocalVideos() {
  const [rows] = await pool.query(
    "SELECT id, video_key FROM kids WHERE bunny_status='ready' AND video_key IS NOT NULL AND ready_at < UTC_TIMESTAMP() - INTERVAL 14 DAY LIMIT 500",
  );
  for (const r of rows as { id: string; video_key: string }[]) {
    await unlink(abs(r.video_key)).catch(() => {});
    await pool.query("UPDATE kids SET video_key=NULL WHERE id=?", [r.id]);
  }
}

async function checkFailedJobs() {
  const [rows] = await pool.query("SELECT COUNT(*) AS n FROM jobs WHERE status='failed' AND created_at > UTC_TIMESTAMP() - INTERVAL 1 HOUR");
  const n = Number((rows as { n: number }[])[0].n);
  if (n > 0) await raiseAlert("jobs_failed", `${n} job(s) failed in the last hour. See /admin.`, `jobsfailed:${new Date().toISOString().slice(0, 13)}`);
}
