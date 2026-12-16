/** Render a sample video with the production pipeline: tsx --env-file=.env scripts/sample.ts <santa> <lang> <name> <m|f> <achievement> [spoken] */
import { getNameAudio } from "@/server/video/name-audio";
import { ensureNameClip } from "@/server/video/name-clip";
import { assemble } from "@/server/video/assemble";
import { abs } from "@/server/storage";
import { pool } from "@/server/db";
import type { Gender, Lang, Santa } from "@/domain/catalog";

const [santa, lang, name, gender, achievement, spoken] = process.argv.slice(2) as [Santa, Lang, string, Gender, string, string?];
async function main() {
  const t0 = Date.now();
  const audio = await getNameAudio(lang, spoken || name);
  console.log("audio", audio.cached ? "(cached)" : "(new)", audio.durationS.toFixed(1), "s", ((Date.now() - t0) / 1000).toFixed(1), "s");
  const clip = await ensureNameClip(santa, lang, audio);
  console.log("name clip", clip.reused ? "(library hit)" : "(rendered)", ((Date.now() - t0) / 1000).toFixed(1), "s");
  const outKey = `samples/${santa}-${lang}-${name.toLowerCase()}.mp4`;
  const r = await assemble({ santa, lang, gender, achievement, name, nameClip: clip, nameAudioWav: audio.wav, outKey, workId: `sample-${Date.now()}` });
  console.log("done", abs(outKey), r, ((Date.now() - t0) / 1000).toFixed(1), "s total");
  await pool.end();
}
void main();
