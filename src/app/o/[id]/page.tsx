import { notFound } from "next/navigation";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { confirmWithStripe, getKids, getOrder } from "@/server/orders";
import { kidPublic } from "@/server/public";
import { Header, Footer } from "@/components/Chrome";
import { OrderStatus } from "@/components/OrderStatus";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let order = await getOrder(id);
  if (!order) notFound();
  if (order.status === "pending") order = await confirmWithStripe(order); // don't wait for the webhook
  const t = await getTranslations("order");
  const kids = (await getKids(id)).map(kidPublic);

  return (
    <>
      <Header next={`/o/${id}`} />
      <main className="mx-auto max-w-xl px-4 pb-16 pt-6">
        {order.status === "expired" || order.status === "failed" ? (
          <div className="parchment p-6 text-center">
            <p className="font-display text-2xl">{t("expired")}</p>
            <Link href="/" className="btn-wax mt-5">{t("again")}</Link>
          </div>
        ) : (
          <OrderStatus orderId={id} initialStatus={order.status} initialKids={kids} />
        )}
      </main>
      <Footer />
    </>
  );
}
