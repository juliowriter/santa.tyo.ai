import { eq, sql } from "drizzle-orm";
import { db } from "./db";
import { kids } from "./db/schema";
import { getKid, getOrder } from "./orders";
import { getNameAudio } from "./video/name-audio";
import { BusyError, ensureNameClip } from "./video/name-clip";
import { assemble } from "./video/assemble";
import { SpendCapError } from "./replicate";
import { raiseAlert } from "./alerts";
import { enqueue, RetryLater } from "@/worker/queue";
import { isGender, isLang, isSanta } from "@/domain/catalog";

export const videoKey = (orderId: string, kidId: string, v = 1) => `videos/${orderId}/${kidId}${v > 1 ? `.v${v}` : ""}.mp4`;

/**
 * Render one kid's video. Fallback chain (a paid order ALWAYS gets a video):
 *   1. name clip from the library (free) or rendered now (primary model → second model)
 *   2. if lip-sync is unavailable: "voice-over" version right away, and a later upgrade job retries lip-sync
 */
/** Progress the buyer sees on the order page (never goes backwards within a render). */
async function setStage(kidId: string, stage: number) {
  await db.update(kids).set({ stage }).where(eq(kids.id, kidId));
}

export async function renderKid(kidId: string, attempt: number) {
  const kid = await getKid(kidId);
  if (!kid) return;
  if (kid.status === "ready") return;
  const order = await getOrder(kid.orderId);
  if (!order || order.status !== "paid") return;
  if (!isSanta(kid.santa) || !isLang(kid.lang) || !isGender(kid.gender)) throw new Error(`bad kid row ${kid.id}`);

  await db
    .update(kids)
    .set({ status: "rendering", attempts: sql`${kids.attempts} + 1`, stage: 0, startedAt: kid.startedAt ?? new Date() })
    .where(eq(kids.id, kid.id));

  const audio = await getNameAudio(kid.lang, kid.spoken); // cached from the free preview in nearly every case
  await setStage(kid.id, 1);
  let clip: { id: number; clipA: string; clipB: string } | undefined;
  let lipsyncError: string | null = null;
  try {
    clip = await ensureNameClip(kid.santa, kid.lang, audio);
  } catch (e) {
    if (e instanceof BusyError) throw new RetryLater(45, "name clip rendering in another job");
    lipsyncError = e instanceof Error ? e.message : String(e);
    // First failure and not a spend-cap stop: one more real try before falling back.
    if (attempt < 2 && !(e instanceof SpendCapError)) throw e;
  }

  await setStage(kid.id, 2);
  const outKey = videoKey(order.id, kid.id);
  await setStage(kid.id, 3);
  const res = await assemble({
    santa: kid.santa, lang: kid.lang, gender: kid.gender, achievement: kid.achievement, name: kid.name,
    nameClip: clip, nameAudioWav: audio.wav, outKey, workId: `${kid.id}-${Date.now()}`,
  });
  await db
    .update(kids)
    .set({ status: "ready", stage: 4, videoKey: outKey, durationS: res.durationS.toFixed(2), variant: res.variant, nameClipId: clip?.id ?? null, readyAt: new Date(), error: lipsyncError, bunnyStatus: "none", bunnyGuid: null })
    .where(eq(kids.id, kid.id));

  await enqueue("bunny.upload", { kidId: kid.id }, new Date(), `bunny:${kid.id}:${outKey}`);
  await enqueue("order.notify", { orderId: order.id }, new Date(), `notify:${order.id}:${kid.id}`);
  if (res.variant === "voiceover") {
    await raiseAlert("voiceover_fallback", `Kid ${kid.id} (${kid.name}, ${kid.santa}/${kid.lang}) delivered WITHOUT lip-sync: ${lipsyncError}. Auto-upgrade scheduled.`, `vo:${kid.id}`);
    await enqueue("render.upgrade", { kidId: kid.id }, new Date(Date.now() + 20 * 60_000), `upgrade:${kid.id}`, 6);
  }
}

/** Retry lip-sync for a voice-over delivery; on success swap the video (same link). */
export async function upgradeKid(kidId: string) {
  const kid = await getKid(kidId);
  if (!kid || kid.variant !== "voiceover" || !isSanta(kid.santa) || !isLang(kid.lang) || !isGender(kid.gender)) return;
  const audio = await getNameAudio(kid.lang, kid.spoken);
  let clip;
  try {
    clip = await ensureNameClip(kid.santa, kid.lang, audio);
  } catch (e) {
    if (e instanceof BusyError) throw new RetryLater(60);
    throw e; // job retries with backoff (max 6)
  }
  const outKey = videoKey(kid.orderId, kid.id, 2);
  const res = await assemble({
    santa: kid.santa, lang: kid.lang, gender: kid.gender, achievement: kid.achievement, name: kid.name,
    nameClip: clip, nameAudioWav: audio.wav, outKey, workId: `${kid.id}-up-${Date.now()}`,
  });
  const oldGuid = kid.bunnyGuid;
  await db.update(kids).set({ videoKey: outKey, durationS: res.durationS.toFixed(2), variant: "full", nameClipId: clip.id, error: null, bunnyStatus: "none", bunnyGuid: null }).where(eq(kids.id, kid.id));
  await enqueue("bunny.upload", { kidId: kid.id, replaceGuid: oldGuid }, new Date(), `bunny:${kid.id}:${outKey}`);
}
