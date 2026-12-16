# Names: checks, preview and the name library

How a typed name is checked, previewed for free, and turned into a reusable lip-synced take. Reference before touching `src/domain/names.ts`, `src/server/name-gate.ts`, `/api/preview` or `src/server/video/name-*.ts`.

---

## Name gate (`gateName`, every preview and every order)

1. **Shape** (`checkNameLocal`): letters (accents ok), spaces, hyphen, apostrophe; 1–30 characters. Display form: trimmed, single spaces, first letter of each part upper-case. Reason `shape`.
2. **Profanity** (`hasProfanity`): short EN/PT/ES lists, matched as whole words, glued words, spaced-out letters and leetspeak. Reason `profanity`.
3. **LLM check** (`llmNameCheck`, `claude-haiku-5-5`): "is this plausibly a child's first name or nickname, or a phonetic spelling of one?" Reason `not_a_name`. It **fails open** (API error or no key → allowed) because the local rules already ran; every call is logged in `api_calls`.

The optional "how do you say it" spelling (`spoken`) goes through the same rules. The book shows `name`; Santa says `spoken` (or `name` if none).

## Free preview (`POST /api/preview`)

- Limits: 12/day per device id (browser-generated), 40/day per IP, 120/min globally (MariaDB `rate_limits`), plus nginx 10 req/min per IP (burst 5).
- Calls `getNameAudio(lang, spoken)` and returns a signed MP3 link (24 h). The same WAV is the lip-sync input after payment, so the parent approves exactly what Santa will say.
- Every request is logged in `previews` (result, reason, cached).
- Spend cap reached → `busy` (503).

## Pronunciation key

`pronKey(spoken)`: NFC, lower-case, curly apostrophes normalized, single spaces. Same key = same audio and clip. `pronSlug(key)`: ASCII slug + short hash, so `Sofia` and `Sofía` stay separate files (`sofia-…`, `sofia-…` with different hashes).

## Name line

Template per language in `content/script.json` → `name_clip` (`<#s#>` = pause in seconds for the TTS):

| Lang | Line |
|---|---|
| en | `{NAME}! <#0.3#> Yes, you, {NAME}! <#1.2#> Merry Christmas, {NAME}!` |
| pt | `{NAME}! <#0.3#> Isso mesmo, você, {NAME}! <#1.2#> Feliz Natal, {NAME}!` |
| es | `¡{NAME}! <#0.3#> ¡Sí, tú, {NAME}! <#1.2#> ¡Feliz Navidad, {NAME}!` |

## The name library

| Table | Key | Files | Shared across |
|---|---|---|---|
| `name_audio` | `lang` + `pron_key` | `names/audio/<lang>/<slug>.wav` + `.mp3` | All Santas (same voice) |
| `name_clips` | `santa` + `lang` + `pron_key` | `names/clips/<santa>/<lang>/<slug>.raw.mp4`, `.A.mp4`, `.B.mp4` | — |

`ensureNameClip`:

1. A `ready` row whose files exist → `uses + 1`, return it ($0).
2. A `rendering` row younger than 10 min → `BusyError` (the job retries in 45 s instead of paying twice).
3. Otherwise claim the row (`INSERT IGNORE` on the unique key) and render: Santa close-up image (`base/images/<santa>_close.jpg`) + name WAV → `prunaai/p-video-avatar` (4 min timeout), then `kwaivgi/kling-avatar-v2` (8 min) if the first fails. The spend cap stops the loop.
4. QA: the video must not be shorter than the audio.
5. Split at the longest inner pause (≥ 0.6 s, found with ffmpeg `silencedetect`): clip A ends 0.35 s into the pause, clip B starts 0.35 s before its end. Both are normalized to the base format.
6. Failure → row `failed` with all errors; the render falls back to voice-over.

Library entries never expire. Moving a video between servers should move its name files and rows too, so the other server's library gains the name.
