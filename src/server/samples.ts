import samples from "../../content/samples.json";
import type { Lang } from "@/domain/catalog";
import { sign } from "./ids";
import { playerUrl } from "./video/bunny";

type Entry = { name: string; file: string; guid?: string };

/** Home-page sample for a language: Bunny player (autoplay on tap) + signed local MP4 fallback. */
export function sampleFor(lang: Lang) {
  const lib = process.env.BUNNY_LIBRARY_ID || "";
  const s = ((samples as Record<string, Record<string, Entry>>)[lib] ?? {})[lang];
  const file = s?.file ?? `samples/white-${lang}-${lang === "es" ? "mateo" : "sofia"}.mp4`;
  return {
    name: s?.name ?? (lang === "es" ? "Mateo" : "Sofia"),
    player: s?.guid ? playerUrl(s.guid)?.replace("autoplay=false", "autoplay=true") ?? null : null,
    local: `/media/${file}?t=${sign(file, 60 * 60 * 24 * 30)}`,
    poster: `/samples/${lang}.jpg`,
  };
}
export type Sample = ReturnType<typeof sampleFor>;
