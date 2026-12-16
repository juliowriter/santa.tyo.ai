import { readFile } from "node:fs/promises";
import { pool } from "./db";
import { raiseAlert } from "./alerts";

/** Prices we pay (USD), used for the spend log + daily cap. Keep in sync with replicate.com model pages. */
export const PRICING = {
  "prunaai/p-video-avatar": { perSecond: 0.025 }, // 720p
  "minimax/speech-2.6-hd": { perChar: 0.0001 },
} as const;

export class SpendCapError extends Error {}

type Prediction = {
  id: string;
  status: "starting" | "processing" | "succeeded" | "failed" | "canceled";
  output?: unknown;
  error?: string | null;
  metrics?: { predict_time?: number; video_output_duration_seconds?: number; billing?: { video_output_duration_seconds?: number } };
  urls: { get: string };
};

const API = "https://api.replicate.com/v1";

function headers() {
  const t = process.env.REPLICATE_API_TOKEN;
  if (!t) throw new Error("REPLICATE_API_TOKEN missing");
  return { Authorization: `Bearer ${t}`, "Content-Type": "application/json", "User-Agent": "santa-app/1.0" };
}

async function http<T>(url: string, body?: unknown): Promise<T> {
  let last: unknown;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch(url, {
        method: body ? "POST" : "GET",
        headers: headers(),
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(60_000),
      });
      if (res.status === 429 || res.status >= 500) {
        last = new Error(`replicate ${res.status}`);
        const ra = Number(res.headers.get("retry-after"));
        await sleep((ra > 0 ? ra : 2 ** attempt) * 1000);
        continue;
      }
      if (!res.ok) throw new Error(`replicate ${res.status}: ${(await res.text()).slice(0, 300)}`);
      return (await res.json()) as T;
    } catch (e) {
      last = e;
      if (e instanceof Error && /replicate 4\d\d:/.test(e.message)) throw e; // client errors: don't retry
      await sleep(2 ** attempt * 1000);
    }
  }
  throw last instanceof Error ? last : new Error(String(last));
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function spentTodayUsd(): Promise<number> {
  const [rows] = await pool.query("SELECT COALESCE(SUM(cost_usd),0) AS s FROM api_calls WHERE provider='replicate' AND created_at >= UTC_DATE()");
  return Number((rows as { s: string }[])[0].s);
}

export async function assertUnderCap() {
  const cap = Number(process.env.REPLICATE_DAILY_CAP_USD || 25);
  const spent = await spentTodayUsd();
  if (spent >= cap) {
    await raiseAlert("spend_cap", `Replicate daily cap $${cap} reached ($${spent.toFixed(2)}). New renders paused until 00:00 UTC.`, `cap:${new Date().toISOString().slice(0, 10)}`);
    throw new SpendCapError(`daily cap reached ($${spent.toFixed(2)} of $${cap})`);
  }
}

export async function fileToDataUri(file: string, mime: string): Promise<string> {
  return `data:${mime};base64,${(await readFile(file)).toString("base64")}`;
}

/** Create a prediction and wait for it. Logs every call (incl. failures) to api_calls. */
export async function runModel(
  model: string,
  input: Record<string, unknown>,
  opts: { purpose: string; estimateUsd: (p: Prediction) => number; timeoutMs?: number },
): Promise<{ output: unknown; prediction: Prediction; costUsd: number }> {
  await assertUnderCap();
  const started = Date.now();
  let p = await http<Prediction>(`${API}/models/${model}/predictions`, { input });
  const deadline = started + (opts.timeoutMs ?? 5 * 60_000);
  while (p.status !== "succeeded" && p.status !== "failed" && p.status !== "canceled") {
    if (Date.now() > deadline) {
      await http(`${API}/predictions/${p.id}/cancel`, {}).catch(() => {});
      await logCall(model, opts.purpose, p.id, "timeout", 0, null, "timeout");
      throw new Error(`${model} timed out`);
    }
    await sleep(2500);
    p = await http<Prediction>(p.urls.get);
  }
  const cost = p.status === "succeeded" ? opts.estimateUsd(p) : 0;
  const secs = p.metrics?.billing?.video_output_duration_seconds ?? p.metrics?.video_output_duration_seconds ?? null;
  await logCall(model, opts.purpose, p.id, p.status, cost, secs, p.error ?? null);
  if (p.status !== "succeeded") throw new Error(`${model} ${p.status}: ${p.error ?? ""}`);
  return { output: p.output, prediction: p, costUsd: cost };
}

async function logCall(model: string, purpose: string, id: string, status: string, cost: number, secs: number | null, error: string | null) {
  await pool
    .query("INSERT INTO api_calls (provider, model, purpose, prediction_id, status, cost_usd, seconds, error) VALUES ('replicate',?,?,?,?,?,?,?)", [
      model, purpose, id, status, cost.toFixed(4), secs, error?.slice(0, 500) ?? null,
    ])
    .catch((e) => console.error("[replicate] log failed", e));
}

export async function download(url: string): Promise<Buffer> {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      if (!res.ok) throw new Error(`download ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (e) {
      if (attempt === 3) throw e;
      await sleep(2 ** attempt * 1000);
    }
  }
  throw new Error("unreachable");
}

export const firstUrl = (output: unknown): string => {
  const u = Array.isArray(output) ? output[0] : output;
  if (typeof u !== "string" || !u.startsWith("http")) throw new Error("no output url");
  return u;
};
