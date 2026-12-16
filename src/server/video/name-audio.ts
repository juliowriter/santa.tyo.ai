import { eq, and } from "drizzle-orm";
import { db } from "../db";
import { nameAudio } from "../db/schema";
import { abs, ensureDir, exists, putFile } from "../storage";
import { download, firstUrl, PRICING, runModel } from "../replicate";
import { ffmpeg, probeDuration } from "./ffmpeg";
import { nameLine, VOICE, type Lang } from "@/domain/catalog";
import { pronKey, pronSlug } from "@/domain/names";

export type NameAudio = { lang: Lang; pronKey: string; wav: string; mp3: string; durationS: number };

/**
 * Santa saying the name lines (TTS). Cached per language + pronunciation: the same audio is the
 * free preview AND the input for the lip-sync, so what the parent approves is exactly what's rendered.
 * Same voice for all Santas, so it's shared across Santas.
 */
export async function getNameAudio(lang: Lang, spoken: string): Promise<NameAudio & { cached: boolean }> {
  const key = pronKey(spoken);
  const [row] = await db.select().from(nameAudio).where(and(eq(nameAudio.lang, lang), eq(nameAudio.pronKey, key))).limit(1);
  if (row && (await exists(row.audioKey)) && (await exists(row.previewKey))) {
    return { lang, pronKey: key, wav: row.audioKey, mp3: row.previewKey, durationS: Number(row.durationS), cached: true };
  }
  const slug = pronSlug(key);
  const wav = `names/audio/${lang}/${slug}.wav`;
  const mp3 = `names/audio/${lang}/${slug}.mp3`;
  const text = nameLine(lang, spoken);
  const { output } = await runModel(
    VOICE.model,
    {
      text,
      voice_id: VOICE.voice_id,
      emotion: VOICE.emotion,
      language_boost: VOICE.language_boost[lang],
      sample_rate: 44100,
      audio_format: "wav",
    },
    { purpose: "name_tts", estimateUsd: () => text.length * PRICING["minimax/speech-2.6-hd"].perChar, timeoutMs: 60_000 },
  );
  await putFile(wav, await download(firstUrl(output)));
  await ensureDir(mp3);
  await ffmpeg(["-i", abs(wav), "-ac", "1", "-c:a", "libmp3lame", "-b:a", "96k", abs(mp3)]);
  const durationS = await probeDuration(abs(wav));
  // TTS occasionally keeps babbling past the text: never let that reach a preview or a paid video.
  const plain = text.replace(/<#[\d.]+#>/g, "");
  const pauses = [...text.matchAll(/<#([\d.]+)#>/g)].reduce((a, m) => a + Number(m[1]), 0);
  if (durationS < 1 || durationS > plain.length * 0.14 + pauses + 2.5) throw new Error(`name audio has odd duration ${durationS}s`);
  await db
    .insert(nameAudio)
    .values({ lang, pronKey: key, audioKey: wav, previewKey: mp3, durationS: durationS.toFixed(2) })
    .onDuplicateKeyUpdate({ set: { audioKey: wav, previewKey: mp3, durationS: durationS.toFixed(2) } });
  return { lang, pronKey: key, wav, mp3, durationS, cached: false };
}
