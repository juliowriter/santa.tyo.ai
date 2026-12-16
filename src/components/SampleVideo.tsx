"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { Sample } from "@/server/samples";

/** "See a full sample video made for Sofia": poster card → inline player on tap (works in in-app browsers). */
export function SampleVideo({ sample }: { sample: Sample }) {
  const t = useTranslations("sample");
  const [open, setOpen] = useState(false);

  return (
    <section className="rise mb-8" style={{ animationDelay: "280ms" }}>
      <div className="overflow-hidden rounded-2xl border-2 border-gold/60 bg-black shadow-2xl" style={{ aspectRatio: "16 / 9" }}>
        {open ? (
          sample.player ? (
            <iframe
              src={sample.player}
              className="h-full w-full"
              allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              title={`${t("title")} ${t("made", { name: sample.name })}`}
            />
          ) : (
            <video src={sample.local} poster={sample.poster} controls autoPlay playsInline className="h-full w-full" />
          )
        ) : (
          <button onClick={() => setOpen(true)} className="group relative block h-full w-full" aria-label={t("watch")}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={sample.poster} alt="" className="h-full w-full object-cover opacity-80 transition duration-500 group-hover:scale-105 group-hover:opacity-95" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
            <span className="absolute left-1/2 top-[42%] flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-wax text-3xl text-white shadow-[0_0_0_8px_rgba(255,255,255,0.18)] transition group-hover:scale-110">
              ▶
            </span>
            <span className="absolute inset-x-0 bottom-0 p-4 text-left">
              <span className="block font-bold text-white">{t("title")}</span>
              <span className="font-display gold-foil text-2xl">{t("made", { name: sample.name })}</span>
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
