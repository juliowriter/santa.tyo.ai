import { cookies, headers } from "next/headers";
import { countryFromHeader, editionForCountry } from "@/domain/geo";
import type { Edition } from "@/domain/pricing";

export const COUNTRY_COOKIE = "sc_country";
const DEV_COUNTRY_COOKIE = "sc_dev_country"; // dev/QA only (APP_ENV=dev): pose as Brazil

/** Visitor country: Cloudflare header first (nginx passes it only from Cloudflare IPs), then the time-zone cookie. */
export async function visitorCountry(): Promise<string | null> {
  if (process.env.APP_ENV === "dev") {
    const dev = (await cookies()).get(DEV_COUNTRY_COOKIE)?.value;
    if (dev && /^[A-Z]{2}$/.test(dev)) return dev;
  }
  const cf = countryFromHeader((await headers()).get("cf-ipcountry"));
  if (cf) return cf;
  const c = (await cookies()).get(COUNTRY_COOKIE)?.value;
  return c && /^[A-Z]{2}$/.test(c) ? c : null;
}

export const visitorEdition = async (): Promise<Edition> => editionForCountry(await visitorCountry());

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "0.0.0.0";
}
