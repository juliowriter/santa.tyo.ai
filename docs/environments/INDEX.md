# Environments

Dev and prod servers, domains, Cloudflare and nginx, deployment, every environment variable, and what is (not) backed up.

## Documents

| Document | Description |
|----------|-------------|
| [ABOUT.md](ABOUT.md) | Dev/prod/DB servers (IPs, paths, PM2 names, ports), domains (santa.tyo.ai, noel.tyo.ai, dev-santa.tyo.ai), Cloudflare (proxy, SSL mode, country header), nginx configs and their rules, TLS certificates (webroot on prod), storage on disk, backups |
| [DEPLOYMENT.md](DEPLOYMENT.md) | `scripts/deploy.sh` step by step (staging build, smoke test on 3991, swap, reload, health check, rollback), deploying dev, deploying prod by rsync (exact excludes), migrations order, syncing `storage/base`, moving one video between servers, GitHub |
| [CONFIGURATION.md](CONFIGURATION.md) | Every env var with dev and prod values (no secrets): app, hosts, DB, Stripe, Replicate, Anthropic, Bunny, Rexset, admin/testers, render concurrency, Santas enabled; what changes need a reload |

## Quick Reference

- Dev: https://dev-santa.tyo.ai → `/var/www/santa.tyo.ai` on 10.116.0.7 (this server)
- Prod: https://santa.tyo.ai + https://noel.tyo.ai → `/var/www/santa.tyo.ai` on 10.116.0.5; DB on 10.116.0.3
- PM2 `santa` (127.0.0.1:3090) + `santa-worker` on both servers
- Deploy: `npm run deploy` on the server being deployed; prod code arrives by rsync from dev
- Repo: https://github.com/juliowriter/santa.tyo.ai (public, `main`); prod does not pull from it
