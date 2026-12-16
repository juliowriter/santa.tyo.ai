/**
 * Upload the home-page sample videos to this environment's Bunny library (once per library).
 *   tsx --env-file=.env scripts/upload-samples.ts
 * Writes content/samples.json: { "<libraryId>": { en: { name, file, guid }, ... } }
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createVideo, uploadVideo } from "@/server/video/bunny";
import { abs } from "@/server/storage";

const SAMPLES = {
  en: { name: "Sofia", file: "samples/white-en-sofia.mp4" },
  pt: { name: "Sofia", file: "samples/white-pt-sofia.mp4" },
  es: { name: "Mateo", file: "samples/white-es-mateo.mp4" },
} as const;

async function main() {
  const lib = process.env.BUNNY_LIBRARY_ID!;
  const out = "content/samples.json";
  const all = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : {};
  all[lib] ??= {};
  for (const [lang, s] of Object.entries(SAMPLES)) {
    if (all[lib][lang]?.file === s.file && all[lib][lang]?.guid) continue;
    const guid = await createVideo(`sample ${lang} ${s.name}`);
    await uploadVideo(guid, abs(s.file));
    all[lib][lang] = { ...s, guid };
    console.log(lang, guid);
    writeFileSync(out, JSON.stringify(all, null, 2) + "\n");
  }
}
void main();
