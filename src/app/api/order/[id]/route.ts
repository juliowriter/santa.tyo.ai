import { getKids, getOrder } from "@/server/orders";
import { kidPublic } from "@/server/public";

export const dynamic = "force-dynamic";

/** Polled by the order page until every video is ready. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const order = await getOrder(id);
  if (!order) return Response.json({ ok: false }, { status: 404 });
  const kids = await getKids(id);
  return Response.json({ ok: true, status: order.status, kids: kids.map(kidPublic) }, { headers: { "Cache-Control": "no-store" } });
}
