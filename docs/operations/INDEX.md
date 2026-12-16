# Operations

Running the app day to day: the worker and its jobs, scheduled tasks, alerts, the admin dashboard, and email.

## Documents

| Document | Description |
|----------|-------------|
| [WORKER.md](WORKER.md) | `santa-worker` process: render and light lanes, job claiming (SKIP LOCKED), retries and backoff, `RetryLater`, stuck-job recovery, graceful stop, every job type with its trigger, dedupe key and max attempts, scheduler tasks and their cadence |
| [ADMIN-ALERTS.md](ADMIN-ALERTS.md) | Admin login (magic link, `ADMIN_EMAILS`), every dashboard figure and table, actions (re-render, refund, close report), every alert kind and when it fires, daily checks during the season |
| [EMAIL.md](EMAIL.md) | Rexset sending, `MESSAGING_MODE` stub vs live (and who still gets real mail on dev), delivery and gift emails, admin login and alert emails, `messages_log` |

## Quick Reference

- Logs: `pm2 logs santa` / `pm2 logs santa-worker` (on dev and on 10.116.0.5)
- Admin: `https://santa.tyo.ai/admin` (dev: `https://dev-santa.tyo.ai/admin`), login by emailed link
- Failed jobs: `SELECT type, last_error FROM jobs WHERE status='failed' ORDER BY id DESC LIMIT 20`
- Alerts are stored in `alerts` and emailed once per dedupe key to `ADMIN_EMAILS`
