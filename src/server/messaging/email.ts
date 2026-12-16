import { pool } from "../db";

/**
 * Rexset email. MESSAGING_MODE=stub logs instead of sending (dev), except `force` (admin alerts).
 * Every attempt goes to messages_log.
 */
export async function sendEmail(
  to: string,
  subject: string,
  html: string,
  meta: { kind: string; orderId?: string; force?: boolean },
): Promise<{ ok: boolean; error?: string }> {
  // stub (dev): log only — except admin alerts (force) and mail to ADMIN_EMAILS / FREE_ORDER_EMAILS (testers).
  const admins = `${process.env.ADMIN_EMAILS || ""},${process.env.FREE_ORDER_EMAILS || ""}`.toLowerCase().split(",").map((e) => e.trim()).filter(Boolean);
  const stub = process.env.MESSAGING_MODE !== "live" && !meta.force && !admins.includes(to.trim().toLowerCase());
  let result: { ok: boolean; error?: string } = { ok: true };
  if (!stub) {
    const from = process.env.EMAIL_FROM || "Santa <santa@tyo.ai>";
    const m = from.match(/^(.*)<(.+)>$/);
    try {
      const res = await fetch("https://send.rexset.com/send.php", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-API-Key": process.env.REXSET_API_KEY || "" },
        body: JSON.stringify({ from: m ? m[2].trim() : from, from_name: m ? m[1].trim() : "Santa", to, subject, body: html, is_html: true }),
        signal: AbortSignal.timeout(15_000),
      });
      result = res.ok ? { ok: true } : { ok: false, error: `rexset ${res.status}` };
    } catch (e) {
      result = { ok: false, error: `rexset ${e instanceof Error ? e.message : String(e)}` };
    }
  }
  await pool
    .query("INSERT INTO messages_log (order_id, to_addr, kind, subject, status, error) VALUES (?,?,?,?,?,?)", [
      meta.orderId ?? null, to, meta.kind, subject.slice(0, 300), stub ? "stub" : result.ok ? "sent" : "failed", result.error ?? null,
    ])
    .catch((e) => console.error("[email] log failed", e));
  return result;
}
