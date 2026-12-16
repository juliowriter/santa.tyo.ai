/**
 * One simple video per kid. First kid full price, each extra kid cheaper (each extra kid = its own video).
 * Edition = country (Brazil pays BRL, everyone else USD); language is separate.
 */
export type Edition = "us" | "br";

export const PRICES: Record<Edition, { currency: "usd" | "brl"; first: number; extra: number }> = {
  us: { currency: "usd", first: 299, extra: 199 },
  br: { currency: "brl", first: 1990, extra: 990 },
};

export const MAX_KIDS = 6;

export function priceFor(edition: Edition, kids: number) {
  const p = PRICES[edition];
  const n = Math.max(1, Math.min(MAX_KIDS, Math.floor(kids)));
  return { currency: p.currency, amount: p.first + (n - 1) * p.extra, kids: n };
}

export function formatMoney(cents: number, currency: "usd" | "brl"): string {
  if (currency === "brl") return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
  return `$${(cents / 100).toFixed(2)}`;
}
