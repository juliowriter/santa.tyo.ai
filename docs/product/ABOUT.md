# Product (v1)

What the app sells today and the rules that shape it. Read before changing scope, prices, Santas or anything that spends Replicate credit.

---

## The product

A parent or grandparent orders a short video (55–60 s) in which Santa speaks to a child by name, opens the Nice List with the name written in gold, and praises one thing the child did. One video per child. The video is delivered on a page (`/v/<kidId>`) with a player, a download button and a WhatsApp share button, and by email.

| Item | v1 |
|---|---|
| Personalization | Child's first name (optional "how do you say it" spelling) + one achievement from a fixed list. Boy/girl is asked only in PT and ES (gendered lines) |
| Achievements | `wonderful` (default), `helper`, `kind_friend`, `brave_doctor`, `new_school`, `new_baby`, `moved_home`, `new_country`, `swim`, `bike`, `reading` (`content/script.json`) |
| Santas | Classic (`white`) and Black (`black`), set by `SANTAS_ENABLED`. Latino and Asian exist in the catalog but are **on hold** (no base clips rendered) |
| Languages | English, Brazilian Portuguese (Papai Noel), neutral Latin American Spanish |
| Free preview | Before paying, "Hear Santa say it" plays Santa's voice saying the name. The same audio is used in the paid video |
| Gift | Optional recipient email + "from" + short note. The recipient gets their own email; the note shows on the video page. No scheduling |
| Sharing | WhatsApp button, copy link, personal link preview ("A message from Santa for Sofia") in the video's language |
| Sample | Home page shows a full sample video (Sofia for EN/PT, Mateo for ES) |

## Prices

| Edition | Who | First kid | Each extra kid | Payment methods |
|---|---|---|---|---|
| `us` | Everyone outside Brazil | $2.99 | $1.99 | Card (Apple/Google Pay through card) |
| `br` | Visitors in Brazil | R$ 19,90 | R$ 9,90 | Card + PIX (card only if PIX is refused) |

Country decides the price, not language. Up to 6 kids per order (`MAX_KIDS`). See `docs/orders-payments/ABOUT.md`.

## The cost rule

Replicate credit must stay very low, including base videos:

- No pre-rendering of names. A name is rendered the first time someone pays for it, then it joins the **name library** and every later order for the same Santa + language + pronunciation reuses it for $0.
- Base clips are rendered once per Santa × language. New Santas are not rendered or enabled without the owner's go-ahead.
- A name clip costs about $0.18 (lip-sync ≈ 7 s at $0.025/s + TTS). A library hit costs $0.
- `REPLICATE_DAILY_CAP_USD` stops new paid generation for the day when reached (see `docs/video-pipeline/ABOUT.md`).

## Image rule: no hands

The video models draw hands badly (six fingers). Santa's hands are never generated: medium shots are framed above the hands, the "Ho ho ho" laugh has no wave, and prompts carry a negative prompt against hands, fingers and waving.

## Dropped from the original brief

Tiers/premium, wish, pet, siblings, parent line, encouragement modules, scheduled gift delivery, WhatsApp Business templates, four Santas at launch. `BRIEF-AND-SCRIPTS.md` still describes some of these; they are out of v1.
