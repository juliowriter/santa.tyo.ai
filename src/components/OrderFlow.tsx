"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { countryFromTimezone, editionForCountry } from "@/domain/geo";

type Lang = "en" | "pt" | "es";
type SantaKey = "white" | "black" | "latino" | "asian";
type Kid = {
  santa: SantaKey;
  name: string;
  spoken: string;
  gender: "m" | "f";
  achievement: string;
  preview?: { url: string; name: string; spoken: string }; // what Santa actually said (approved)
};

const LIGHT_COLORS = ["#ff4d5e", "#ffd166", "#4ade80", "#60a5fa"];
const STORE = "sc_flow_v1";

const money = (cents: number, cur: "usd" | "brl") =>
  cur === "brl" ? `R$ ${(cents / 100).toFixed(2).replace(".", ",")}` : `$${(cents / 100).toFixed(2)}`;

function deviceId() {
  try {
    let d = localStorage.getItem("sc_device");
    if (!d) {
      d = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem("sc_device", d);
    }
    return d;
  } catch {
    return "nostorage-" + Math.random().toString(36).slice(2, 12);
  }
}

const emptyKid = (santa: SantaKey = "white"): Kid => ({ santa, name: "", spoken: "", gender: "m", achievement: "wonderful" });

export function OrderFlow({
  lang,
  prices,
  achievements,
  santas: SANTAS,
}: {
  santas: SantaKey[];
  lang: Lang;
  prices: { first: number; extra: number; currency: "usd" | "brl" };
  achievements: { key: string; label: string }[];
}) {
  const t = useTranslations();
  const router = useRouter();
  const edition = prices.currency === "brl" ? "br" : "us"; // the price this page shows
  const [step, setStep] = useState(0); // 0 name · 1 Santa · 2 good deed · 3 send
  const [kids, setKids] = useState<Kid[]>([emptyKid(SANTAS[0])]);
  const [cur, setCur] = useState(0);
  const [email, setEmail] = useState("");
  const [gift, setGift] = useState(false);
  const [giftTo, setGiftTo] = useState("");
  const [giftFrom, setGiftFrom] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"" | "preview" | "pay">("");
  const [err, setErr] = useState("");
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const top = useRef<HTMLDivElement | null>(null);
  const kid = kids[cur];
  const needsGender = lang !== "en";

  // restore after coming back from a cancelled checkout; time-zone cookie for price edition fallback
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem(STORE) || "null");
      if (s?.kids?.length) {
        requestAnimationFrame(() => {
          setKids(s.kids);
          setEmail(s.email || "");
          if (new URLSearchParams(location.search).has("cancelled")) setStep(3);
        });
      }
      // Time-zone fallback for when Cloudflare's country header is missing. If it changes the price
      // edition (first visit from Brazil), re-render once so R$ shows right away.
      const tzCountry = countryFromTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
      const had = document.cookie.match(/(?:^|; )sc_country=([A-Z]{2})/)?.[1];
      if (tzCountry && had !== tzCountry) {
        document.cookie = `sc_country=${tzCountry};path=/;max-age=31536000;samesite=lax`;
        if (!had && editionForCountry(tzCountry) !== edition) router.refresh();
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount (restore + country cookie)
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify({ kids, email }));
    } catch {}
  }, [kids, email]);

  const total = useMemo(() => prices.first + (kids.length - 1) * prices.extra, [kids.length, prices]);
  const update = (patch: Partial<Kid>) => setKids((ks) => ks.map((k, i) => (i === cur ? { ...k, ...patch } : k)));
  const go = (s: number) => {
    setErr("");
    setStep(s);
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const previewFresh = kid.preview && kid.preview.name === kid.name.trim() && kid.preview.spoken === (kid.spoken.trim() || kid.name.trim());

  async function hear() {
    setErr("");
    if (!kid.name.trim()) return setErr(t("errors.shape"));
    if (previewFresh && kid.preview) return play(kid.preview.url);
    setBusy("preview");
    try {
      const res = await fetch("/api/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: kid.name, spoken: kid.spoken || null, lang, device: deviceId() }),
      });
      const j = await res.json().catch(() => ({ ok: false, reason: "error" }));
      if (!j.ok) return setErr(t(`errors.${j.reason in ERR ? j.reason : "error"}`));
      update({ name: j.name, preview: { url: j.url, name: j.name, spoken: j.spoken } });
      play(j.url);
    } catch {
      setErr(t("errors.error"));
    } finally {
      setBusy("");
    }
  }

  function play(url: string) {
    audio.current?.pause();
    const a = new Audio(url);
    audio.current = a;
    setPlaying(true);
    a.onended = () => setPlaying(false);
    a.onerror = () => setPlaying(false);
    void a.play().catch(() => setPlaying(false));
  }

  async function pay() {
    setErr("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setErr(t("errors.email"));
    if (gift && giftTo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(giftTo.trim())) return setErr(t("errors.email"));
    setBusy("pay");
    try {
      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          edition,
          lang,
          email: email.trim(),
          kids: kids.map((k) => ({ santa: k.santa, name: k.preview?.name ?? k.name, spoken: k.preview?.spoken ?? (k.spoken || null), gender: k.gender, achievement: k.achievement })),
          gift: gift && giftTo ? { toEmail: giftTo.trim(), from: giftFrom.trim(), note: note.trim() } : undefined,
        }),
      });
      const j = await res.json().catch(() => ({ ok: false, reason: "error" }));
      if (j.reason === "price_changed") {
        setBusy("");
        setErr(t("errors.price_changed"));
        router.refresh(); // server re-renders the prices for this country; the form keeps its state
        return;
      }
      if (!j.ok || !j.url) {
        setBusy("");
        if (typeof j.kid === "number") {
          setCur(j.kid);
          go(0);
        }
        return setErr(t(`errors.${j.reason in ERR ? j.reason : "error"}`));
      }
      window.location.assign(j.url);
    } catch {
      setBusy("");
      setErr(t("errors.error"));
    }
  }

  const prevStep = step === 2 && SANTAS.length < 2 ? 0 : step - 1;
  const steps = [t("steps.name"), t("steps.santa"), t("steps.deed"), t("steps.send")];

  return (
    <div ref={top} className="scroll-mt-4">
      {/* String of lights = progress */}
      <ol className="lights mb-5 px-2" aria-label="progress">
        {steps.map((s, i) => (
          <li key={s} className="flex-1 text-center" style={{ color: LIGHT_COLORS[i] }}>
            <span className={`bulb ${i <= step ? "on" : ""}`} />
            <span className={`mt-3 block text-xs font-bold ${i === step ? "text-parchment" : "text-parchment/50"}`}>{s}</span>
          </li>
        ))}
      </ol>

      <div className="parchment p-5 sm:p-7">
        {kids.length > 1 && step < 3 && (
          <p className="mb-2 text-sm font-bold text-ink-soft">{t("kids.kid", { n: cur + 1 })}</p>
        )}

        {step === 1 && (
          <section className="rise">
            <h2 className="font-display text-3xl">{kid.name.trim() ? t("santa.title", { name: kid.preview?.name || kid.name.trim() }) : t("santa.titleNoName")}</h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {SANTAS.map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    update({ santa: s });
                    go(2);
                  }}
                  className={`group relative overflow-hidden rounded-2xl border-4 text-left transition ${kid.santa === s ? "border-wax" : "border-transparent"}`}
                  aria-pressed={kid.santa === s}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/santas/${s}.jpg`} alt={t(`santa.${s}`)} width={480} height={600} className="aspect-[4/5] w-full object-cover transition duration-500 group-hover:scale-105" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-3 pt-10 font-bold text-white">
                    {t("santa.pick")} →
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {step === 0 && (
          <section className="rise">
            <h2 className="font-display text-3xl leading-tight">{t("name.title")}</h2>
            <label className="mt-5 block font-bold" htmlFor="kidname">{t("name.label")}</label>
            <input
              id="kidname"
              className="field mt-2"
              value={kid.name}
              maxLength={30}
              autoComplete="off"
              autoCapitalize="words"
              placeholder={t("name.placeholder")}
              onChange={(e) => update({ name: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && hear()}
            />
            {needsGender && (
              <div className="mt-4">
                <div className="grid grid-cols-2 gap-2">
                  {(["m", "f"] as const).map((g) => (
                    <button key={g} className="chip text-center" aria-pressed={kid.gender === g} onClick={() => update({ gender: g })}>
                      {g === "m" ? t("name.boy") : t("name.girl")}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-sm text-ink-soft">{t("name.genderHint")}</p>
              </div>
            )}
            <details className="mt-4" open={!!kid.spoken}>
              <summary className="cursor-pointer font-bold text-ink-soft">{t("name.sayIt")}</summary>
              <input className="field mt-2" value={kid.spoken} maxLength={30} autoComplete="off" placeholder={kid.name || t("name.placeholder")} onChange={(e) => update({ spoken: e.target.value })} />
              <p className="mt-1 text-sm text-ink-soft">{t("name.sayItHint")}</p>
            </details>

            {/* The preview moment: Santa says it, the name writes itself on the Nice List tag */}
            <button className="btn-wax mt-6 w-full" onClick={hear} disabled={busy === "preview"}>
              {busy === "preview" ? <span className="spinner" /> : <span aria-hidden>{playing ? "🔊" : "▶"}</span>}
              {busy === "preview" ? t("name.hearing") : previewFresh ? t("name.again") : t("name.hear")}
            </button>
            {previewFresh && kid.preview && (
              <div className="mt-5 rounded-2xl border border-gold/40 bg-white/60 p-4 text-center">
                <p className="text-xs font-bold uppercase tracking-[0.25em] text-ink-soft">Nice List ✓</p>
                <p className="font-display text-4xl text-[#a8741e]">
                  <span key={kid.preview.url + String(playing)} className="write-in" style={{ fontStyle: "italic" }}>{kid.preview.name}</span>
                </p>
                <p className="mt-2 text-sm text-ink-soft">{t("name.wrong")}</p>
                <button className="btn-wax mt-4 w-full" onClick={() => go(SANTAS.length > 1 ? 1 : 2)}>
                  ✓ {t("name.ok")}
                </button>
              </div>
            )}
          </section>
        )}

        {step === 2 && (
          <section className="rise">
            <h2 className="font-display text-3xl leading-tight">{t("deed.title")}</h2>
            <p className="mt-1 text-ink-soft">{t("deed.sub")}</p>
            <div className="mt-4 flex flex-col gap-2">
              {achievements.map((a) => (
                <button key={a.key} className="chip" aria-pressed={kid.achievement === a.key} onClick={() => update({ achievement: a.key })}>
                  {kid.achievement === a.key ? "★ " : "☆ "}
                  {a.label}
                </button>
              ))}
            </div>
            <button className="btn-wax mt-6 w-full" onClick={() => go(3)}>
              {t("steps.send")} →
            </button>
          </section>
        )}

        {step === 3 && (
          <section className="rise">
            <ul className="space-y-2">
              {kids.map((k, i) => (
                <li key={i} className="flex items-center gap-3 rounded-2xl bg-white/60 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/santas/${k.santa}.jpg`} alt="" className="h-12 w-12 rounded-full object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display truncate text-2xl">{k.preview?.name || k.name}</p>
                    <p className="truncate text-sm text-ink-soft">{achievements.find((a) => a.key === k.achievement)?.label}</p>
                  </div>
                  <p className="text-sm font-bold">{money(i === 0 ? prices.first : prices.extra, prices.currency)}</p>
                  {kids.length > 1 && (
                    <button
                      className="px-2 text-ink-soft"
                      aria-label={t("kids.remove")}
                      onClick={() => {
                        setKids((ks) => ks.filter((_, j) => j !== i));
                        setCur(0);
                      }}
                    >
                      ✕
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {kids.length < 6 && (
              <button
                className="btn-ghost mt-3 w-full"
                onClick={() => {
                  setKids((ks) => [...ks, emptyKid(kids[kids.length - 1].santa)]);
                  setCur(kids.length);
                  go(0);
                }}
              >
                + {t("kids.add", { extra: money(prices.extra, prices.currency) })}
              </button>
            )}
            {kids.length > 1 && <p className="mt-1 text-center text-sm text-ink-soft">{t("kids.video")}</p>}

            <h2 className="font-display mt-6 text-3xl">{t("send.title")}</h2>
            <label className="mt-3 block font-bold" htmlFor="email">{t("send.email")}</label>
            <input id="email" type="email" inputMode="email" autoComplete="email" className="field mt-2" value={email} onChange={(e) => setEmail(e.target.value)} />
            <p className="mt-1 text-sm text-ink-soft">{t("send.emailHint")}</p>

            <label className="mt-4 flex cursor-pointer items-center gap-3 font-bold">
              <input type="checkbox" className="h-6 w-6 accent-[#b3122e]" checked={gift} onChange={(e) => setGift(e.target.checked)} />
              🎁 {t("send.gift")}
            </label>
            {gift && (
              <div className="mt-3 space-y-3 rounded-2xl bg-white/50 p-3">
                <input type="email" inputMode="email" className="field" placeholder={t("send.giftTo")} value={giftTo} onChange={(e) => setGiftTo(e.target.value)} />
                <input className="field" placeholder={t("send.giftFromPh")} aria-label={t("send.giftFrom")} value={giftFrom} maxLength={80} onChange={(e) => setGiftFrom(e.target.value)} />
                <textarea className="field min-h-24 py-3" placeholder={t("send.notePh")} aria-label={t("send.note")} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
              </div>
            )}

            <div className="mt-6 flex items-baseline justify-between border-t border-ink/10 pt-4">
              <span className="font-bold">{t("send.total")}</span>
              <span className="font-display text-3xl">{money(total, prices.currency)}</span>
            </div>
            <button className="btn-wax mt-4 w-full" onClick={pay} disabled={busy === "pay"}>
              {busy === "pay" ? <span className="spinner" /> : "🔒"} {t("send.pay", { total: money(total, prices.currency) })}
            </button>
            <p className="mt-2 text-center text-sm text-ink-soft">{t("send.secure")}</p>
            <p className="mt-1 text-center text-sm font-bold text-pine">{t("send.promise")}</p>
          </section>
        )}

        {err && (
          <p role="alert" className="mt-4 rounded-xl bg-wax/10 p-3 text-center font-bold text-wax-dark">
            {err}
          </p>
        )}
      </div>

      {step > 0 && step < 3 && (
        <button className="mx-auto mt-4 block text-parchment/70 underline" onClick={() => go(prevStep)}>
          ← {steps[prevStep]}
        </button>
      )}
    </div>
  );
}

const ERR = { shape: 1, profanity: 1, not_a_name: 1, limited: 1, busy: 1, error: 1, bad_request: 1, payment_unavailable: 1, price_changed: 1 };
