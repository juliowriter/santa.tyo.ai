# Deployment

How to ship code to dev and prod without downtime. Reference before every deploy.

---

## Checks first

```bash
npm run typecheck && npm run lint && npm test
```

## `scripts/deploy.sh` (`npm run deploy`)

Runs on the server being deployed:

1. Builds into `.next-staging` (`NEXT_DIST_DIR`) while the live app keeps serving `.next`.
2. Starts the staging build on `127.0.0.1:3991` and waits up to 30 s for `/api/health` = 200. On failure the live app is untouched (log `/tmp/santa-smoke.log`).
3. Swaps: `.next` → `.next-previous`, `.next-staging` → `.next`.
4. `pm2 reload santa --update-env && pm2 reload santa-worker --update-env`.
5. Health-checks `127.0.0.1:3090/api/health` for 30 s. If unhealthy: the new build goes to `.next-failed`, `.next-previous` comes back, PM2 reloads again, exit 1.

Never run `npm run build` in place while PM2 runs (it deletes `.next`). Do not add `output: "standalone"` to `next.config.ts`: it traced `storage/` into the build (915 MB instead of 103 MB).

## Dev

```bash
cd /var/www/santa.tyo.ai && ./scripts/deploy.sh
```

## Prod

The prod server has no git checkout. Code goes from dev with rsync, then the same script runs on prod:

```bash
cd /var/www/santa.tyo.ai
rsync -a --delete \
  --exclude=/node_modules --exclude=/.next --exclude='/.next-*' \
  --exclude=/.env --exclude='/.env.*' --exclude=/.git --exclude=/storage \
  --exclude=/scripts/dev-markpaid.ts --exclude='*.tsbuildinfo' \
  --exclude=/deploy/nginx.santa.tyo.ai.conf \
  ./ root@10.116.0.5:/var/www/santa.tyo.ai/
ssh root@10.116.0.5 'cd /var/www/santa.tyo.ai && ./scripts/deploy.sh'
```

- The prod `.env` and `storage/` are never overwritten.
- If `package.json` changed: `ssh root@10.116.0.5 'cd /var/www/santa.tyo.ai && npm ci'` before `deploy.sh`.
- Schema change: run the prod migration **before** `deploy.sh` (see `docs/database/SETUP.md`).
- nginx change: copy `deploy/nginx.santa.tyo.ai.conf` by hand (it is excluded because the live file has certbot's lines), then `nginx -t && systemctl reload nginx`.

After deploying, check:

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://santa.tyo.ai/api/health
curl -s -o /dev/null -w "%{http_code}\n" https://noel.tyo.ai/api/health
```

## Syncing base assets

After rendering or fixing base clips on dev:

```bash
rsync -a /var/www/santa.tyo.ai/storage/base/ root@10.116.0.5:/var/www/santa.tyo.ai/storage/base/
```

Delete cached end cards on the target (`storage/base/endcard/*`) if the end card design changed; they are rebuilt on first use.

## Moving one video between servers

Done once (Mia, 2026-12-12) with a one-off script:

1. Copy the files: `storage/videos/<orderId>/<kidId>.mp4`, the name clip `names/clips/<santa>/<lang>/<slug>.A/.B.mp4`, and the audio `names/audio/<lang>/<slug>.wav/.mp3`.
2. Insert on the target: `name_audio` and `name_clips` rows (the target library gains the name), the order (as a free test order if it was paid in test mode: `amount 0`, no Stripe ids), the kid (Bunny fields reset, `name_clip_id` remapped, `views 0`).
3. Enqueue `bunny.upload` for the kid on the target.

## GitHub

https://github.com/juliowriter/santa.tyo.ai (public, branch `main`). Commit from dev. Pushing does not deploy. See `docs/REPO.md`.
