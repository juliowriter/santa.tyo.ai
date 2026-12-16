import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Fraunces } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import "./globals.css";
import { requestOrigin } from "@/server/site";

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", axes: ["SOFT", "WONK"], display: "swap" });
const atkinson = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-atkinson", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return {
    metadataBase: new URL(await requestOrigin()),
    title: t("title"),
    description: t("desc"),
    openGraph: { title: t("title"), description: t("desc"), images: ["/og.jpg"], type: "website" },
    robots: process.env.APP_ENV === "prod" ? undefined : { index: false, follow: false },
  };
}

export const viewport: Viewport = { themeColor: "#0b1426", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();
  return (
    <html lang={locale === "pt" ? "pt-BR" : locale} className={`${fraunces.variable} ${atkinson.variable}`}>
      <body className="antialiased">
        <div className="snow" aria-hidden />
        <NextIntlClientProvider locale={locale} messages={messages}>
          <div className="relative z-10">{children}</div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
