import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { getKid, getOrder } from "@/server/orders";
import { kidPublic } from "@/server/public";
import { Header, Footer } from "@/components/Chrome";
import { VideoPage } from "@/components/VideoPage";
import { pool } from "@/server/db";
import { requestOrigin } from "@/server/site";

export const dynamic = "force-dynamic";
/** Link previews (WhatsApp, iMessage…) are personal — "A message from Santa for Sofia" — not a sales pitch. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const kid = await getKid((await params).id);
  const robots = { index: false, follow: false };
  if (!kid) return { robots };
  const t = await getTranslations({ locale: kid.lang, namespace: "share" });
  const title = t("title", { name: kid.name });
  const description = t("desc", { name: kid.name });
  const image = kidPublic(kid).poster || "/og.jpg";
  const ogLocale = { pt: "pt_BR", es: "es_419", en: "en_US" }[kid.lang as string] || "en_US";
  return {
    title,
    description,
    robots,
    openGraph: { title, description, images: [{ url: image, width: 1280, height: 720 }], type: "video.other", siteName: t("site"), locale: ogLocale },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function Video({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kid = await getKid(id);
  if (!kid) notFound();
  const order = await getOrder(kid.orderId);
  if (!order || order.status !== "paid") notFound();
  const t = await getTranslations("video");
  const shareText = (await getTranslations({ locale: kid.lang, namespace: "share" }))("text", { name: kid.name }); // video's language, not the sender's
  await pool.query("UPDATE kids SET views=views+1 WHERE id=?", [id]).catch(() => {});
  const pub = kidPublic(kid);
  const url = `${await requestOrigin()}/v/${id}`;

  return (
    <>
      <Header next={`/v/${id}`} />
      <main className="mx-auto max-w-3xl px-4 pb-16 pt-4">
        <p className="text-center text-parchment/70">{t("for")}</p>
        <h1 className="font-display gold-foil text-center text-5xl leading-tight">{kid.name}</h1>
        {order.giftNote && (
          <div className="parchment mx-auto mt-4 max-w-md p-4 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink-soft">🎁 {t("gift")}</p>
            <p className="font-display mt-2 text-xl italic">“{order.giftNote}”</p>
            {order.giftFrom && <p className="mt-1 text-ink-soft">— {order.giftFrom}</p>}
          </div>
        )}
        <VideoPage kid={pub} shareUrl={url} shareText={shareText} />
      </main>
      <Footer />
    </>
  );
}
