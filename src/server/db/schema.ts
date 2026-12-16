import {
  bigint, datetime, decimal, index, int, json, mysqlEnum, mysqlTable, primaryKey, smallint, text, tinyint, uniqueIndex, varchar,
} from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";

const now = () => datetime("created_at", { mode: "date" }).notNull().default(sql`CURRENT_TIMESTAMP`);

/** One checkout. Each kid in it gets its own video. */
export const orders = mysqlTable("orders", {
  id: varchar("id", { length: 24 }).primaryKey(), // public, unguessable (order page /o/<id>)
  email: varchar("email", { length: 191 }).notNull(),
  locale: varchar("locale", { length: 5 }).notNull(), // UI language at checkout (emails)
  edition: mysqlEnum("edition", ["us", "br"]).notNull(),
  currency: varchar("currency", { length: 3 }).notNull(),
  amount: int("amount").notNull(), // cents
  status: mysqlEnum("status", ["pending", "paid", "expired", "failed", "refunded"]).notNull().default("pending"),
  stripeSessionId: varchar("stripe_session_id", { length: 191 }),
  stripePaymentIntent: varchar("stripe_payment_intent", { length: 191 }),
  giftToEmail: varchar("gift_to_email", { length: 191 }),
  giftFrom: varchar("gift_from", { length: 80 }),
  giftNote: varchar("gift_note", { length: 300 }),
  emailedAt: datetime("emailed_at", { mode: "date" }),
  paidAt: datetime("paid_at", { mode: "date" }),
  ip: varchar("ip", { length: 64 }),
  country: varchar("country", { length: 2 }),
  host: varchar("host", { length: 64 }), // site the buyer used (santa.tyo.ai / noel.tyo.ai): links we send stay there
  createdAt: now(),
}, (t) => [index("orders_email").on(t.email), index("orders_status").on(t.status, t.createdAt), uniqueIndex("orders_session").on(t.stripeSessionId)]);

export const kids = mysqlTable("kids", {
  id: varchar("id", { length: 24 }).primaryKey(), // public, unguessable (delivery page /v/<id>)
  orderId: varchar("order_id", { length: 24 }).notNull(),
  position: smallint("position").notNull(),
  santa: varchar("santa", { length: 12 }).notNull(),
  lang: varchar("lang", { length: 2 }).notNull(),
  name: varchar("name", { length: 40 }).notNull(), // written in the book
  spoken: varchar("spoken", { length: 60 }).notNull(), // what TTS says (phonetic spelling if given)
  gender: mysqlEnum("gender", ["m", "f"]).notNull().default("m"),
  achievement: varchar("achievement", { length: 32 }).notNull(),
  status: mysqlEnum("status", ["waiting", "queued", "rendering", "ready", "failed"]).notNull().default("waiting"),
  variant: mysqlEnum("variant", ["full", "voiceover"]), // voiceover = fallback without lip-sync
  videoKey: varchar("video_key", { length: 191 }), // local file (storage/) — always kept 14 days
  durationS: decimal("duration_s", { precision: 6, scale: 2 }),
  bunnyGuid: varchar("bunny_guid", { length: 64 }),
  bunnyStatus: mysqlEnum("bunny_status", ["none", "uploading", "processing", "ready", "failed"]).notNull().default("none"),
  nameClipId: bigint("name_clip_id", { mode: "number", unsigned: true }),
  attempts: tinyint("attempts").notNull().default(0),
  stage: tinyint("stage").notNull().default(0), // progress shown to the buyer: 0 queued, 1 voice, 2 name clip, 3 editing, 4 ready
  startedAt: datetime("started_at", { mode: "date" }),
  error: text("error"),
  readyAt: datetime("ready_at", { mode: "date" }),
  views: int("views").notNull().default(0),
  createdAt: now(),
}, (t) => [index("kids_order").on(t.orderId), index("kids_status").on(t.status)]);

/** Name library: one lip-synced take per Santa + language + pronunciation, reused forever. */
export const nameClips = mysqlTable("name_clips", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  santa: varchar("santa", { length: 12 }).notNull(),
  lang: varchar("lang", { length: 2 }).notNull(),
  pronKey: varchar("pron_key", { length: 64 }).notNull(),
  status: mysqlEnum("status", ["rendering", "ready", "failed"]).notNull().default("rendering"),
  clipA: varchar("clip_a", { length: 191 }),
  clipB: varchar("clip_b", { length: 191 }),
  model: varchar("model", { length: 64 }),
  costUsd: decimal("cost_usd", { precision: 8, scale: 4 }),
  uses: int("uses").notNull().default(0),
  error: text("error"),
  createdAt: now(),
}, (t) => [uniqueIndex("name_clips_key").on(t.santa, t.lang, t.pronKey)]);

/** Name audio (TTS) cache: same voice for all Santas, so one per language + pronunciation. Also the free preview. */
export const nameAudio = mysqlTable("name_audio", {
  lang: varchar("lang", { length: 2 }).notNull(),
  pronKey: varchar("pron_key", { length: 64 }).notNull(),
  audioKey: varchar("audio_key", { length: 191 }).notNull(), // wav (render input)
  previewKey: varchar("preview_key", { length: 191 }).notNull(), // mp3 (browser)
  durationS: decimal("duration_s", { precision: 6, scale: 2 }),
  createdAt: now(),
}, (t) => [primaryKey({ columns: [t.lang, t.pronKey] })]);

export const previews = mysqlTable("previews", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  device: varchar("device", { length: 64 }),
  ip: varchar("ip", { length: 64 }),
  lang: varchar("lang", { length: 2 }).notNull(),
  name: varchar("name", { length: 60 }).notNull(),
  result: mysqlEnum("result", ["ok", "blocked", "limited", "error"]).notNull(),
  reason: varchar("reason", { length: 191 }),
  cached: tinyint("cached").notNull().default(0),
  createdAt: now(),
}, (t) => [index("previews_device").on(t.device, t.createdAt), index("previews_ip").on(t.ip, t.createdAt)]);

/** Every paid API call, for the spend dashboard and the daily cap. */
export const apiCalls = mysqlTable("api_calls", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  provider: varchar("provider", { length: 24 }).notNull(), // replicate | anthropic | elevenlabs
  model: varchar("model", { length: 96 }).notNull(),
  purpose: varchar("purpose", { length: 32 }).notNull(), // preview | nameclip | namecheck ...
  predictionId: varchar("prediction_id", { length: 64 }),
  status: varchar("status", { length: 16 }).notNull(),
  costUsd: decimal("cost_usd", { precision: 8, scale: 4 }).notNull().default("0"),
  seconds: decimal("seconds", { precision: 8, scale: 2 }),
  error: varchar("error", { length: 500 }),
  createdAt: now(),
}, (t) => [index("api_calls_day").on(t.createdAt)]);

export const reports = mysqlTable("reports", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  kidId: varchar("kid_id", { length: 24 }).notNull(),
  message: varchar("message", { length: 1000 }).notNull(),
  status: mysqlEnum("status", ["open", "done"]).notNull().default("open"),
  createdAt: now(),
});

export const jobs = mysqlTable("jobs", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  type: varchar("type", { length: 48 }).notNull(),
  payload: json("payload").notNull(),
  runAt: datetime("run_at", { mode: "date" }).notNull().default(sql`CURRENT_TIMESTAMP`),
  status: mysqlEnum("status", ["pending", "running", "done", "failed"]).notNull().default("pending"),
  attempts: int("attempts").notNull().default(0),
  maxAttempts: int("max_attempts").notNull().default(5),
  lockedUntil: datetime("locked_until", { mode: "date" }),
  lastError: text("last_error"),
  dedupeKey: varchar("dedupe_key", { length: 191 }),
  createdAt: now(),
}, (t) => [index("jobs_due").on(t.status, t.runAt), uniqueIndex("jobs_dedupe").on(t.dedupeKey)]);

export const webhookEvents = mysqlTable("webhook_events", {
  provider: varchar("provider", { length: 16 }).notNull(),
  eventId: varchar("event_id", { length: 191 }).notNull(),
  type: varchar("type", { length: 96 }).notNull(),
  createdAt: now(),
}, (t) => [primaryKey({ columns: [t.provider, t.eventId] })]);

export const messagesLog = mysqlTable("messages_log", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  orderId: varchar("order_id", { length: 24 }),
  toAddr: varchar("to_addr", { length: 191 }).notNull(),
  kind: varchar("kind", { length: 32 }).notNull(),
  subject: varchar("subject", { length: 300 }),
  status: mysqlEnum("status", ["stub", "sent", "failed"]).notNull(),
  error: varchar("error", { length: 500 }),
  createdAt: now(),
}, (t) => [index("messages_order").on(t.orderId)]);

export const rateLimits = mysqlTable("rate_limits", {
  rlKey: varchar("rl_key", { length: 191 }).primaryKey(),
  count: int("count").notNull().default(0),
  expiresAt: datetime("expires_at", { mode: "date" }).notNull(),
});

export const alerts = mysqlTable("alerts", {
  id: bigint("id", { mode: "number", unsigned: true }).autoincrement().primaryKey(),
  kind: varchar("kind", { length: 48 }).notNull(),
  message: varchar("message", { length: 1000 }).notNull(),
  dedupeKey: varchar("dedupe_key", { length: 191 }),
  createdAt: now(),
}, (t) => [uniqueIndex("alerts_dedupe").on(t.dedupeKey)]);
