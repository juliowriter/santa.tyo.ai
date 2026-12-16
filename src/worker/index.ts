/**
 * Santa worker: one process, two lanes.
 *  - render lane: render.kid / render.upgrade (CPU + Replicate), RENDER_CONCURRENCY at a time
 *  - light lane: uploads, Bunny checks, emails, watchdogs (4 at a time)
 * Jobs are claimed from MariaDB with SELECT … FOR UPDATE SKIP LOCKED; polls every 3 s.
 */
import { claim, recoverStuck, registeredTypes, runJob, setOnFailed } from "./queue";
import { schedule } from "./scheduler";
import "./handlers";
import { raiseAlert } from "@/server/alerts";

const RENDER_TYPES = ["render.kid", "render.upgrade"];
const RENDER_SLOTS = Math.max(1, Number(process.env.RENDER_CONCURRENCY || 2));
const LIGHT_SLOTS = 4;
const POLL_MS = 3000;

let stopping = false;
const running = { render: 0, light: 0 };

setOnFailed((type, payload) => {
  void raiseAlert("job_failed", `Job ${type} failed permanently: ${JSON.stringify(payload).slice(0, 300)}`);
});

async function fill(lane: "render" | "light", slots: number, types: string[]) {
  const free = slots - running[lane];
  if (free <= 0 || stopping) return;
  const jobs = await claim(free, types);
  for (const job of jobs) {
    running[lane]++;
    void runJob(job).finally(() => running[lane]--);
  }
}

async function loop() {
  const light = registeredTypes().filter((t) => !RENDER_TYPES.includes(t));
  while (!stopping) {
    try {
      await schedule();
      await fill("render", RENDER_SLOTS, RENDER_TYPES);
      await fill("light", LIGHT_SLOTS, light);
      await recoverStuck();
    } catch (err) {
      console.error("[worker] loop error", err);
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

function stop() {
  stopping = true;
  // let running jobs finish (PM2 kill_timeout 30 s); anything cut off is reclaimed via locked_until
  const wait = setInterval(() => {
    if (running.render + running.light === 0) process.exit(0);
  }, 500);
  setTimeout(() => process.exit(0), 28_000).unref();
  void wait;
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
console.log(`[worker] started (render slots ${RENDER_SLOTS})`);
void loop();
