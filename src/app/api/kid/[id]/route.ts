import { getKid, getOrder } from "@/server/orders";
import { kidPublic } from "@/server/public";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const kid = await getKid((await ctx.params).id);
  if (!kid) return Response.json({ ok: false }, { status: 404 });
  const order = await getOrder(kid.orderId);
  if (order?.status !== "paid") return Response.json({ ok: false }, { status: 404 });
  return Response.json({ ok: true, kid: kidPublic(kid) }, { headers: { "Cache-Control": "no-store" } });
}
