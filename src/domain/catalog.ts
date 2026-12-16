import script from "../../content/script.json";

export const SANTAS = ["white", "black", "latino", "asian"] as const;
export type Santa = (typeof SANTAS)[number];

export const LANGS = ["en", "pt", "es"] as const;
export type Lang = (typeof LANGS)[number];

export const GENDERS = ["m", "f"] as const;
export type Gender = (typeof GENDERS)[number];

type AchievementDef = { label: Record<Lang, string> } & Record<string, unknown>;
const ach = script.achievements as unknown as Record<string, AchievementDef | string>;

/** Achievement keys in display order ("wonderful" is the default). */
export const ACHIEVEMENTS = Object.keys(ach).filter((k) => !k.startsWith("_"));
export type Achievement = string;

export const isSanta = (v: unknown): v is Santa => typeof v === "string" && (SANTAS as readonly string[]).includes(v);

/** Santas whose base clips are rendered and offered to buyers (env SANTAS_ENABLED, e.g. "white,black"). */
export function enabledSantas(): Santa[] {
  const list = (process.env.SANTAS_ENABLED || "white").split(",").map((s) => s.trim()).filter(isSanta);
  return list.length ? list : ["white"];
}
export const isLang = (v: unknown): v is Lang => typeof v === "string" && (LANGS as readonly string[]).includes(v);
export const isGender = (v: unknown): v is Gender => v === "m" || v === "f";
export const isAchievement = (v: unknown): v is Achievement => typeof v === "string" && ACHIEVEMENTS.includes(v);

export function achievementLabel(key: Achievement, lang: Lang): string {
  const a = ach[key];
  return typeof a === "object" ? a.label[lang] : key;
}

/** Pre-rendered clip key for an achievement: gendered languages need m/f variants. */
export function achievementClipKey(key: Achievement, lang: Lang, gender: Gender): string {
  const a = ach[key] as Record<string, unknown>;
  if (typeof a[lang] === "string") return `ach_${key}`;
  return `ach_${key}_${gender}`;
}

/** Languages where Santa's lines change with the child's gender (the form asks boy/girl only there). */
export const langNeedsGender = (lang: Lang) => lang !== "en";

/** The per-order name line, e.g. "Sofia! <#0.3#> Yes, you, Sofia! <#1.2#> Merry Christmas, Sofia!" */
export function nameLine(lang: Lang, spoken: string): string {
  const tpl = (script.name_clip as Record<string, string>)[lang];
  return tpl.replaceAll("{NAME}", spoken);
}

export const VOICE = script.voice as {
  model: string;
  voice_id: string;
  emotion: string;
  language_boost: Record<Lang, string>;
};

/** Order of the assembled video. "nameA"/"nameB" come from the per-order name clip. */
export const TIMELINE = ["s1_intro", "nameA", "s3_book", "book", "achievement", "s67_proud_sleigh", "nameB", "s9_hoho", "endcard"] as const;
