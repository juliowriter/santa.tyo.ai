import type { Edition } from "./pricing";

/** Country decides the price (edition); language is separate. Brazil → BRL, everyone else → USD. */
export const editionForCountry = (iso2: string | null | undefined): Edition => ((iso2 ?? "").toUpperCase() === "BR" ? "br" : "us");

/** Cloudflare CF-IPCountry: "XX" unknown, "T1" Tor → no answer. */
export function countryFromHeader(v: string | null | undefined): string | null {
  const c = (v ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) && c !== "XX" && c !== "T1" ? c : null;
}

/** Fallback when Cloudflare isn't in front: Brazil's time zones. */
const BR_ZONES = new Set([
  "America/Sao_Paulo", "America/Fortaleza", "America/Recife", "America/Bahia", "America/Belem", "America/Maceio", "America/Araguaina",
  "America/Santarem", "America/Manaus", "America/Cuiaba", "America/Campo_Grande", "America/Porto_Velho", "America/Boa_Vista",
  "America/Rio_Branco", "America/Eirunepe", "America/Noronha", "Brazil/East", "Brazil/West", "Brazil/Acre", "Brazil/DeNoronha",
]);
export const countryFromTimezone = (tz: string | null | undefined): string | null => (tz && BR_ZONES.has(tz) ? "BR" : tz ? "ZZ" : null);
