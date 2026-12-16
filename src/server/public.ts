import type { Kid } from "./orders";
import { sign } from "./ids";
import { mp4Url, playerUrl, thumbUrl } from "./video/bunny";

/** What the browser may know about a kid's video. */
export function kidPublic(k: Kid) {
  const ready = k.status === "ready";
  const bunny = ready && k.bunnyStatus === "ready" && k.bunnyGuid ? k.bunnyGuid : null;
  const local = ready && k.videoKey ? `/media/${k.videoKey}?t=${sign(k.videoKey, 60 * 60 * 24 * 7)}` : null;
  return {
    id: k.id,
    name: k.name,
    santa: k.santa,
    status: k.status === "failed" ? "rendering" : k.status, // a failure is our problem (alert + admin), not the parent's
    player: bunny ? playerUrl(bunny) : null,
    mp4: bunny ? mp4Url(bunny) : local,
    local,
    poster: bunny ? thumbUrl(bunny) : null,
    stage: ready ? 4 : k.stage,
    elapsedS: k.startedAt ? Math.max(0, Math.round((Date.now() - k.startedAt.getTime()) / 1000)) : 0,
  };
}
export type KidPublic = ReturnType<typeof kidPublic>;
