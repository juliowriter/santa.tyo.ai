import { endCardHost } from "../site";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { abs, baseClip, baseTts, exists, STORAGE_ROOT } from "../storage";
import { AENC, ffmpeg, hasStreams, normalize, probeDuration, VENC } from "./ffmpeg";
import { achievementClipKey, type Gender, type Lang, type Santa } from "@/domain/catalog";
import { splitPoints } from "./name-clip";

const FONTS = () => path.join(STORAGE_ROOT, "base/fonts");
const GOLD = "0xB8862B";

const END_TEXT: Record<Lang, string> = {
  en: "Send Santa to a kid you love",
  pt: "Mande o Papai Noel para uma criança que você ama",
  es: "Envía a Santa a un niño que quieras",
};

export type AssembleInput = {
  santa: Santa;
  lang: Lang;
  gender: Gender;
  achievement: string;
  name: string; // written in the book
  nameClip?: { clipA: string; clipB: string }; // lip-synced; absent => voice-over fallback
  nameAudioWav: string; // storage key (fallback + QA)
  outKey: string;
  workId: string;
};

/**
 * Build the final MP4 from normalized pieces with a stream-copy concat, then mix the music bed
 * (audio-only re-encode). Only the book shot (gold name) is encoded per order.
 */
export async function assemble(i: AssembleInput): Promise<{ durationS: number; variant: "full" | "voiceover" }> {
  const work = path.join(STORAGE_ROOT, "tmp", i.workId);
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  try {
    const base = (k: string) => abs(baseClip(i.santa, i.lang, k));
    const ach = achievementClipKey(i.achievement, i.lang, i.gender);
    for (const k of ["s1_intro", "s3_book", "s67_proud_sleigh", "s9_hoho", ach]) {
      if (!(await exists(baseClip(i.santa, i.lang, k)))) throw new Error(`missing base clip ${i.santa}/${i.lang}/${k}`);
    }

    const intro = path.join(work, "01.mp4");
    await normalize(base("s1_intro"), intro, { fadeIn: 0.6 }); // fade from black (re-encode of a 7 s clip)

    let a: string, b: string;
    let variant: "full" | "voiceover" = "full";
    if (i.nameClip) {
      a = abs(i.nameClip.clipA);
      b = abs(i.nameClip.clipB);
    } else {
      variant = "voiceover";
      ({ a, b } = await voiceoverNameShots(i, work));
    }

    const book = path.join(work, "04.mp4");
    await bookShot(i.name, abs(baseTts(i.lang, "s4_book_vo")), book, work);
    const end = await endCard(i.lang);

    const segs = [intro, a, base("s3_book"), book, base(ach), base("s67_proud_sleigh"), b, base("s9_hoho"), end];
    const list = path.join(work, "list.txt");
    await writeFile(list, segs.map((s) => `file '${s.replace(/'/g, "'\\''")}'`).join("\n"));
    const joined = path.join(work, "joined.mp4");
    await ffmpeg(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", joined]);
    const total = await probeDuration(joined);

    const music = await musicLong();
    const out = abs(i.outKey);
    await mkdir(path.dirname(out), { recursive: true });
    const tmpOut = `${out}.part.mp4`;
    await ffmpeg([
      "-i", joined, "-i", music, "-filter_complex",
      `[1:a]volume=0.16,afade=t=in:st=0:d=1.5,afade=t=out:st=${(total - 3).toFixed(2)}:d=3,atrim=0:${total.toFixed(2)}[m];` +
        `[0:a][m]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]`,
      "-map", "0:v", "-map", "[a]", "-c:v", "copy", ...AENC, "-movflags", "+faststart", tmpOut,
    ]);
    await qa(tmpOut, total);
    await import("node:fs/promises").then((fs) => fs.rename(tmpOut, out));
    return { durationS: total, variant };
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => {});
  }
}

/** Gold name written in the Nice List + check mark, gentle push-in, Santa's "there you are" VO. */
async function bookShot(name: string, vo: string, out: string, work: string, length = 4.6) {
  const txt = path.join(work, "name.txt");
  await writeFile(txt, name);
  const fs = name.length <= 8 ? 150 : Math.max(80, Math.floor((150 * 8) / name.length));
  const f = FONTS();
  const draw =
    `drawtext=fontfile=${f}/GreatVibes-Regular.ttf:textfile=${txt}:fontsize=${fs}:fontcolor=${GOLD}:` +
    `x=1335-text_w/2:y=470-text_h/2:shadowcolor=0x5a3a10@0.5:shadowx=2:shadowy=2:alpha='if(lt(t,0.9),0,min(1,(t-0.9)/1.1))',` +
    `drawtext=fontfile=${f}/DejaVuSans-Bold.ttf:text='\u2713':fontsize=120:fontcolor=${GOLD}:x=1335-text_w/2:y=650-text_h/2:` +
    `alpha='if(lt(t,2.6),0,min(1,(t-2.6)/0.35))'`;
  const vf = `scale=1920:1080,${draw},zoompan=z='1+0.00035*on':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1920x1080:fps=30,scale=1280:720:flags=lanczos,setsar=1`;
  await ffmpeg([
    "-loop", "1", "-framerate", "30", "-t", String(length), "-i", path.join(STORAGE_ROOT, "base/images/book.png"),
    "-i", vo, "-filter_complex", `[0:v]${vf}[v];[1:a]adelay=350|350,apad[a]`,
    "-map", "[v]", "-map", "[a]", "-t", String(length), ...VENC, ...AENC, out,
  ]);
}

/**
 * Fallback when lip-sync is unavailable (Replicate down, cap hit, both models failed):
 * the name audio plays over a warm title shot, so a video can ALWAYS be delivered.
 */
async function voiceoverNameShots(i: AssembleInput, work: string) {
  const wav = abs(i.nameAudioWav);
  const { aEnd, bStart } = await splitPoints(wav);
  const total = await probeDuration(wav);
  const bg = path.join(STORAGE_ROOT, "base/images", `${i.santa}_close.jpg`);
  const mk = async (out: string, ss: number, to: number, text: string) => {
    const len = Math.floor((to - ss + 0.4) * 30) / 30;
    const txt = path.join(work, `${path.basename(out)}.txt`);
    await writeFile(txt, text);
    await ffmpeg([
      "-loop", "1", "-framerate", "30", "-t", String(len), "-i", bg, "-ss", String(ss), "-to", String(to), "-i", wav,
      "-filter_complex",
      `[0:v]scale=1280:720,boxblur=12:2,eq=brightness=-0.12,drawtext=fontfile=${FONTS()}/GreatVibes-Regular.ttf:textfile=${txt}:fontsize=110:fontcolor=0xF3D58A:x=(w-text_w)/2:y=(h-text_h)/2:alpha='min(1,t/0.4)',fps=30,setsar=1[v];[1:a]apad[a]`,
      "-map", "[v]", "-map", "[a]", "-t", String(len), ...VENC, ...AENC, out,
    ]);
  };
  const a = path.join(work, "02.mp4");
  const b = path.join(work, "08.mp4");
  const merry: Record<Lang, string> = { en: "Merry Christmas", pt: "Feliz Natal", es: "¡Feliz Navidad" };
  await mk(a, 0, aEnd, `${i.name}!`);
  await mk(b, bStart, total, `${merry[i.lang]}, ${i.name}!`);
  return { a, b };
}

/** End card per language, rendered once and cached. */
async function endCard(lang: Lang): Promise<string> {
  const host = endCardHost(lang);
  const key = `base/endcard/${lang}-${host}.n.mp4`;
  if (await exists(key)) return abs(key);
  const out = abs(key);
  await mkdir(path.dirname(out), { recursive: true });
  const f = FONTS();
  const dir = path.join(STORAGE_ROOT, "tmp");
  await mkdir(dir, { recursive: true });
  const t1 = path.join(dir, `end-${lang}.txt`);
  await writeFile(t1, END_TEXT[lang]);
  const len = 3.5;
  await ffmpeg([
    "-f", "lavfi", "-i", `color=c=0x101a2e:s=1280x720:r=30:d=${len}`, "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
    "-vf",
    `drawtext=fontfile=${f}/PlayfairDisplay.ttf:textfile=${t1}:fontsize=52:fontcolor=0xF3D58A:x=(w-text_w)/2:y=300,` +
      `drawtext=fontfile=${f}/PlayfairDisplay.ttf:text='${host}':fontsize=40:fontcolor=white@0.85:x=(w-text_w)/2:y=390,` +
      `fade=t=in:st=0:d=0.6,fade=t=out:st=${len - 0.6}:d=0.6,setsar=1`,
    "-t", String(len), ...VENC, ...AENC, `${out}.part.mp4`,
  ]);
  await import("node:fs/promises").then((fs) => fs.rename(`${out}.part.mp4`, out));
  return out;
}

/** 30 s music bed looped to ~84 s with crossfades (cached). */
async function musicLong(): Promise<string> {
  const key = "base/music_long.wav";
  if (await exists(key)) return abs(key);
  const src = path.join(STORAGE_ROOT, "base/music_bed.wav");
  await ffmpeg(["-i", src, "-i", src, "-i", src, "-filter_complex", "[0][1]acrossfade=d=3[a];[a][2]acrossfade=d=3", `${abs(key)}.part.wav`]);
  await import("node:fs/promises").then((fs) => fs.rename(`${abs(key)}.part.wav`, abs(key)));
  return abs(key);
}

/** Automated QA on the final file: both streams, sane length, no long black or silent stretch. */
async function qa(file: string, expected: number) {
  const s = await hasStreams(file);
  if (!s.video || !s.audio) throw new Error("QA: missing stream");
  const d = await probeDuration(file);
  if (d < 35 || d > 90 || Math.abs(d - expected) > 1) throw new Error(`QA: odd duration ${d}s`);
  const { run } = await import("./ffmpeg");
  const { stderr } = await run("ffmpeg", ["-nostdin", "-t", (d - 3.6).toFixed(2), "-i", file, "-vf", "blackdetect=d=1.5:pix_th=0.10", "-af", "silencedetect=n=-50dB:d=4", "-f", "null", "-"], 5 * 60_000);
  if (/black_start/.test(stderr)) throw new Error("QA: black frames");
  if (/silence_start/.test(stderr)) throw new Error("QA: long silence");
}
