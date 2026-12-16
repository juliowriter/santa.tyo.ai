# Pages and components

What each buyer-facing page shows and how its client component behaves. Reference before changing the order flow, the progress page or the video page.

---

## Layout (`src/app/layout.tsx`, `src/components/Chrome.tsx`)

- `Header`: brand + language flags (US, Brazil, Spain; `src/components/Flags.tsx`, inline SVG). The active flag has a gold ring. Each flag links to `/lang/<l>?next=<path>`.
- `Footer`: "Made with love at the North Pole ❄ by Tayon.ai" (link to https://tayon.ai), privacy and terms links.
- `metadataBase` comes from `requestOrigin()`, so OG images resolve on the host in use.
- Look: night-sky background, parchment cards, wax-red buttons, gold accents (`globals.css` tokens). Fonts Fraunces + Atkinson Hyperlegible.

## Home `/` (`src/app/page.tsx`)

1. Hero.
2. **Sample video** (`SampleVideo`): poster card "See a full video sample made for Sofia" (Mateo in Spanish). Click → Bunny player inline, or a `<video>` with the signed local file if Bunny is off.
3. **Order flow** (`OrderFlow`, props: prices for the visitor's edition, enabled Santas, language).

### Order flow steps

| Step | Content |
|---|---|
| 0 Name | First name, optional "how do you say it", boy/girl in PT/ES, **Hear Santa say it** (`POST /api/preview`, plays the MP3) |
| 1 Santa | "Who will talk to <name>?" Portrait cards for each enabled Santa. Skipped when only one Santa is enabled |
| 2 Good deed | Achievement chips |
| 3 Send | Email, optional gift (recipient email, from, note), "add another kid" (up to 6, extra price shown), total, Pay |

- A device id (`localStorage sc_device`) is sent with previews for the per-device limit.
- Kids and email are kept in `sessionStorage`, so coming back from Stripe (`?cancelled=`) or a `price_changed` refresh lands on step 3 with the form filled.
- The page sends the edition it showed; on `price_changed` it shows the message and calls `router.refresh()`.
- On first load it sets the `sc_country` time-zone cookie and refreshes once if that changes the edition.
- Error reasons with their own message: `shape`, `profanity`, `not_a_name`, `limited`, `busy`, `error`, `bad_request`, `payment_unavailable`, `price_changed` (`errors.*` keys).

## Order page `/o/[id]` (`OrderStatus`)

- Polls `GET /api/order/<id>`: first after 3 s, then backing off to every 10 s, until every kid is ready.
- One `KidProgress` card per kid: five steps with gold checks (queued, voice, name clip, editing, ready), a pulsing bulb on the current step, a progress bar and a fun line that changes every 4 s (`progress.fun`, 8 lines).
- The bar eases inside a slice per stage so it never looks frozen: `SLICES = {0:[4,12,15s], 1:[12,70,90s], 2:[70,74,3s], 3:[74,96,25s]}` (from %, to %, expected seconds).
- Stage 3 shows "writing in the Nice List" for 10 s, then "wrapping".
- Ready kids show `ReadyKid` with a "Watch" button to `/v/<kidId>`.
- `?paid=1` → the server asks Stripe before rendering the page.

## Video page `/v/[id]` (`VideoPage`)

- "A message from Santa for" + the name in gold, the gift note if any, the player (see `docs/video-pipeline/DELIVERY.md` for which player and when).
- Buttons: WhatsApp share (text in the video's language), Download, Copy link.
- TV tips (AirPlay/Chromecast in the Bunny player, or download), "film the reaction", "send Santa to another kid", a problem report form (`POST /api/report`).
- Link preview in the video's language (`generateMetadata`).

## Legal

`/privacy` and `/terms` render `Legal` with text from the messages files.
