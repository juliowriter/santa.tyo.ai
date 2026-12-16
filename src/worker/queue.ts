import { pool } from "@/server/db";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

export type JobHandler = (payload: Record<string, unknown>, job: { id: number; attempts: number; maxAttempts: number }) => Promise<void>;
const handlers = new Map<string, JobHandler>();

export function registerHandler(type: string, fn: JobHandler) {
  handlers.set(type, fn);
}
export const registeredTypes = () => [...handlers.keys()];

/** Enqueue a job. dedupeKey makes it idempotent (INSERT IGNORE on a unique key). */
export async function enqueue(type: string, payload: object, runAt = new Date(), dedupeKey?: string, maxAttempts = 5) {
  await pool.query("INSERT IGNORE INTO jobs (type, payload, run_at, dedupe_key, max_attempts) VALUES (?, ?, ?, ?, ?)", [
    type, JSON.stringify(payload), runAt, dedupeKey ?? null, maxAttempts,
  ]);
}

/** Retry later without counting as a failure (e.g. a name clip being rendered by another job). */
export class RetryLater extends Error {
  constructor(public seconds: number, msg = "retry later") {
    super(msg);
  }
}

const LOCK_MIN = 20; // longer than any single render

/** Claim up to `limit` due jobs (SKIP LOCKED: safe with several workers). */
export async function claim(limit: number, types?: string[]): Promise<RowDataPacket[]> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const typeSql = types?.length ? "AND type IN (?)" : "";
    const [rows] = await conn.query<RowDataPacket[]>(
      `SELECT id, type, payload, attempts, max_attempts FROM jobs
       WHERE status = 'pending' AND run_at <= UTC_TIMESTAMP() ${typeSql}
       ORDER BY run_at, id LIMIT ? FOR UPDATE SKIP LOCKED`,
      types?.length ? [types, limit] : [limit],
    );
    if (rows.length) {
      await conn.query<ResultSetHeader>(
        `UPDATE jobs SET status='running', locked_until = UTC_TIMESTAMP() + INTERVAL ${LOCK_MIN} MINUTE WHERE id IN (?)`,
        [rows.map((r) => r.id)],
      );
    }
    await conn.commit();
    return rows;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

export async function runJob(job: RowDataPacket) {
  const fn = handlers.get(job.type);
  const attempts = Number(job.attempts) + 1;
  const max = Number(job.max_attempts) || 5;
  try {
    if (!fn) throw new Error(`no handler for ${job.type}`);
    const payload = typeof job.payload === "string" ? JSON.parse(job.payload) : job.payload;
    await fn(payload, { id: Number(job.id), attempts, maxAttempts: max });
    await pool.query("UPDATE jobs SET status='done', attempts=? WHERE id=?", [attempts, job.id]);
  } catch (err) {
    if (err instanceof RetryLater) {
      await pool.query("UPDATE jobs SET status='pending', run_at = UTC_TIMESTAMP() + INTERVAL ? SECOND, last_error=? WHERE id=?", [err.seconds, err.message, job.id]);
      return;
    }
    const failed = attempts >= max;
    console.error(`[worker] ${job.type}#${job.id} attempt ${attempts}/${max} failed:`, err);
    await pool.query("UPDATE jobs SET status=?, attempts=?, last_error=?, run_at = UTC_TIMESTAMP() + INTERVAL ? SECOND WHERE id=?", [
      failed ? "failed" : "pending", attempts, String(err instanceof Error ? err.stack || err.message : err).slice(0, 4000), Math.min(30 * 2 ** attempts, 1800), job.id,
    ]);
    if (failed) onFailed?.(job.type, job.payload, err);
  }
}

let onFailed: ((type: string, payload: unknown, err: unknown) => void) | undefined;
export const setOnFailed = (fn: typeof onFailed) => (onFailed = fn);

/** Jobs stuck in 'running' (worker crashed mid-job) go back to pending. */
export async function recoverStuck() {
  await pool.query("UPDATE jobs SET status='pending' WHERE status='running' AND locked_until < UTC_TIMESTAMP()");
}
