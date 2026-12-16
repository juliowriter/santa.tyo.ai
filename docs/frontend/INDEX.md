# Frontend

The buyer-facing UI: home page and order flow, order progress page, video page, languages and the visual style.

## Documents

| Document | Description |
|----------|-------------|
| [PAGES.md](PAGES.md) | Home (hero, sample video, `OrderFlow` steps Name → Santa → good deed → send, preview button, multi-kid, form restore, error reasons), order page (`OrderStatus` stages, progress bar slices, fun lines, polling), video page (`VideoPage`), header/footer, legal pages |
| [I18N.md](I18N.md) | Locales en/pt/es, how the UI language is chosen (flag cookie → browser → English), the explicit-locale rule for video-language text, flag buttons, message files and key groups, translated text outside `messages/` (emails, end cards, Stripe item names) |

## Quick Reference

- Components in `src/components/`; styles in `src/app/globals.css` (Tailwind 4 theme tokens: night, parchment, ink, wax, gold, pine)
- Fonts: Fraunces (display) + Atkinson Hyperlegible (body), via `next/font/google`
- Mobile-first, often opened inside WhatsApp/Instagram browsers; keep client JS small
- Every visible string goes in `messages/{en,pt,es}.json`
