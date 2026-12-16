import { spawn } from "node:child_process";

/** Run a binary; reject with stderr tail on non-zero exit. */
export function run(bin: string, args: string[], timeoutMs = 10 * 60_000): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    p.stdout.on("data", (d) => (stdout += d));
    p.stderr.on("data", (d) => {
      stderr += d;
      if (stderr.length > 200_000) stderr = stderr.slice(-100_000);
    });
    const t = setTimeout(() => p.kill("SIGKILL"), timeoutMs);
    p.on("error", (e) => {
      clearTimeout(t);
      reject(e);
    });
    p.on("close", (code) => {
      clearTimeout(t);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${bin} exited ${code}: ${stderr.slice(-800)}`));
    });
  });
}

export const ffmpeg = (args: string[], timeoutMs?: number) => run("ffmpeg", ["-v", "error", "-y", "-nostdin", ...args], timeoutMs);

/** Shared output profile: every segment must match exactly so concat can stream-copy. */
export const VENC = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "19", "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", "30", "-video_track_timescale", "15360"];
export const AENC = ["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2"];
export const NORM_VF = "scale=-2:720:flags=lanczos,crop=1280:720,fps=30,setsar=1";

export async function probeDuration(file: string, stream: "v" | "a" | "format" = "format"): Promise<number> {
  const args =
    stream === "format"
      ? ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]
      : ["-v", "error", "-select_streams", stream, "-show_entries", "stream=duration", "-of", "csv=p=0", file];
  const { stdout } = await run("ffprobe", args, 30_000);
  const n = parseFloat(stdout.trim().split("\n")[0]);
  return Number.isFinite(n) ? n : 0;
}

export async function hasStreams(file: string): Promise<{ video: boolean; audio: boolean }> {
  const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", file], 30_000);
  return { video: stdout.includes("video"), audio: stdout.includes("audio") };
}

/** Pauses longer than minDur (silencedetect). */
export async function silences(file: string, minDur = 0.6): Promise<{ start: number; end: number }[]> {
  const { stderr } = await run("ffmpeg", ["-nostdin", "-i", file, "-af", `silencedetect=n=-35dB:d=${minDur}`, "-f", "null", "-"], 60_000);
  const starts = [...stderr.matchAll(/silence_start: ([\d.]+)/g)].map((m) => parseFloat(m[1]));
  const ends = [...stderr.matchAll(/silence_end: ([\d.]+)/g)].map((m) => parseFloat(m[1]));
  return starts.map((s, i) => ({ start: s, end: ends[i] ?? s })).filter((x) => x.end > x.start);
}

/** Normalize one clip: 1280x720/30fps, audio padded or trimmed to exactly the video length (whole frames). */
export async function normalize(src: string, dst: string, opts: { ss?: number; to?: number; fadeIn?: number } = {}) {
  const vd = await probeDuration(src, "v");
  const end = opts.to ?? vd;
  const length = Math.floor((end - (opts.ss ?? 0)) * 30) / 30;
  let vf = NORM_VF;
  if (opts.fadeIn) vf += `,fade=t=in:st=0:d=${opts.fadeIn}`;
  const cut = [...(opts.ss != null ? ["-ss", String(opts.ss)] : []), ...(opts.to != null ? ["-to", String(opts.to)] : [])];
  await ffmpeg([...cut, "-i", src, "-vf", vf, "-af", `apad,atrim=0:${length}`, "-t", String(length), ...VENC, ...AENC, dst]);
}
