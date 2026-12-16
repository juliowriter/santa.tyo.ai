import { z } from "zod";
import { clientIp, visitorCountry } from "@/server/geo";
import { requestOrigin } from "@/server/site";
import { gateName } from "@/server/name-gate";
import { createOrder, type NewKid } from "@/server/orders";
import { hit } from "@/server/rate-limit";
import { ACHIEVEMENTS, enabledSantas, GENDERS, LANGS, SANTAS } from "@/domain/catalog";
import { editionForCountry } from "@/domain/geo";
import { MAX_KIDS } from "@/domain/pricing";

export const dynamic = "force-dynamic";

const Kid = z.object({
  santa: z.enum(SANTAS).refine((s) => enabledSantas().includes(s)),
  name: z.string().min(1).max(40),
  spoken: z.string().max(60).optional().nullable(),
  gender: z.enum(GENDERS).default("m"),
  achievement: z.string().refine((a) => ACHIEVEMENTS.includes(a)),
});
const Body = z.object({
  edition: z.enum(["us", "br"]).optional(), // the price the page showed; must match what we charge
  lang: z.enum(LANGS),
  email: z.email().max(191),
  kids: z.array(Kid).min(1).max(MAX_KIDS),
  gift: z.object({ toEmail: z.email().max(191).optional().or(z.literal("")), from: z.string().max(80).optional(), note: z.string().max(300).optional() }).optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: false, reason: "bad_request", issues: parsed.error.issues.map((i) => i.path.join(".")) }, { status: 400 });
  const b = parsed.data;
  const ip = await clientIp();
  if (!(await hit(`order:ip:${ip}`, 20, 3600))) return Response.json({ ok: false, reason: "limited" }, { status: 429 });

  const kids: NewKid[] = [];
  for (const [i, k] of b.kids.entries()) {
    const g = await gateName(k.name, k.spoken);
    if (!g.ok) return Response.json({ ok: false, reason: g.reason, kid: i });
    kids.push({ santa: k.santa, lang: b.lang, name: g.name, spoken: g.spoken, gender: k.gender, achievement: k.achievement });
  }
  const country = await visitorCountry();
  if (b.edition && b.edition !== editionForCountry(country)) return Response.json({ ok: false, reason: "price_changed" }, { status: 409 });
  try {
    const o = await createOrder({
      origin: await requestOrigin(),
      kids, email: b.email.toLowerCase().trim(), locale: b.lang, edition: editionForCountry(country), ip, country,
      gift: b.gift?.toEmail ? { toEmail: b.gift.toEmail.toLowerCase().trim(), from: b.gift.from?.trim(), note: b.gift.note?.trim() } : undefined,
    });
    return Response.json({ ok: true, url: o.url, orderId: o.id });
  } catch (e) {
    console.error("[order] create failed", e);
    return Response.json({ ok: false, reason: "payment_unavailable" }, { status: 503 });
  }
}
