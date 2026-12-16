import { headers } from "next/headers";

/**
 * The app answers on several hosts (prod: santa.tyo.ai + noel.tyo.ai for Brazil).
 * APP_URL is the canonical origin; APP_HOSTS lists the extra hosts we serve.
 * Links we build (Stripe return, emails, share links) stay on the host the buyer used.
 */
const canonical = () => (process.env.APP_URL || "https://santa.tyo.ai").replace(/\/$/, "");
export const canonicalHost = () => new URL(canonical()).host;

export function siteHosts(): string[] {
  const extra = (process.env.APP_HOSTS || "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  return [canonicalHost(), ...extra.filter((h) => h !== canonicalHost())];
}

/** https://<host> when the host is one of ours, otherwise the canonical origin (never trust arbitrary Host headers). */
export function originFor(host: string | null | undefined): string {
  const h = (host || "").toLowerCase().split(":")[0];
  return h && siteHosts().includes(h) ? `https://${h}` : canonical();
}

/** Origin of the current request (server components / route handlers). */
export async function requestOrigin(): Promise<string> {
  const h = await headers();
  return originFor(h.get("x-forwarded-host") || h.get("host"));
}

/** Host printed on the video's end card: Portuguese videos show the Brazil domain when we have one. */
export function endCardHost(lang: string): string {
  const hosts = siteHosts();
  const br = hosts.find((h) => h.startsWith("noel."));
  const h = lang === "pt" && br ? br : canonicalHost();
  return h.replace(/^dev-/, "");
}
