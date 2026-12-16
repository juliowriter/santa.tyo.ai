# Render flow

How the worker turns a paid kid into a finished MP4, and what happens when something fails. Reference before changing `src/server/render.ts`, `src/server/video/*` or spend rules.

---

## Rule: a paid order always gets a video

If lip-sync cannot be made (Replicate down, daily cap reached, both models failed), the kid is delivered as a **voice-over** version and a lip-sync upgrade is retried later on the same link.

## Steps (`renderKid`, job `render.kid`, max 4 attempts)

| Stage | Shown to buyer | What happens |
|---|---|---|
| 0 | Queued / Santa warming up | Kid set to `rendering`, `attempts+1`, `started_at` set once |
| 1 | Santa's voice | `getNameAudio(lang, spoken)`: TTS of the name line, almost always cached from the free preview |
| 2 | Name clip | `ensureNameClip(santa, lang, audio)`: library hit ($0) or render once. If another job is rendering the same name, the job retries in 45 s (`RetryLater`, not counted as a failure). On a first real failure (not the spend cap) the job throws to get one more try before falling back |
| 3 | Editing the video | `assemble()` builds the MP4 |
| 4 | Ready | Kid `ready`, `video_key`, `variant`, `ready_at`; jobs `bunny.upload` and `order.notify` enqueued |

The order page maps stages to a progress bar and rotating lines (`src/components/OrderStatus.tsx`). On prod a render takes 35–60 s from start to ready (a new name includes the lip-sync); Bunny encoding adds about a minute.

## Timeline of the final video

`TIMELINE` in `src/domain/catalog.ts`:

| # | Piece | Source |
|---|---|---|
| 1 | `s1_intro` | Base clip, medium shot, re-encoded with a 0.6 s fade from black |
| 2 | `nameA` | Name take part A: "Sofia! Yes, you, Sofia!" (close-up) |
| 3 | `s3_book` | Base clip |
| 4 | `book` | Book page with the name written in gold + check mark, slow push-in, Santa's "there you are" VO. The only piece encoded per order |
| 5 | `achievement` | Base clip `ach_<key>` (EN) or `ach_<key>_<m|f>` (PT/ES) |
| 6 | `s67_proud_sleigh` | Base clip |
| 7 | `nameB` | Name take part B: "Merry Christmas, Sofia!" |
| 8 | `s9_hoho` | Base clip (laugh, no wave) |
| 9 | `endcard` | "Send Santa to a kid you love" + host, per language and host, cached in `storage/base/endcard/<lang>-<host>.n.mp4` |

All pieces share one format, so they are joined with an ffmpeg stream-copy concat. Then the music bed (`base/music_long.wav`, volume 0.16, fades in/out) is mixed in with an audio-only re-encode, `+faststart` is set, and a QA step checks both streams and the duration. The file is written as `.part.mp4` and renamed, so a crash never leaves a half file.

## Voice-over fallback and upgrade

- `voiceoverNameShots()`: the name audio plays over a blurred Santa close-up with the name (and "Merry Christmas, <name>!") in gold script.
- The kid is `ready` with `variant = voiceover` and the lip-sync error in `error`. An alert `voiceover_fallback` is raised.
- `render.upgrade` runs 20 min later (max 6 attempts with backoff): renders the name clip, assembles `<kidId>.v2.mp4`, swaps `video_key`, uploads to Bunny and deletes the old Bunny video. Same `/v` link.
- After 4 failed `render.kid` attempts the kid is `failed` and alert `render_failed` asks for a re-render or refund in `/admin`. The buyer still sees "rendering".

## Models and prices

| Use | Model | Price we log |
|---|---|---|
| Name TTS | `minimax/speech-2.6-hd`, voice `English_Deep-VoicedGentleman`, emotion and `language_boost` from `content/script.json` | $0.0001 per character |
| Lip-sync (primary) | `prunaai/p-video-avatar`, 720p, seed 42, Santa close-up image + name WAV | $0.025 per output second |
| Lip-sync (second) | `kwaivgi/kling-avatar-v2` (std) | estimate $0.06/s |
| Name check | Anthropic `claude-haiku-5-5` | $0.0005 per call |

Prices live in `PRICING` (`src/server/replicate.ts`); keep them in sync with the model pages.

## Spend tracking and the daily cap

- Every Replicate prediction is logged in `api_calls` with its cost (`runModel`).
- `assertUnderCap()` sums today's Replicate cost (UTC). At `REPLICATE_DAILY_CAP_USD` (default 25; dev and prod set 15) it raises alert `spend_cap` once per day and throws `SpendCapError`: previews answer `busy`, renders fall back to voice-over and upgrade later.
- The admin dashboard shows spend today / all time.

## Guards against bad TTS

The TTS model sometimes keeps babbling after the text. Both the base build and `getNameAudio` reject audio longer than `characters × 0.14 + pauses + 2.5 s` (and shorter than 1 s). A rejected name audio is never cached, so the next try renders again.
