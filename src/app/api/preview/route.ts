import { z } from "zod";
import { pool } from "@/server/db";
import { hit } from "@/server/rate-limit";
import { clientIp } from "@/server/geo";
import { gateName } from "@/server/name-gate";
import { getNameAudio } from "@/server/video/name-audio";
import { sign } from "@/server/ids";
import { SpendCapError } from "@/server/replicate";
import { LANGS } from "@/domain/catalog";

export const dynamic = "force-dynamic";

const Body = z.object({
  name: z.string().min(1).max(40),
  spoken: z.string().max(60).optional().nullable(),
  lang: z.enum(LANGS),
  device: z.string().min(8).max(64),
});

/** Free preview: Santa says the name (audio). The same audio is what gets lip-synced after payment. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: false, reason: "bad_request" }, { status: 400 });
  const { name, spoken, lang, device } = parsed.data;
  const ip = await clientIp();
  const log = (result: string, reason: string | null, cached = false) =>
    pool.query("INSERT INTO previews (device, ip, lang, name, result, reason, cached) VALUES (?,?,?,?,?,?,?)", [device, ip, lang, (spoken || name).slice(0, 60), result, reason, cached ? 1 : 0]).catch(() => {});

  // Limits: per device and per IP per day, plus a global brake per minute.
  const okDevice = await hit(`pv:d:${device}`, 12, 86400);
  const okIp = await hit(`pv:ip:${ip}`, 40, 86400);
  const okGlobal = await hit("pv:global", 120, 60);
  if (!okDevice || !okIp || !okGlobal) {
    await log("limited", !okGlobal ? "global" : !okDevice ? "device" : "ip");
    return Response.json({ ok: false, reason: "limited" }, { status: 429 });
  }

  const g = await gateName(name, spoken);
  if (!g.ok) {
    await log("blocked", g.reason);
    return Response.json({ ok: false, reason: g.reason });
  }
  try {
    const a = await getNameAudio(lang, g.spoken);
    await log("ok", null, a.cached);
    const url = `/media/${a.mp3}?t=${sign(a.mp3, 60 * 60 * 24)}`;
    return Response.json({ ok: true, name: g.name, spoken: g.spoken, url });
  } catch (e) {
    await log("error", e instanceof Error ? e.message.slice(0, 180) : "error");
    return Response.json({ ok: false, reason: e instanceof SpendCapError ? "busy" : "error" }, { status: 503 });
  }
}
