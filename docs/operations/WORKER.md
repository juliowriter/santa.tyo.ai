# Worker and jobs

The background process that renders videos and runs every follow-up task. Reference before adding a job type or debugging a stuck order.

---

## Process

`santa-worker` (PM2) runs `tsx --env-file=.env src/worker/index.ts`. Every 3 s it:

1. Runs the scheduler (each task once per minute at most).
2. Fills the **render lane** (`render.kid`, `render.upgrade`; `RENDER_CONCURRENCY` slots, dev 1 / prod 2).
3. Fills the **light lane** (every other type; 4 slots).
4. Puts back jobs stuck in `running` past `locked_until` (worker crashed mid-job).

On SIGINT/SIGTERM it stops claiming, waits for running jobs up to 28 s (PM2 `kill_timeout` 30 s) and exits. A job cut off is picked up again after its lock expires.

## Queue (`src/worker/queue.ts`)

- `enqueue(type, payload, runAt, dedupeKey?, maxAttempts = 5)`: `INSERT IGNORE`, so the same dedupe key is enqueued once.
- `claim()`: `SELECT … FOR UPDATE SKIP LOCKED` on due `pending` jobs, marks them `running` with a 20-minute lock. Safe with several workers.
- Success → `done`. `RetryLater(seconds)` → back to `pending` after that delay, **not** counted as a failure. Any other error → `pending` again after `min(30 × 2^attempts, 1800)` s, or `failed` at `max_attempts` (alert `job_failed`).

## Job types (`src/worker/handlers.ts`)

| Type | Enqueued by | Dedupe key | Max | Does |
|---|---|---|---|---|
| `render.kid` | `markPaid`, admin re-render | `render:<kidId>` (admin: `render:<kidId>:admin:<ts>`) | 4 | `renderKid()`; at the last failure kid → `failed` + alert `render_failed` |
| `render.upgrade` | voice-over delivery, 20 min later | `upgrade:<kidId>` | 6 | Lip-sync retry and video swap (`upgradeKid()`) |
| `bunny.upload` | render, upgrade, failed Bunny encode (5 min later) | `bunny:<kidId>:<videoKey>` | 5 | Upload to Bunny |
| `bunny.check` | upload, then itself every 30 s | `bcheck:<guid>:<n>` | 5 | Poll encode status (max 40 checks) |
| `order.notify` | each finished kid | `notify:<orderId>:<kidId>` | 5 | Email once all kids are ready/failed (claim on `emailed_at`; reset if sending fails) |
| `order.watchdog` | `markPaid`, +15 min | `watchdog:<orderId>` | 5 | Alert `order_late` if any kid is not ready |
| `noop` | — | — | — | Test |

Details of render and Bunny steps: `docs/video-pipeline/ABOUT.md`, `docs/video-pipeline/DELIVERY.md`.

## Scheduler (`src/worker/scheduler.ts`)

| When (UTC) | Task |
|---|---|
| Every minute | Reconcile Stripe: orders `pending` with a session, 3 min–1 day old → ask Stripe |
| Every 5 min | Failed jobs in the last hour → alert `jobs_failed` (once per hour) |
| Every 10 min | Disk over 85% → alert `disk` (once per day) |
| Minute 7 of each hour | Delete local video copies 14 days after `ready_at` when Bunny is ready (500 per run) |
| Minute 30 of each hour | Delete expired `rate_limits` rows |

Tasks never throw; errors go to the worker log.

## Debugging a stuck order

```sql
SELECT id, name, status, stage, attempts, bunny_status, error FROM kids WHERE order_id='<orderId>';
SELECT id, type, status, attempts, run_at, last_error FROM jobs WHERE payload LIKE '%<kidId>%' ORDER BY id;
```

- Kid `queued`, no job → the order was not marked paid through `markPaid` (check `orders.status`).
- Job `pending` with a future `run_at` → backoff or `RetryLater`; wait or set `run_at = UTC_TIMESTAMP()`.
- Kid `failed` → fix the cause, then "Re-render" in `/admin`.
