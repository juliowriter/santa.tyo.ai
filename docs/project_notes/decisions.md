# Decisions

Owner and architectural decisions, with the reason for each. Newest first. Add an entry when a choice is made that someone might otherwise undo.

---

## 2026-12-15 — Share preview and WhatsApp text follow the video's language

The `/v` link preview and the WhatsApp message use `kid.lang`; the page itself keeps the visitor's language. Reason: a Brazilian parent with an English phone sends the link to Portuguese-speaking family; the preview must read "Uma mensagem do Papai Noel para Davi".

## 2026-12-15 — Code on GitHub, prod still deployed by rsync

Repo `juliowriter/santa.tyo.ai` (public since 2026-12-16; no secrets, IPs or customer data in it). Prod keeps receiving code by rsync from dev + `deploy.sh`, not `git pull`, so the prod `.env` and `storage/` can never be touched by a checkout.

## 2026-12-12 — Video page never swaps players mid-play

Our local MP4 plays until Bunny finishes encoding; the page switches to Bunny only if the local video has not started. Reason: the swap cut the video off a few seconds in on the first play after delivery.

## 2026-12-12 — Free test orders for the owner on prod and dev

Orders from `FREE_ORDER_EMAILS` skip Stripe and render at once, capped at 10 per day because the email is not verified. Reason: the owner tests on prod without paying.

## 2026-12-12 — Prod answers on santa.tyo.ai and noel.tyo.ai

`noel.tyo.ai` reads better in Brazil. Both hosts serve the same app; the buyer's host is stored on the order so every link we send stays on it, and Portuguese end cards print `noel.tyo.ai`. No redirects between them.

## 2026-12-12 — Price by country, not by language

Brazil (Cloudflare `CF-IPCountry`, time-zone fallback) pays BRL with card + PIX; everyone else USD. nginx passes the country header only from Cloudflare IPs. The order API refuses a price the page did not show (`price_changed`). Reason: Brazilians with English browsers must still see R$, and nobody should get BRL by faking a header.

## 2026-12-12 — Classic + Black Santa offered; Latino and Asian on hold

The Replicate balance is low. Only Santas with rendered base clips are offered (`SANTAS_ENABLED=white,black`). Do not render or enable more Santas without the owner's go-ahead. The order flow asks for the Santa after the name.

## 2026-12-12 — Santa's hands are never generated

The video model draws six fingers. Medium shots are framed above the hands, the laugh has no wave, prompts carry a hands negative prompt, and a crop (`ZOOM`) is preferred to a paid re-render when it is enough.

## 2026-12-12 — No pre-rendering of names; a name library instead

Replicate cost must stay very low, base clips included. A name is lip-synced the first time someone pays for it, then reused forever for the same Santa + language + pronunciation (cost $0). The free preview is audio only and its TTS is cached and reused in the paid video.

## 2026-12-12 — v1 scope: one simple video per kid

Name + one achievement, simple gift (email + note, no scheduling), WhatsApp share button (no WhatsApp Business templates), neutral Latin American Spanish, one voice (MiniMax `English_Deep-VoicedGentleman`) for all languages. No tiers, wish, pet, siblings or parent line. Extra kids are separate videos at a lower price.

## 2026-12-12 — A paid order always gets a video

If lip-sync is unavailable (Replicate down, cap reached, both models failed) the kid is delivered as a voice-over version and upgraded later on the same link. Local MP4 serves until Bunny is ready; Bunny failures never block delivery.

## 2026-12-12 — Stack copied from gogetit; Stripe from JobApply; Bunny for delivery

Next.js + MariaDB + DB job queue + PM2 + zero-downtime deploy, as in the gogetit app. Stripe uses the existing JobApply account (events filtered by `metadata.app`). Bunny Stream for adaptive playback, AirPlay/Chromecast and a CDN near Brazil.

## 2026-12-12 — No `output: "standalone"` build

It traced `storage/` into the build (915 MB vs 103 MB). The app runs with `next start` from the project folder.
