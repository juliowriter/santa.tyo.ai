# Base assets

The pre-rendered pieces every video reuses: Santa's lines, achievement clips, images, end cards, music and the home-page samples. Reference before re-rendering a clip, adding a Santa or language, or changing a line.

---

## Where they live

`storage/base/` (not in git; on both dev and prod, about 660 MB):

| Path | What |
|---|---|
| `images/<santa>_master.png` | Master portrait per Santa (white, black, latino, asian) |
| `images/<santa>_medium.jpg`, `_close.jpg` | Shot images fed to the video model (medium = framed above the hands; close-up = face) |
| `images/book.png` | Nice List page for the per-order book shot |
| `<santa>/<lang>/<key>.mp4` | Raw model output |
| `<santa>/<lang>/<key>.n.mp4` | Normalized clip used by `assemble()` |
| `tts/<lang>/<key>.wav` | TTS of each line (input to the video model; `s4_book_vo` is voice only) |
| `endcard/<lang>-<host>.n.mp4` | End cards, made on first use and cached per language + host |
| `music_bed.wav`, `music_long.wav` | Music; `music_long` is three crossfaded copies, made on first use |
| `fonts/` | `GreatVibes-Regular.ttf` (gold name), `DejaVuSans-Bold.ttf` (check mark), `PlayfairDisplay.ttf` |
| `manifest.json` | One entry per rendered clip: prediction id, billed seconds, durations, attempt |

Rendered: Classic (`white`) and Black (`black`) × `en`, `pt`, `es`. Latino and Asian have images only (on hold).

## Script (`content/script.json`)

| Key | Content |
|---|---|
| `voice` | `minimax/speech-2.6-hd`, `English_Deep-VoicedGentleman`, emotion `happy`, `language_boost` per language |
| `santas` | `white`, `black`, `latino`, `asian` |
| `base` | `s1_intro`, `s3_book`, `s4_book_vo` (book VO), `s67_proud_sleigh`, `s9_hoho`. Each has `shot` (`medium`/`book`), optional `prompt`, and the line per language |
| `achievements` | One entry per achievement: `label` per language; line in `en`, and `pt_m`/`pt_f`, `es_m`/`es_f` where the language is gendered |
| `name_clip` | Per-order name line template (see `NAMES.md`) |

Changing a line means re-rendering that clip for every enabled Santa (it costs Replicate credit; ask first).

## Building clips (`scripts/assets/build_base.py`)

```bash
python3 scripts/assets/build_base.py --santas white,black --langs en,pt,es --budget 30 --dry-run
python3 scripts/assets/build_base.py --santas black --langs es --force s9_hoho --budget 1
python3 scripts/assets/build_base.py --santas black --renorm s9_hoho          # $0: re-normalize from the raw file
```

| Option | Meaning |
|---|---|
| `--santas`, `--langs` | What to build (default: all Santas in the script, all languages) |
| `--budget` | Max USD this run (estimate: TTS seconds × $0.025, rounded up) |
| `--workers` | Parallel renders (default 4) |
| `--dry-run` | List what would render |
| `--force k1,k2` | Re-render these clip keys, TTS included |
| `--renorm k1,k2` | Only re-normalize from the existing raw file |

Idempotent and resumable: an existing `.n.mp4` is skipped unless forced. Each clip gets 3 tries (seed 42, 43, 44) with a QA check (video and audio not shorter than the TTS). The token comes from `REPLICATE_API_TOKEN` (run with `set -a; . ./.env; set +a`).

Built on dev; copy `storage/base/` to prod with rsync after a rebuild.

## Normalized format

1280×720, 30 fps, H.264 high (CRF 19), `yuv420p`, AAC 48 kHz stereo, audio padded to the video length, same timescale. Every piece in the timeline must match it, or the stream-copy concat breaks.

`ZOOM` in `build_base.py` crops a clip during normalization (top-anchored): `("black", "s9_hoho"): 1.5` hides the fists in the Black Santa laugh for $0.

## The no-hands rule

The video model draws hands badly. Santa's hands are never generated:

- Medium images are framed above the hands.
- Prompts ask for "hands still" and the negative prompt includes `hands, fingers, waving, raised hand, gloves, extra fingers, extra hands`.
- `s9_hoho` has a hands-down prompt and no wave.
- After a render, check a contact sheet of the clip; fix with `--renorm` + `ZOOM` when a crop is enough, `--force` when not.

## Sample videos (home page)

- Files: `storage/samples/white-en-sofia.mp4`, `white-pt-sofia.mp4`, `white-es-mateo.mp4` (made with `scripts/sample.ts`).
- `tsx --env-file=.env scripts/upload-samples.ts` uploads them to the current `BUNNY_LIBRARY_ID` and writes their GUIDs to `content/samples.json` (keyed by library id, so dev and prod each find their own).
- `src/server/samples.ts` gives the page the Bunny player, a signed local fallback and the poster `public/samples/<lang>.jpg`.
