# Santa

Personalized Santa videos for kids. A parent types the child's name, hears Santa say it for free, picks a Santa and one achievement, pays, and gets a one-minute video where Santa says the child's name and writes it in the Nice List. The video can be watched, downloaded and shared on WhatsApp.

Live at **[santa.tyo.ai](https://santa.tyo.ai)** (English and Spanish) and **[noel.tyo.ai](https://noel.tyo.ai)** (Papai Noel, Brazilian Portuguese).

## How it works

1. **Name check and free preview:** the name goes through shape rules, profanity lists and an LLM check, then a text-to-speech preview lets the parent hear Santa say it.
2. **Checkout:** Stripe Checkout, priced by country (USD with card, or BRL with card and PIX). Each extra kid costs less.
3. **Render:** a background worker lip-syncs only the short clip where Santa says the name and stitches it with pre-rendered base clips, the chosen achievement, the Nice List shot and an end card using ffmpeg.
4. **Name library:** a name is rendered once per Santa and language, then reused for every later child with the same name, so repeat names cost nothing.
5. **Delivery:** the finished MP4 plays right away from the server, then moves to Bunny Stream for adaptive playback. The buyer gets an email with a link that previews well on WhatsApp in the video's language.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · next-intl (EN / PT / ES) · MariaDB + Drizzle ORM · a database-backed job queue worker · ffmpeg · Replicate (TTS and lip-sync) · Anthropic (name check) · Bunny Stream · Stripe · PM2 + nginx.

## Getting started

Requirements: Node.js 22+, MariaDB, ffmpeg, Python 3 (only to build base clips).

```bash
npm install
cp .env.example .env            # see docs/environments/CONFIGURATION.md for every variable
npx drizzle-kit migrate         # create the tables
npm run dev                     # web app on http://127.0.0.1:3090
npm run worker                  # render worker (separate terminal)
```

The pre-rendered base clips, images, fonts and music live in `storage/base/`, which is **not** in the repo. Build them with `scripts/assets/build_base.py` from `content/script.json` (this calls paid Replicate models); see `docs/video-pipeline/BASE-ASSETS.md`.

Before committing or deploying:

```bash
npm run typecheck && npm run lint && npm test
```

Production uses `scripts/deploy.sh`, a zero-downtime deploy (staging build, smoke test, swap, health check, rollback). See `docs/environments/DEPLOYMENT.md`.

## Project layout

| Path | What |
|---|---|
| `src/app/` | Pages and API routes (order flow, order status, video page, admin, webhooks) |
| `src/components/` | UI components |
| `src/domain/` | Pure logic (prices, name rules, geo), tested in `tests/` |
| `src/server/` | Orders, payments, rendering, video assembly, Bunny, email, admin |
| `src/worker/` | Job queue worker |
| `messages/` | UI text in `en`, `pt`, `es` |
| `content/` | Santa's lines and sample video ids |
| `drizzle/` | Database migrations |
| `scripts/` | Deploy, base-asset builder, sample tools |
| `docs/` | Full knowledge base: product, architecture, database, video pipeline, payments, frontend, operations, environments |

Start with [`CLAUDE.md`](CLAUDE.md) for an overview and the rules, then the `INDEX.md` of each folder in [`docs/`](docs/).

## License

[MIT](LICENSE)
