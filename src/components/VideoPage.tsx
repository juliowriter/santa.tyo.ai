"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { KidPublic } from "@/server/public";

/**
 * Player: Bunny's player (adaptive HLS, AirPlay + Chromecast built in) when its encode is done;
 * otherwise our local MP4 in a plain <video> (works everywhere, AirPlay on Safari).
 */
export function VideoPage({ kid: initial, shareUrl, shareText }: { kid: KidPublic; shareUrl: string; shareText: string }) {
  const t = useTranslations("video");
  const [kid, setKid] = useState(initial);
  const [copied, setCopied] = useState(false);
  const [report, setReport] = useState("");
  const [reported, setReported] = useState(false);
  const [bunnyFailed, setBunnyFailed] = useState(false);
  // Once the local MP4 has started, never swap it for Bunny's player mid-play (that cut the video off).
  const [localStarted, setLocalStarted] = useState(false);

  // refresh links once (e.g. Bunny finished encoding after the page loaded)
  useEffect(() => {
    if (kid.player || localStarted) return;
    const h = setTimeout(async () => {
      try {
        const r = await fetch(`/api/kid/${kid.id}`, { cache: "no-store" });
        const j = await r.json();
        if (j.ok) setKid(j.kid);
      } catch {}
    }, 20000);
    return () => clearTimeout(h);
  }, [kid, localStarted]);

  const useBunny = kid.player && !bunnyFailed;
  // No emoji in the text: wa.me's redirect mangles 4-byte characters into "?". api.whatsapp.com keeps the text intact.
  const wa = `https://api.whatsapp.com/send?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`;

  return (
    <div className="mt-5">
      <div className="overflow-hidden rounded-2xl border-2 border-gold/50 bg-black shadow-2xl" style={{ aspectRatio: "16 / 9" }}>
        {useBunny ? (
          <iframe
            src={kid.player!}
            className="h-full w-full"
            loading="eager"
            allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            onError={() => setBunnyFailed(true)}
            title={kid.name}
          />
        ) : kid.local ? (
          <video src={kid.local} controls playsInline preload="metadata" onPlay={() => setLocalStarted(true)} className="h-full w-full" x-webkit-airplay="allow" />
        ) : (
          <div className="flex h-full items-center justify-center"><span className="spinner" /></div>
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <a href={wa} target="_blank" rel="noopener" className="btn-wax w-full" style={{ background: "radial-gradient(circle at 30% 25%, #3ed37a, #1fa855 50%, #137a3c)" }}>
          💬 {t("share")}
        </a>
        {kid.mp4 && (
          <a href={kid.local ? `${kid.local}&dl=1` : kid.mp4} download className="btn-wax w-full">⬇ {t("download")}</a>
        )}
      </div>
      <button
        className="mx-auto mt-3 block text-sm text-parchment/70 underline"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(shareUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {}
        }}
      >
        {copied ? t("copied") : t("copy")}
      </button>

      <div className="parchment mt-6 p-5">
        <p className="font-display text-xl">📺 {t("tv")}</p>
        <ul className="mt-2 space-y-1 text-ink-soft">
          <li>• {t("tv1")}</li>
          <li>• {t("tv2")}</li>
          <li>• {t("tv3")}</li>
        </ul>
      </div>

      <div className="mt-6 text-center">
        <p className="font-display text-2xl text-gold-soft">📱 {t("reaction")}</p>
        <Link href="/" className="btn-ghost mt-4 border-gold-soft/40 bg-transparent text-parchment">🎅 {t("another")}</Link>
        <p className="mt-4 text-sm text-parchment/60">{t("keep")}</p>
      </div>

      <details className="mt-8 text-center text-sm text-parchment/60">
        <summary className="cursor-pointer underline">{t("report")}</summary>
        {reported ? (
          <p className="mt-3">{t("reportThanks")}</p>
        ) : (
          <form
            className="mx-auto mt-3 max-w-md space-y-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!report.trim()) return;
              await fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kidId: kid.id, message: report }) }).catch(() => {});
              setReported(true);
            }}
          >
            <textarea className="field min-h-24 py-3" placeholder={t("reportPh")} value={report} maxLength={1000} onChange={(e) => setReport(e.target.value)} />
            <button className="btn-ghost w-full bg-parchment">{t("reportSend")}</button>
          </form>
        )}
      </details>
    </div>
  );
}
