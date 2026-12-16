"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { KidPublic } from "@/server/public";

/**
 * Per-kid progress. Real stages come from the worker (kids.stage):
 *   0 queued · 1 voice ready · 2 name clip recorded · 3 editing · 4 ready
 * Between stage changes the bar keeps easing forward and a fun line rotates, so it never looks frozen.
 */
const STEP_KEYS = ["s0", "s1", "s2", "s3", "s4"] as const;
// Bar slice per stage [start%, end%] and its typical duration (s) to ease across
const SLICES: Record<number, [number, number, number]> = { 0: [4, 12, 15], 1: [12, 70, 90], 2: [70, 74, 3], 3: [74, 96, 25] };

function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const h = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(h);
  }, [ms]);
  return now;
}

export function OrderStatus({ orderId, initialStatus, initialKids }: { orderId: string; initialStatus: string; initialKids: KidPublic[] }) {
  const t = useTranslations("order");
  const [status, setStatus] = useState(initialStatus);
  const [kids, setKids] = useState(initialKids);
  const allReady = status === "paid" && kids.every((k) => k.status === "ready");

  useEffect(() => {
    try {
      sessionStorage.removeItem("sc_flow_v1");
    } catch {}
    if (allReady) return;
    let stop = false;
    let delay = 3000;
    const tick = async () => {
      if (stop) return;
      try {
        const r = await fetch(`/api/order/${orderId}`, { cache: "no-store" });
        const j = await r.json();
        if (j.ok) {
          setStatus(j.status);
          setKids(j.kids);
          if (j.status === "paid" && j.kids.every((k: KidPublic) => k.status === "ready")) return;
        }
      } catch {}
      delay = Math.min(delay * 1.1, 10000);
      setTimeout(tick, delay);
    };
    const h = setTimeout(tick, delay);
    return () => {
      stop = true;
      clearTimeout(h);
    };
  }, [orderId, allReady]);

  return (
    <div className="parchment p-6 sm:p-8">
      <p className="text-center text-sm font-bold text-pine">{status === "paid" ? `✓ ${t("paid")}` : t("pending")}</p>
      <h1 className="font-display mt-2 text-center text-4xl">{allReady ? `🎄 ${t("ready")}` : t("title")}</h1>
      <ul className="mt-6 space-y-5">
        {kids.map((k) => (
          <li key={k.id}>
            {k.status === "ready" ? <ReadyKid kid={k} /> : <KidProgress kid={k} paid={status === "paid"} />}
          </li>
        ))}
      </ul>
      <p className="mt-6 text-center text-sm text-ink-soft">🔖 {t("bookmark")}</p>
    </div>
  );
}

function ReadyKid({ kid }: { kid: KidPublic }) {
  const t = useTranslations();
  return (
    <div className="rise rounded-2xl bg-white/60 p-4 text-center">
      <p className="font-display text-2xl">🎉 {t("progress.done", { name: kid.name })}</p>
      <a href={`/v/${kid.id}`} className="btn-wax mt-3 w-full">▶ {t("order.watch", { name: kid.name })}</a>
    </div>
  );
}

function KidProgress({ kid, paid }: { kid: KidPublic; paid: boolean }) {
  const t = useTranslations("progress");
  const now = useNow(250);
  // Local clock for the current stage, so the bar eases even between polls
  const [stageSince, setStageSince] = useState<{ stage: number; at: number }>(() => ({ stage: kid.stage, at: Date.now() }));
  if (stageSince.stage !== kid.stage) setStageSince({ stage: kid.stage, at: now });

  const fun = t.raw("fun") as string[];
  const funLine = fun[Math.floor(now / 4000) % fun.length];
  const inStage = (now - stageSince.at) / 1000;

  // Stage 3 is one ffmpeg job: show "Nice List" first, then "wrapping" after ~10 s
  const doneUpTo = !paid ? -1 : kid.stage === 3 ? (inStage > 10 ? 3 : 2) : kid.stage;
  const active = doneUpTo + 1;

  const [a, b, dur] = SLICES[Math.min(kid.stage, 3)] ?? [0, 0, 1];
  const pct = paid ? a + (b - a) * 0.9 * (1 - Math.exp(-inStage / (dur / 2))) : 2;

  return (
    <div className="rounded-2xl bg-white/60 p-4">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/santas/${kid.santa}.jpg`} alt="" className="h-12 w-12 rounded-full border-2 border-gold object-cover" />
        <p className="font-display flex-1 text-2xl">{kid.name}</p>
        <span className="text-sm font-bold text-ink-soft tabular-nums">{Math.round(pct)}%</span>
      </div>

      <div className="mt-3 h-3 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className="progress-fill h-full rounded-full" style={{ width: `${pct}%` }} />
      </div>

      <ol className="mt-4 space-y-2">
        {STEP_KEYS.map((key, i) => {
          const done = i <= doneUpTo || (i === 0 && paid);
          const isActive = i === active;
          return (
            <li key={key} className={`flex items-start gap-3 transition-opacity ${!done && !isActive ? "opacity-40" : ""}`}>
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center">
                {done ? (
                  <span className="check-pop flex h-6 w-6 items-center justify-center rounded-full bg-gold text-sm font-bold text-white">✓</span>
                ) : isActive ? (
                  <span className="bulb on !top-0 !h-4 !w-3" style={{ color: "#d9a441" }} />
                ) : (
                  <span className="h-2.5 w-2.5 rounded-full bg-ink/25" />
                )}
              </span>
              <div className="min-w-0">
                <p className={`${isActive ? "font-bold text-ink" : "text-ink-soft"}`}>{t(key, { name: kid.name })}</p>
                {isActive && (
                  <p key={funLine} className="fade-line text-sm italic text-ink-soft">
                    {funLine}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-center text-xs text-ink-soft">{t("hint")}</p>
    </div>
  );
}
