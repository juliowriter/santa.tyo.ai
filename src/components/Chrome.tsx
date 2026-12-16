import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Flag } from "./Flags";

const LANGS = [
  ["en", "English"],
  ["pt", "Português"],
  ["es", "Español"],
] as const;

export async function Header({ next = "/" }: { next?: string }) {
  const locale = await getLocale();
  return (
    <header className="mx-auto flex max-w-xl items-center justify-between px-4 pt-4">
      <Link href="/" className="font-display text-xl text-gold-soft">
        🎅 <span className="align-middle">{process.env.BRAND_NAME || "Santa"}</span>
      </Link>
      <nav className="flex gap-1 text-sm" aria-label="Language">
        {LANGS.map(([code, label]) => (
          <a
            key={code}
            href={`/lang/${code}?next=${encodeURIComponent(next)}`}
            aria-label={label}
            title={label}
            aria-current={locale === code ? "true" : undefined}
            className={`rounded-lg p-1.5 transition ${locale === code ? "bg-gold-soft/90 ring-2 ring-gold-soft" : "opacity-60 hover:opacity-100"}`}
          >
            <Flag code={code} />
          </a>
        ))}
      </nav>
    </header>
  );
}

export async function Footer() {
  const t = await getTranslations("footer");
  return (
    <footer className="mx-auto max-w-xl px-4 pb-10 text-center text-sm text-parchment/50">
      <p>
        {t("made")} ❄ {t("by")}{" "}
        <a href="https://tayon.ai" target="_blank" rel="noopener" className="underline hover:text-parchment">
          Tayon.ai
        </a>
      </p>
      <p className="mt-2 space-x-4">
        <Link href="/privacy" className="underline">{t("privacy")}</Link>
        <Link href="/terms" className="underline">{t("terms")}</Link>
      </p>
    </footer>
  );
}
