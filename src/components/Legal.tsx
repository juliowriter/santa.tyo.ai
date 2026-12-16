import { getLocale } from "next-intl/server";
import { Header, Footer } from "./Chrome";

type Doc = Record<"en" | "pt" | "es", { title: string; body: string[] }>;

export async function Legal({ doc }: { doc: Doc }) {
  const l = (await getLocale()) as "en" | "pt" | "es";
  const d = doc[l] ?? doc.en;
  return (
    <>
      <Header />
      <main className="mx-auto max-w-xl px-4 py-8">
        <article className="parchment space-y-3 p-6">
          <h1 className="font-display text-3xl">{d.title}</h1>
          {d.body.map((p, i) => <p key={i}>{p}</p>)}
          <p className="text-sm text-ink-soft">Tayon, Inc. · santa@tyo.ai</p>
        </article>
      </main>
      <Footer />
    </>
  );
}
