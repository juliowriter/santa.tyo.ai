# Email

Which emails the app sends, how, and when dev really sends. Reference before changing email text or the sending code.

---

## Sending (`src/server/messaging/email.ts`)

- Rexset API: `POST https://send.rexset.com/send.php` with `X-API-Key: REXSET_API_KEY`, JSON `{ from, from_name, to, subject, body, is_html }`, 15 s timeout.
- Sender: `EMAIL_FROM` (`Santa <santa@tyo.ai>`).
- Every attempt is logged in `messages_log` with status `sent`, `failed` or `stub`.

## Stub vs live (`MESSAGING_MODE`)

| Mode | Where | Behavior |
|---|---|---|
| `live` | Prod | Everything is sent |
| `stub` | Dev | Logged only, **except**: admin alerts and login links (`force`), and mail to anyone in `ADMIN_EMAILS` or `FREE_ORDER_EMAILS` (testers) |

## Emails

| Kind | To | When | Content |
|---|---|---|---|
| Delivery | Buyer | All kids of the order ready (`order.notify`) | "Santa's video for <names> is ready!", a watch button per kid, film-the-reaction tip, TV tip, "online until January 31, download to keep" |
| Gift | `gift_to_email` | Same moment, if set | "<from> sent a message from Santa!", note, watch buttons |
| Admin login | Admin | `/admin/login` | 15-minute link |
| Alert | `ADMIN_EMAILS` | New alert (see `ADMIN-ALERTS.md`) | Message + link to `/admin` |

Delivery and gift emails are in the order language (`orders.locale`), built in `src/server/emails.ts` (`T` table, inline HTML layout). Links use `originFor(order.host)`, so a noel.tyo.ai buyer gets noel.tyo.ai links.

If the buyer email fails, `emailed_at` is cleared and the job retries. A failed gift email is only logged (`failed` in `messages_log`); the buyer still has the links and can share them.
