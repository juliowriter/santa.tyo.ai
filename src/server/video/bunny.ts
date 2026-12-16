import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";

/**
 * Bunny Stream: delivery CDN (adaptive HLS, AirPlay/Chromecast in its player, MP4 fallback for download).
 * The local MP4 stays as a 14-day fallback, so Bunny being slow or down never blocks delivery.
 */
const API = "https://video.bunnycdn.com";

function cfg() {
  const lib = process.env.BUNNY_LIBRARY_ID;
  const key = process.env.BUNNY_LIBRARY_API_KEY;
  if (!lib || !key) return null;
  return { lib, key, cdn: process.env.BUNNY_CDN_HOST || "" };
}

export const bunnyEnabled = () => cfg() !== null;

async function call(pathname: string, init: RequestInit & { duplex?: "half" } = {}) {
  const c = cfg();
  if (!c) throw new Error("bunny not configured");
  const res = await fetch(`${API}/library/${c.lib}${pathname}`, {
    ...init,
    headers: { AccessKey: c.key, Accept: "application/json", ...(init.headers || {}) },
    signal: init.signal ?? AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`bunny ${init.method || "GET"} ${pathname} → ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res;
}

export async function createVideo(title: string): Promise<string> {
  const res = await call("/videos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) });
  return ((await res.json()) as { guid: string }).guid;
}

export async function uploadVideo(guid: string, file: string) {
  const size = (await stat(file)).size;
  await call(`/videos/${guid}`, {
    method: "PUT",
    headers: { "Content-Type": "application/octet-stream", "Content-Length": String(size) },
    body: Readable.toWeb(createReadStream(file)) as unknown as BodyInit,
    duplex: "half",
    signal: AbortSignal.timeout(10 * 60_000),
  });
}

/** 0 created, 1 uploaded, 2 processing, 3 transcoding, 4 finished, 5 error, 6 upload failed */
export async function videoStatus(guid: string): Promise<{ status: number; encodeProgress: number; availableResolutions?: string }> {
  const res = await call(`/videos/${guid}`);
  return (await res.json()) as { status: number; encodeProgress: number; availableResolutions?: string };
}

export async function deleteVideo(guid: string) {
  await call(`/videos/${guid}`, { method: "DELETE" }).catch((e) => console.error("[bunny] delete", guid, e));
}

export function playerUrl(guid: string) {
  const c = cfg();
  return c ? `https://iframe.mediadelivery.net/embed/${c.lib}/${guid}?autoplay=false&preload=true&responsive=true` : null;
}

export function mp4Url(guid: string) {
  const c = cfg();
  return c?.cdn ? `https://${c.cdn}/${guid}/play_720p.mp4` : null;
}

export function thumbUrl(guid: string) {
  const c = cfg();
  return c?.cdn ? `https://${c.cdn}/${guid}/thumbnail.jpg` : null;
}
