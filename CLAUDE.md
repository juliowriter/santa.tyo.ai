# Santa (santa.tyo.ai) - Project Configuration

Personalized Santa videos for kids: the parent types the child's name, hears Santa say it for free, picks a Santa and one achievement, pays,
and gets a ~1-minute video (Santa says the name, writes it in the Nice List) to watch, download and share on WhatsApp. EN / PT (Papai Noel) / ES.
Next.js 16.4 · React 19 · TypeScript · Tailwind 4 · next-intl · MariaDB + Drizzle · DB job queue worker · ffmpeg · Replicate · Bunny Stream · Stripe.

- Dev: https://dev-santa.tyo.ai → `/var/www/santa.tyo.ai` on 10.116.0.7 (this box), DB `santa` local
- Prod: https://santa.tyo.ai + https://noel.tyo.ai → `/var/www/santa.tyo.ai` on 10.116.0.5, DB `santa` on 10.116.0.3
- Repo: https://github.com/juliowriter/santa.tyo.ai (public, branch `main`)

## Rules
- **Replicate spend must stay very low.** Never pre-render names, re-render base clips, or render/enable new Santas (Latino, Asian are on hold) without the owner's go-ahead.
- **Never generate Santa's hands** (the model draws six fingers): frame above the hands, crop before paying for a re-render.
- Never print secrets (`.env` values, API keys) and never commit `.env` or `storage/`. The repo is **public**: no tokens, server public IPs or customer data in code or docs.
- Every user-facing string goes in `messages/{en,pt,es}.json`; text that must follow the video's language uses `getTranslations({ locale: kid.lang })`.
- Pure logic goes in `src/domain/` with tests in `tests/`.

## Build & Deploy
```bash
npm run typecheck && npm run lint && npm test     # before every deploy
./scripts/deploy.sh                               # zero-downtime deploy on the current server (staging build, smoke test, swap, rollback)
pm2 logs santa / pm2 logs santa-worker            # web / worker logs
set -a; . ./.env; set +a; npx drizzle-kit migrate # DB migrations (on each server; prod before its deploy)
```
Prod: rsync from dev (exact excludes in `docs/environments/DEPLOYMENT.md`), then `ssh root@10.116.0.5 'cd /var/www/santa.tyo.ai && ./scripts/deploy.sh'`.
Never `npm run build` in place while PM2 runs. Never add `output: "standalone"`.

## Knowledge Base

Navigate `docs/` for detailed context before executing tasks.

| Category | Path | Covers |
|----------|------|--------|
| Product | `docs/product/` | v1 scope, prices (USD/BRL), Santas offered, achievements, cost rule, no-hands rule, what was dropped; original brief and scripts |
| Architecture | `docs/architecture/` | Stack, PM2 processes, order → video flow, `src/` file map, multi-host (`site.ts`), signed links, every page/API route, cookies |
| Database | `docs/database/` | All 12 tables and columns (orders, kids, name library, jobs, logs), migrations, dev/prod DB access, MariaDB gotchas |
| Video Pipeline | `docs/video-pipeline/` | Render stages and timeline, voice-over fallback and upgrade, models/prices, daily cap, name gate and free preview, name library, base clips (`build_base.py`, `script.json`), Bunny delivery and player switching, share preview |
| Orders & Payments | `docs/orders-payments/` | Order lifecycle, editions and country detection, `price_changed`, free test orders, Stripe Checkout (card/PIX), webhooks, reconcile, refunds |
| Frontend | `docs/frontend/` | Home and order flow steps, order progress page, video page, header/footer/flags, language selection and message files |
| Operations | `docs/operations/` | Worker lanes, job types, retries, scheduler, admin dashboard and actions, alert kinds, email sending (stub vs live) |
| Environments | `docs/environments/` | Servers, domains, Cloudflare, nginx, certificates, storage sizes, backups, deploy script, prod rsync, every env var |

`docs/KNOWLEDGE-BASE-SPEC.md` defines how this knowledge base is organized (formats, naming, update protocol). `docs/REPO.md`: GitHub and backups.

### Retrieval Protocol
1. Read this file to identify which categories are relevant to the task
2. Read `INDEX.md` of each relevant category
3. Read the specific documents identified by the INDEX
4. Execute the task
5. Update docs if anything changed (new API, schema change, new feature, etc.)

## Project Notes
- [docs/project_notes/key_facts.md](docs/project_notes/key_facts.md): hosts, paths, ids, services, common commands (no secrets)
- [docs/project_notes/decisions.md](docs/project_notes/decisions.md): owner and architectural decisions with reasons
- [docs/project_notes/bugs.md](docs/project_notes/bugs.md): fixed bugs and the lesson each one taught
- [docs/project_notes/issues.md](docs/project_notes/issues.md): open items and owner-side to-dos

## Critical Gotchas
- `markPaid()` is the only way renders start; it is idempotent (webhook, success page and reconcile all call it)
- The video page must never swap players while the local MP4 is playing
- nginx passes `CF-IPCountry` only from Cloudflare IPs; the dev override cookie works only with `APP_ENV=dev`
- Crawlers send no language: anything they read must be localized explicitly
- Every timeline piece must match the normalized format (1280×720, 30 fps, H.264, AAC 48 kHz) or the stream-copy concat breaks
- `scripts/dev-markpaid.ts` is dev-only and excluded from the prod rsync
- Shared servers: touch only the `santa`/`santa-worker` PM2 processes; stop processes by PID, never `pkill -f`
