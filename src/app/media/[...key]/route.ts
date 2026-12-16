import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { abs } from "@/server/storage";
import { verify } from "@/server/ids";

export const dynamic = "force-dynamic";

const ALLOWED = [/^samples\/white-(en|pt|es)-[a-z]+\.mp4$/, /^names\/audio\/(en|pt|es)\/[a-z0-9-]+\.mp3$/, /^videos\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+(\.v\d+)?\.mp4$/];
const TYPES: Record<string, string> = { mp3: "audio/mpeg", mp4: "video/mp4" };

/** Signed local media (preview audio, fallback video). Supports Range requests (Safari, TVs, seeking). */
export async function GET(req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const key = (await ctx.params).key.join("/");
  const url = new URL(req.url);
  if (!ALLOWED.some((r) => r.test(key)) || !verify(key, url.searchParams.get("t"))) return new Response("not found", { status: 404 });
  let size: number;
  try {
    size = (await stat(abs(key))).size;
  } catch {
    return new Response("not found", { status: 404 });
  }
  const ext = key.split(".").pop()!;
  const headers: Record<string, string> = {
    "Content-Type": TYPES[ext] ?? "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=86400",
    "X-Robots-Tag": "noindex",
  };
  if (url.searchParams.get("dl")) headers["Content-Disposition"] = `attachment; filename="santa-video.${ext}"`;
  const range = req.headers.get("range")?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    let start = range[1] ? Number(range[1]) : NaN;
    let end = range[2] ? Number(range[2]) : size - 1;
    if (Number.isNaN(start)) {
      start = Math.max(0, size - end);
      end = size - 1;
    }
    end = Math.min(end, size - 1);
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    const body = Readable.toWeb(createReadStream(abs(key), { start, end })) as unknown as ReadableStream;
    return new Response(body, { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) } });
  }
  const body = Readable.toWeb(createReadStream(abs(key))) as unknown as ReadableStream;
  return new Response(body, { headers: { ...headers, "Content-Length": String(size) } });
}
