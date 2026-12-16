import { checkNameLocal, cleanName } from "@/domain/names";
import { llmNameCheck } from "./ai/name-check";

export type GateResult = { ok: true; name: string; spoken: string } | { ok: false; reason: "shape" | "profanity" | "not_a_name" };

/** Every typed name (and its phonetic spelling) passes here before anything is spoken. */
export async function gateName(rawName: string, rawSpoken?: string | null): Promise<GateResult> {
  const n = checkNameLocal(rawName);
  if (!n.ok) return { ok: false, reason: n.reason };
  let spoken = n.name;
  if (rawSpoken && rawSpoken.trim()) {
    const s = checkNameLocal(rawSpoken);
    if (!s.ok) return { ok: false, reason: s.reason };
    spoken = cleanName(rawSpoken);
  }
  const llm = await llmNameCheck(n.name, spoken);
  if (!llm.ok) return { ok: false, reason: "not_a_name" };
  return { ok: true, name: n.name, spoken };
}
