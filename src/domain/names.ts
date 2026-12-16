/**
 * Name rules (run before anything is spoken):
 * 1. letters (accents ok), spaces, hyphen, apostrophe; 1–30 chars
 * 2. profanity / slur lists in EN, PT, ES incl. spaced + leetspeak forms
 * 3. (server) LLM check "is this plausibly a first name?"
 */

// Latin letters only (accents ok): the gold handwriting font in the book only covers Latin.
const NAME_RE = /^\p{Script=Latin}[\p{Script=Latin}\p{M} '\u2019-]{0,29}$/u;

/** Display form: trimmed, single spaces, first letter of each part upper-cased (keeps the rest as typed). */
export function cleanName(raw: string): string {
  const s = raw.normalize("NFC").replace(/\s+/g, " ").trim();
  return s.replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase());
}

export function isValidNameShape(name: string): boolean {
  return NAME_RE.test(name) && name.length <= 30;
}

/** Cache key for pronunciation: same spoken text => same audio/clip (per Santa + language). */
export function pronKey(spoken: string): string {
  return spoken
    .normalize("NFC")
    .toLocaleLowerCase()
    .replace(/[’']/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** Filesystem-safe version of the pron key (stable, readable when possible). */
export function pronSlug(key: string): string {
  const ascii = key.normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  // keep accents distinct (Sofia vs Sofía may be pronounced differently) with a short hash suffix
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return `${ascii || "n"}-${h.toString(36)}`;
}

// Short, conservative lists; the LLM check catches the rest.
const BAD = [
  // en
  "fuck", "shit", "bitch", "cunt", "cock", "pussy", "asshole", "bastard", "whore", "slut", "fag", "faggot", "nigger", "nigga",
  "retard", "rape", "porn", "sex", "nazi", "hitler", "penis", "vagina", "boob", "tits", "anal", "cum", "jizz", "wank", "twat",
  // pt
  "porra", "caralho", "merda", "puta", "puto", "buceta", "boceta", "cacete", "foda", "foder", "fodase", "viado", "veado", "bosta",
  "piroca", "pica", "rola", "xoxota", "cu", "arrombado", "corno", "otario", "babaca", "vagabunda", "safado", "macaco",
  // es
  "mierda", "puta", "pendejo", "cabron", "cabrón", "verga", "coño", "culo", "joder", "chingar", "chingada", "pinche", "marica",
  "maricon", "maricón", "zorra", "polla", "huevon", "boludo", "culero", "mamon",
];
const BAD_SET = new Set(BAD.map((w) => w.normalize("NFD").replace(/\p{M}/gu, "")));

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i" };

/** Rough profanity check: whole words, words glued together, spaced-out letters and leetspeak. */
export function hasProfanity(text: string): boolean {
  const base = text
    .toLocaleLowerCase()
    .replace(/[013457@$!]/g, (c) => LEET[c] ?? c)
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
  const words = base.split(/[^a-z]+/).filter(Boolean);
  if (words.some((w) => BAD_SET.has(w))) return true;
  const squashed = base.replace(/[^a-z]/g, "");
  // substring match only for longer words (avoid "Cuca", "Rolando", "Picasso" style false positives)
  for (const w of BAD_SET) if (w.length >= 5 && squashed.includes(w)) return true;
  // repeated letters ("fuuuck", "f u u c k"): compare whole words / the squashed text with runs collapsed
  const dd = (s: string) => s.replace(/(.)\1+/g, "$1");
  const bad = new Set(Array.from(BAD_SET).map(dd));
  if (words.some((w) => bad.has(dd(w))) || bad.has(dd(squashed))) return true;
  return false;
}

export type NameCheck = { ok: true; name: string } | { ok: false; reason: "shape" | "profanity" };

export function checkNameLocal(raw: string): NameCheck {
  const name = cleanName(raw);
  if (!isValidNameShape(name)) return { ok: false, reason: "shape" };
  if (hasProfanity(name)) return { ok: false, reason: "profanity" };
  return { ok: true, name };
}
