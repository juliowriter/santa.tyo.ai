# Servers and domains

Where dev and prod run and how traffic reaches them. Reference before touching servers, DNS, Cloudflare, nginx or certificates.

---

## Servers

| | Dev | Prod |
|---|---|---|
| Server | 10.116.0.7 (private network), this server | 10.116.0.5 (private network) |
| Code | `/var/www/santa.tyo.ai` | `/var/www/santa.tyo.ai` |
| URL | https://dev-santa.tyo.ai | https://santa.tyo.ai (canonical) and https://noel.tyo.ai (Brazil) |
| Database | `santa` on this server (socket) | `santa` on 10.116.0.3 (reach the DB server via 10.116.0.5) |
| PM2 | `santa` (3090), `santa-worker` | same |
| Node | v24 | v22 |
| Bunny library | dev library | `santa-prod` |
| Stripe | test mode | live mode |
| Email | stub (testers only) | live |
| `APP_ENV` | `dev` | `prod` |

Both servers host many other apps (shared nginx and PM2). Only touch the `santa` processes and the Santa nginx file.

## Domains and Cloudflare

- DNS for `tyo.ai` is on Cloudflare. `santa.tyo.ai`, `noel.tyo.ai` → prod; `dev-santa.tyo.ai` → dev.
- **Proxy (orange cloud) is needed for country pricing**: the app reads `CF-IPCountry`. Dev runs proxied. Prod: turn the proxy on, then check `/admin` order countries.
- **SSL mode must be Full (strict)**: both origins have valid Let's Encrypt certificates.
- Cloudflare "IP Geolocation" must be on (Network tab, on by default).

## nginx

Files: dev `/etc/nginx/conf.d/dev-santa.tyo.ai.conf`, prod `/etc/nginx/conf.d/santa.tyo.ai.conf`. The source copies live in `deploy/`.

| Rule | Why |
|---|---|
| `geo $santa_from_cf` (Cloudflare IP ranges) + `map $santa_cf_country` | Pass `CF-IPCountry` to the app only when the request really comes from Cloudflare (anti-spoofing for BRL prices) |
| `include /etc/nginx/snippets/cloudflare-realip.conf` | Real client IP; the app reads `X-Real-IP` |
| `limit_req zone=santa_preview` 10 r/min, burst 5 on `/api/preview` | Protects TTS spend |
| `/media/`: `proxy_buffering off`, 300 s read timeout | Video streaming and Range |
| `/api/webhooks/`: 1 MB body | Stripe |
| `/_next/static/`: 365 d cache | Hashed assets |
| `/.well-known/acme-challenge/` → `/var/www/certbot` | Certificate renewal (webroot) |
| Security headers | HSTS, `X-Frame-Options DENY`, `frame-ancestors 'none'`, nosniff, referrer and permissions policy |
| Dev only: `include /etc/nginx/snippets/dev-noindex.conf` | Keep dev out of search engines |

After editing: `nginx -t && systemctl reload nginx`.

## TLS certificates

| Cert | Domains | Method |
|---|---|---|
| Dev `dev-santa.tyo.ai` | dev-santa.tyo.ai | certbot nginx plugin |
| Prod `santa.tyo.ai` | santa.tyo.ai, noel.tyo.ai | certbot **webroot** `/var/www/certbot` (the nginx plugin failed on prod), installed with `certbot install --nginx --cert-name santa.tyo.ai --redirect` |

Renewal runs from certbot's timer. HTTP → HTTPS is a 301.

## Storage on disk

`storage/` (not in git, not synced by deploy):

| Folder | Size (2026-12-15, dev / prod) | Rebuildable? |
|---|---|---|
| `base/` | 660 MB / 660 MB | Only by paying Replicate again (Black Santa build alone cost $7.82) |
| `names/` | 46 MB / 82 MB | Only by paying again (≈ $0.18 per name) |
| `videos/` | 71 MB / 162 MB | Local copies, purged after 14 days; Bunny keeps the delivered video |
| `samples/` | 63 MB | Copies of the sample videos |

Dev disk was 94% full on 2026-12-15 (shared server). Alert `disk` fires over 85%.

## Backups

**Not set up.** Neither the prod `santa` database nor `storage/base` and `storage/names` are in a backup. The prod script `/srv/tayon/backup_databases.sh` covers other databases only. Today the only second copy of `storage/base` is the other server. See `docs/project_notes/issues.md`.
