import type { Metadata } from "next";
import { pool } from "@/server/db";
import { requireAdmin } from "@/server/admin";
import { closeReport, refundOrder, rerender } from "./actions";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Row = Record<string, string | number | null | Date>;
const q = async (sql: string, args: unknown[] = []) => (await pool.query(sql, args))[0] as Row[];
const money = (c: number, cur: string) => (cur === "brl" ? `R$${(c / 100).toFixed(2)}` : `$${(c / 100).toFixed(2)}`);

export default async function Admin() {
  await requireAdmin();
  const [today] = await q(`SELECT
      (SELECT COUNT(*) FROM orders WHERE status='paid' AND paid_at >= UTC_DATE()) paid,
      (SELECT COALESCE(SUM(amount),0) FROM orders WHERE status='paid' AND currency='usd' AND paid_at >= UTC_DATE()) usd,
      (SELECT COALESCE(SUM(amount),0) FROM orders WHERE status='paid' AND currency='brl' AND paid_at >= UTC_DATE()) brl,
      (SELECT COUNT(*) FROM kids k JOIN orders o ON o.id=k.order_id WHERE o.status='paid' AND o.paid_at >= UTC_DATE()) kids,
      (SELECT COUNT(DISTINCT device) FROM previews WHERE result='ok' AND created_at >= UTC_DATE()) previewers,
      (SELECT COUNT(*) FROM orders WHERE created_at >= UTC_DATE()) checkouts,
      (SELECT COALESCE(SUM(cost_usd),0) FROM api_calls WHERE created_at >= UTC_DATE()) spend,
      (SELECT COALESCE(SUM(cost_usd),0) FROM api_calls) spend_all,
      (SELECT COUNT(*) FROM name_clips WHERE status='ready') library,
      (SELECT COALESCE(SUM(uses),0) FROM name_clips) library_uses,
      (SELECT COUNT(*) FROM jobs WHERE status='pending') queue,
      (SELECT COUNT(*) FROM jobs WHERE status='failed') failed_jobs`);
  const problems = await q(`SELECT k.id, k.name, k.santa, k.lang, k.status, k.variant, k.error, k.attempts, k.bunny_status, o.id order_id, o.email, o.paid_at
      FROM kids k JOIN orders o ON o.id=k.order_id
      WHERE o.status='paid' AND (k.status IN ('queued','rendering','failed') OR k.variant='voiceover' OR k.bunny_status='failed')
      ORDER BY o.paid_at LIMIT 100`);
  const alerts = await q("SELECT kind, message, created_at FROM alerts ORDER BY id DESC LIMIT 25");
  const reports = await q("SELECT r.id, r.kid_id, r.message, r.created_at, k.order_id FROM reports r JOIN kids k ON k.id=r.kid_id WHERE r.status='open' ORDER BY r.id DESC");
  const orders = await q(`SELECT o.id, o.email, o.status, o.amount, o.currency, o.country, o.created_at, o.emailed_at,
      GROUP_CONCAT(CONCAT(k.name,':',k.status) ORDER BY k.position SEPARATOR ', ') kids
      FROM orders o JOIN kids k ON k.order_id=o.id GROUP BY o.id ORDER BY o.created_at DESC LIMIT 50`);

  const card = "rounded-xl bg-white/10 p-3";
  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 text-sm">
      <h1 className="font-display text-3xl text-gold-soft">Santa admin · {process.env.APP_ENV}</h1>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className={card}>Paid orders today<br /><b className="text-2xl">{String(today.paid)}</b> ({String(today.kids)} kids)</div>
        <div className={card}>Revenue today<br /><b className="text-2xl">{money(Number(today.usd), "usd")}</b> + {money(Number(today.brl), "brl")}</div>
        <div className={card}>Preview → checkout → paid<br /><b className="text-2xl">{String(today.previewers)} → {String(today.checkouts)} → {String(today.paid)}</b></div>
        <div className={card}>API spend today / all<br /><b className="text-2xl">${Number(today.spend).toFixed(2)}</b> / ${Number(today.spend_all).toFixed(2)} (cap ${process.env.REPLICATE_DAILY_CAP_USD})</div>
        <div className={card}>Name library<br /><b className="text-2xl">{String(today.library)}</b> clips · {String(today.library_uses)} uses</div>
        <div className={card}>Queue<br /><b className="text-2xl">{String(today.queue)}</b> pending · {String(today.failed_jobs)} failed</div>
      </section>

      <section>
        <h2 className="mb-2 text-xl font-bold">Needs attention ({problems.length})</h2>
        <table className="w-full">
          <tbody>
            {problems.map((p) => (
              <tr key={String(p.id)} className="border-b border-white/10 align-top">
                <td className="py-2"><a className="underline" href={`/o/${p.order_id}`}>{String(p.name)}</a> · {String(p.santa)}/{String(p.lang)}<br /><span className="text-parchment/60">{String(p.email)}</span></td>
                <td>{String(p.status)} {p.variant === "voiceover" && "· VOICEOVER"} · bunny {String(p.bunny_status)} · tries {String(p.attempts)}</td>
                <td className="max-w-md break-words text-parchment/60">{String(p.error ?? "")}</td>
                <td className="whitespace-nowrap">
                  <form action={rerender} className="inline"><input type="hidden" name="kidId" value={String(p.id)} /><button className="rounded bg-gold-soft px-2 py-1 text-night">Re-render</button></form>{" "}
                  <form action={refundOrder} className="inline"><input type="hidden" name="orderId" value={String(p.order_id)} /><button className="rounded bg-wax px-2 py-1">Refund order</button></form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-2 text-xl font-bold">Problem reports ({reports.length})</h2>
        {reports.map((r) => (
          <div key={String(r.id)} className="mb-2 rounded-xl bg-white/10 p-3">
            <a className="underline" href={`/v/${r.kid_id}`}>video {String(r.kid_id)}</a> · {String(r.created_at)}<p className="mt-1">{String(r.message)}</p>
            <form action={closeReport}><input type="hidden" name="id" value={String(r.id)} /><button className="mt-2 rounded bg-white/20 px-2 py-1">Mark done</button></form>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-2 text-xl font-bold">Alerts</h2>
        <ul className="space-y-1">{alerts.map((a, i) => <li key={i}><b>{String(a.kind)}</b> · {String(a.created_at)} · {String(a.message)}</li>)}</ul>
      </section>

      <section>
        <h2 className="mb-2 text-xl font-bold">Recent orders</h2>
        <table className="w-full">
          <tbody>
            {orders.map((o) => (
              <tr key={String(o.id)} className="border-b border-white/10">
                <td className="py-1"><a className="underline" href={`/o/${o.id}`}>{String(o.id).slice(0, 8)}</a></td>
                <td>{String(o.email)}</td><td>{String(o.status)}</td><td>{money(Number(o.amount), String(o.currency))} · {String(o.country ?? "??")}</td>
                <td>{String(o.kids)}</td><td>{o.emailed_at ? "emailed" : ""}</td><td className="text-parchment/60">{String(o.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
