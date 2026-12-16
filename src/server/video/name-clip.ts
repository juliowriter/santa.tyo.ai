import { and, eq, sql } from "drizzle-orm";
import { db } from "../db";
import { nameClips } from "../db/schema";
import { abs, ensureDir, exists, putFile, STORAGE_ROOT } from "../storage";
import { download, fileToDataUri, firstUrl, PRICING, runModel } from "../replicate";
import { normalize, probeDuration, silences } from "./ffmpeg";
import type { Lang, Santa } from "@/domain/catalog";
import { pronSlug } from "@/domain/names";
import type { NameAudio } from "./name-audio";
import path from "node:path";

export class BusyError extends Error {}

const TALK_PROMPT =
  "Santa Claus speaks warmly and kindly to the camera like talking to a child, gentle natural head movement, soft smile, eyes open and twinkling, hands still. Cozy fireplace light flickers.";
const NEG = "subtitles, text, closed eyes, blurry face, extra fingers, extra hands, distorted mouth";

/** Primary = cheapest acceptable (bake-off winner); fallback = second choice. */
const MODELS: { id: string; input: (img: string, wav: string, seed: number) => Record<string, unknown>; cost: (secs: number) => number }[] = [
  {
    id: "prunaai/p-video-avatar",
    input: (image, audio, seed) => ({ image, audio, resolution: "720p", video_prompt: TALK_PROMPT, negative_prompt: NEG, seed }),
    cost: (s) => s * PRICING["prunaai/p-video-avatar"].perSecond,
  },
  {
    id: "kwaivgi/kling-avatar-v2",
    input: (image, audio) => ({ image, audio, mode: "std", prompt: TALK_PROMPT }),
    cost: (s) => s * 0.06, // estimate; no public price on the model page
  },
];

export type NameClip = { id: number; clipA: string; clipB: string; reused: boolean };

/**
 * Get (or render once) the lip-synced name take for this Santa + language + pronunciation,
 * split into clip A ("Sofia! Yes, you, Sofia!") and clip B ("Merry Christmas, Sofia!").
 */
export async function ensureNameClip(santa: Santa, lang: Lang, audio: NameAudio): Promise<NameClip> {
  const where = and(eq(nameClips.santa, santa), eq(nameClips.lang, lang), eq(nameClips.pronKey, audio.pronKey));
  const [existing] = await db.select().from(nameClips).where(where).limit(1);
  if (existing?.status === "ready" && existing.clipA && existing.clipB && (await exists(existing.clipA)) && (await exists(existing.clipB))) {
    await db.update(nameClips).set({ uses: sql`${nameClips.uses} + 1` }).where(eq(nameClips.id, existing.id));
    return { id: existing.id, clipA: existing.clipA, clipB: existing.clipB, reused: true };
  }
  // Claim the render (unique key). Someone else rendering it right now → retry later instead of paying twice.
  if (existing?.status === "rendering" && Date.now() - existing.createdAt.getTime() < 10 * 60_000) throw new BusyError("name clip rendering elsewhere");
  let id = existing?.id;
  if (!existing) {
    const [r] = await db.insert(nameClips).ignore().values({ santa, lang, pronKey: audio.pronKey, status: "rendering" });
    id = (r as unknown as { insertId: number }).insertId;
    if (!id) throw new BusyError("name clip claimed elsewhere");
  } else {
    await db.update(nameClips).set({ status: "rendering", error: null, createdAt: new Date() }).where(eq(nameClips.id, existing.id));
  }

  const slug = pronSlug(audio.pronKey);
  const dir = `names/clips/${santa}/${lang}`;
  const raw = `${dir}/${slug}.raw.mp4`;
  const clipA = `${dir}/${slug}.A.mp4`;
  const clipB = `${dir}/${slug}.B.mp4`;
  const img = await fileToDataUri(path.join(STORAGE_ROOT, "base/images", `${santa}_close.jpg`), "image/jpeg");
  const wav = await fileToDataUri(abs(audio.wav), "audio/wav");

  const errors: string[] = [];
  for (const [i, m] of MODELS.entries()) {
    try {
      const { output, costUsd } = await runModel(m.id, m.input(img, wav, 42), {
        purpose: "name_clip",
        estimateUsd: (p) => m.cost(p.metrics?.billing?.video_output_duration_seconds ?? p.metrics?.video_output_duration_seconds ?? audio.durationS),
        timeoutMs: i === 0 ? 4 * 60_000 : 8 * 60_000,
      });
      await putFile(raw, await download(firstUrl(output)));
      // QA: nothing cut off
      const vd = await probeDuration(abs(raw), "v");
      if (vd + 0.05 < audio.durationS) throw new Error(`clip too short: ${vd}s < audio ${audio.durationS}s`);
      const { aEnd, bStart } = await splitPoints(abs(audio.wav));
      await ensureDir(clipA);
      await normalize(abs(raw), abs(clipA), { to: aEnd });
      await normalize(abs(raw), abs(clipB), { ss: bStart });
      await db.update(nameClips).set({ status: "ready", clipA, clipB, model: m.id, costUsd: costUsd.toFixed(4), uses: 1 }).where(eq(nameClips.id, id!));
      return { id: id!, clipA, clipB, reused: false };
    } catch (e) {
      errors.push(`${m.id}: ${e instanceof Error ? e.message : String(e)}`);
      if (e instanceof Error && e.constructor.name === "SpendCapError") break;
    }
  }
  await db.update(nameClips).set({ status: "failed", error: errors.join(" | ").slice(0, 2000) }).where(eq(nameClips.id, id!));
  throw new Error(`name clip failed: ${errors.join(" | ")}`);
}

/** Cut A/B at the long pause between "…Yes, you, NAME!" and "Merry Christmas, NAME!". */
export async function splitPoints(wavFile: string): Promise<{ aEnd: number; bStart: number }> {
  const total = await probeDuration(wavFile);
  const s = (await silences(wavFile, 0.6)).filter((x) => x.start > 0.3 && x.end < total - 0.3); // inner pauses only
  if (!s.length) throw new Error("no pause found in name audio");
  const longest = s.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a));
  return { aEnd: longest.start + 0.35, bStart: Math.max(0, longest.end - 0.35) };
}
