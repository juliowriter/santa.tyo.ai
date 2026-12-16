import Anthropic from "@anthropic-ai/sdk";
import { pool } from "../db";

let client: Anthropic | null = null;
const ai = () => (client ??= new Anthropic({ timeout: 15_000, maxRetries: 1 }));

const SYSTEM = `You check text that parents type into a personalized video where Santa Claus speaks a child's first name out loud to a young child.
Reply with JSON only: {"ok": true|false, "reason": "<short reason>"}.
ok=true only if the text is plausibly a child's first name or nickname (in any language or culture), optionally with a second name, or a phonetic spelling of one (e.g. "Ta-EES", "Mee-gel").
ok=false for: insults, profanity or slurs in any language (including disguised spellings), sexual, violent or drug words, jokes or phrases, brands, celebrities, politicians, fictional or copyrighted characters, words that are clearly not names, or anything embarrassing for a child to hear Santa say.`;

/**
 * LLM check after the local rules. Fails OPEN on API errors (the local profanity rules already ran,
 * and blocking every preview because an API is down is worse); every failure is logged.
 */
export async function llmNameCheck(name: string, spoken: string): Promise<{ ok: boolean; reason: string }> {
  if (!process.env.ANTHROPIC_API_KEY) return { ok: true, reason: "no key" };
  try {
    const msg = await ai().messages.create({
      model: process.env.AI_MODEL_FAST || "claude-haiku-5-5",
      max_tokens: 60,
      system: SYSTEM,
      messages: [{ role: "user", content: JSON.stringify({ name, spoken_as: spoken }) }],
    });
    const text = msg.content.map((c) => (c.type === "text" ? c.text : "")).join("");
    const m = text.match(/\{[\s\S]*\}/);
    const parsed = m ? (JSON.parse(m[0]) as { ok?: boolean; reason?: string }) : null;
    await log("ok");
    if (!parsed || typeof parsed.ok !== "boolean") return { ok: true, reason: "unparsed" };
    return { ok: parsed.ok, reason: String(parsed.reason ?? "") };
  } catch (e) {
    await log("error", e instanceof Error ? e.message : String(e));
    return { ok: true, reason: "check unavailable" };
  }
}

async function log(status: string, error?: string) {
  await pool
    .query("INSERT INTO api_calls (provider, model, purpose, status, cost_usd, error) VALUES ('anthropic',?, 'name_check', ?, 0.0005, ?)", [
      process.env.AI_MODEL_FAST || "claude-haiku-5-5", status, error?.slice(0, 500) ?? null,
    ])
    .catch(() => {});
}
