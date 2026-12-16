# Video Pipeline

How a video is made: name checks and the free preview, the name library, rendering and assembly, the pre-rendered base clips, and delivery through Bunny Stream.

## Documents

| Document | Description |
|----------|-------------|
| [ABOUT.md](ABOUT.md) | Render flow for one kid (`renderKid`): stages 0–4, timeline of the final video, the voice-over fallback and later upgrade, spend tracking and the daily cap, models and prices |
| [NAMES.md](NAMES.md) | Name gate (shape rules, profanity lists, LLM check), free preview API and limits, pronunciation key, the name library (`name_audio` + `name_clips`), A/B split of the name take, file paths |
| [BASE-ASSETS.md](BASE-ASSETS.md) | Pre-rendered base clips: `content/script.json`, `scripts/assets/build_base.py` (options, budget, `--force`, `--renorm`), Santa images, the no-hands rule, normalization format, end cards, music bed, sample videos |
| [DELIVERY.md](DELIVERY.md) | Bunny Stream libraries, upload and encode polling, when the page switches from the local MP4 to Bunny (and why it never swaps mid-play), local copy purge, `/media` fallback, video page and share preview language |

## Quick Reference

- Final video: 1280×720, 30 fps, H.264 + AAC 48 kHz, 55–60 s (EN ≈ 55 s, PT ≈ 59 s), `storage/videos/<orderId>/<kidId>.mp4`
- Lip-sync: `prunaai/p-video-avatar` 720p ($0.025/s), fallback `kwaivgi/kling-avatar-v2`; TTS `minimax/speech-2.6-hd`, voice `English_Deep-VoicedGentleman` for all languages
- Library hit = $0; new name ≈ $0.18
- Daily Replicate cap: `REPLICATE_DAILY_CAP_USD` (dev and prod 15)
- Never generate Santa's hands
