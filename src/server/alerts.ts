import { pool } from "./db";
import { sendEmail } from "./messaging/email";

/**
 * Something needs a human: store it (admin dashboard) and email the admins once per dedupeKey.
 * Never throws: alerting must not break the thing that is already failing.
 */
export async function raiseAlert(kind: string, message: string, dedupeKey?: string) {
  try {
    const [r] = await pool.query("INSERT IGNORE INTO alerts (kind, message, dedupe_key) VALUES (?,?,?)", [kind, message.slice(0, 1000), dedupeKey ?? null]);
    const fresh = (r as { affectedRows: number }).affectedRows > 0;
    console.error(`[alert] ${kind}: ${message}`);
    if (!fresh) return;
    const admins = (process.env.ADMIN_EMAILS || "").split(",").map((s) => s.trim()).filter(Boolean);
    for (const to of admins) {
      await sendEmail(to, `[Santa ${process.env.APP_ENV ?? ""}] ${kind}`, `<p>${escapeHtml(message)}</p><p><a href="${process.env.APP_URL}/admin">Open admin</a></p>`, { kind: "alert", force: true });
    }
  } catch (e) {
    console.error("[alert] failed to record", kind, message, e);
  }
}

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
