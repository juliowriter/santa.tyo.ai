import { z } from "zod";
import { pool } from "@/server/db";
import { hit } from "@/server/rate-limit";
import { clientIp } from "@/server/geo";
import { raiseAlert } from "@/server/alerts";

const Body = z.object({ kidId: z.string().min(8).max(24), message: z.string().min(1).max(1000) });

export async function POST(req: Request) {
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ ok: false }, { status: 400 });
  if (!(await hit(`report:${await clientIp()}`, 5, 3600))) return Response.json({ ok: false }, { status: 429 });
  const [rows] = await pool.query("SELECT id FROM kids WHERE id=?", [p.data.kidId]);
  if (!(rows as unknown[]).length) return Response.json({ ok: false }, { status: 404 });
  await pool.query("INSERT INTO reports (kid_id, message) VALUES (?,?)", [p.data.kidId, p.data.message]);
  await raiseAlert("report", `Problem reported on video ${p.data.kidId}: ${p.data.message}`);
  return Response.json({ ok: true });
}
