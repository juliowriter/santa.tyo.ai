import { mkdir, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";

/** Local disk (render inputs/outputs + 14-day fallback copy of every video). Bunny is the delivery CDN. */
export const STORAGE_ROOT = process.env.STORAGE_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "storage");

export function abs(key: string): string {
  if (key.includes("..") || key.startsWith("/")) throw new Error("bad storage key");
  return path.join(STORAGE_ROOT, key);
}

export async function ensureDir(key: string) {
  await mkdir(path.dirname(abs(key)), { recursive: true });
}

/** Atomic write (tmp + rename) so a crash never leaves half a file under a real key. */
export async function putFile(key: string, data: Buffer) {
  await ensureDir(key);
  const tmp = `${abs(key)}.part-${process.pid}`;
  await writeFile(tmp, data);
  await rename(tmp, abs(key));
}

export async function exists(key: string): Promise<boolean> {
  try {
    return (await stat(abs(key))).size > 0;
  } catch {
    return false;
  }
}

export const baseClip = (santa: string, lang: string, key: string) => `base/${santa}/${lang}/${key}.n.mp4`;
export const baseTts = (lang: string, key: string) => `base/tts/${lang}/${key}.wav`;
