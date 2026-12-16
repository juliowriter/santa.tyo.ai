# Delivery

How a finished video reaches the family: Bunny Stream, the local MP4 fallback, the video page and the share preview. Reference before touching `src/server/video/bunny.ts`, `VideoPage`, `/v/[id]` or the Bunny jobs.

---

## Bunny Stream

Dev and prod each have their own Bunny Stream library and CDN host (ids in each server's `.env`). Prod library: MP4 fallback on, 360p/480p/720p, replicated to New York and Brazil. Config: `BUNNY_LIBRARY_ID`, `BUNNY_LIBRARY_API_KEY`, `BUNNY_CDN_HOST`. Without them Bunny is off and the local MP4 keeps serving.

| URL | Form |
|---|---|
| Player | `https://iframe.mediadelivery.net/embed/<lib>/<guid>?autoplay=false&preload=true&responsive=true` (HLS, AirPlay, Chromecast) |
| MP4 | `https://<cdn>/<guid>/play_720p.mp4` |
| Poster | `https://<cdn>/<guid>/thumbnail.jpg` |

## Upload jobs

1. `bunny.upload` (after the render): create the video (title `<orderId>/<kidId>`), PUT the file (10 min timeout), `bunny_status = processing`, delete the replaced GUID if this is an upgrade, schedule `bunny.check` in 30 s. Upload error → delete the half video, `failed`, job retried with backoff.
2. `bunny.check` every 30 s: status 4 (finished) → `bunny_status = ready`. Status 5/6 or more than 40 checks (20 min) → `failed`, video deleted, alert `bunny_failed`, a new upload in 5 min.

Bunny statuses: 0 created, 1 uploaded, 2 processing, 3 transcoding, 4 finished, 5 error, 6 upload failed. Encoding takes about a minute after the render.

## What the video page plays

`kidPublic()` exposes `player`/`poster` only when `bunny_status = ready`. Until then `mp4` and `local` point to the signed local file (`/media/videos/...`, 7 days).

`VideoPage`:

- Bunny ready → Bunny's iframe player. If the iframe errors → local `<video>`.
- Not ready → local `<video>` (Range supported, so Safari and TVs can seek). 20 s after load the page asks `/api/kid/<id>` once and switches to Bunny if it is ready.
- **Once the local video has started playing, the page never switches players.** Switching mid-play cut the video off a few seconds in (fixed 2026-12-12).
- Download: the local file with `&dl=1` while it exists, otherwise Bunny's MP4.

## Local copies

`storage/videos/<orderId>/<kidId>.mp4` (`.v2.mp4` after an upgrade). The scheduler deletes local copies 14 days after `ready_at` when Bunny is ready, and sets `video_key = NULL`.

## Video page and share preview

`/v/[id]` (404 unless the order is paid):

- Page text follows the **visitor's** language (cookie or browser).
- Link preview (`<title>`, `og:title`, `og:description`, `og:locale`, `og:site_name`) and the WhatsApp message text follow the **video's** language (`kid.lang`): "Uma mensagem do Papai Noel para Davi" for a PT video even when shared from an English phone. Image = Bunny poster, or `/og.jpg` before Bunny is ready.
- WhatsApp button: `https://api.whatsapp.com/send?text=…`, no emoji (the `wa.me` redirect turned emoji into "?").
- WhatsApp caches a link's preview: a preview already fetched does not change when the page changes.

## Emails

`order.notify` sends once every kid in the order is `ready` or `failed` (atomic claim on `orders.emailed_at`): one email to the buyer with a button per kid, plus one to the gift recipient. Links use the buyer's host. See `docs/operations/EMAIL.md`.
