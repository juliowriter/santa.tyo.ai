import { getLocale, getTranslations } from "next-intl/server";
import { OrderFlow } from "@/components/OrderFlow";
import { SampleVideo } from "@/components/SampleVideo";
import { sampleFor } from "@/server/samples";
import { Header, Footer } from "@/components/Chrome";
import { visitorEdition } from "@/server/geo";
import { formatMoney, PRICES } from "@/domain/pricing";
import { ACHIEVEMENTS, achievementLabel, enabledSantas, type Lang } from "@/domain/catalog";

export const dynamic = "force-dynamic";

export default async function Home() {
  const t = await getTranslations("hero");
  const locale = (await getLocale()) as Lang;
  const edition = await visitorEdition();
  const p = PRICES[edition];
  const price = formatMoney(p.first, p.currency);
  const extra = formatMoney(p.extra, p.currency);
  const achievements = ACHIEVEMENTS.map((k) => ({ key: k, label: achievementLabel(k, locale) }));

  return (
    <>
      <Header />
      <main className="mx-auto max-w-xl px-4 pb-16">
        <section className="pt-6 pb-8 text-center">
          <p className="rise text-sm font-bold uppercase tracking-[0.2em] text-gold-soft/80">✦ {t("kicker")} ✦</p>
          <h1 className="rise font-display mt-3 text-[2.6rem] leading-[1.05] sm:text-5xl" style={{ animationDelay: "80ms" }}>
            {t.rich("title", { gold: (c) => <span className="gold-foil">{c}</span> })}
          </h1>
          <p className="rise mx-auto mt-4 max-w-md text-lg text-parchment/85" style={{ animationDelay: "160ms" }}>
            {t("sub")}
          </p>
          <p className="rise mt-3 text-sm text-gold-soft/80" style={{ animationDelay: "220ms" }}>
            {t("price", { price, extra })}
          </p>
        </section>
        <SampleVideo sample={sampleFor(locale)} />
        <OrderFlow
          lang={locale}
          prices={{ first: p.first, extra: p.extra, currency: p.currency }}
          achievements={achievements}
          santas={enabledSantas()}
        />
      </main>
      <Footer />
    </>
  );
}
