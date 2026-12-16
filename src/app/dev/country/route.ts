import { requestOrigin } from "@/server/site";
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { countryFromHeader, editionForCountry } from "@/domain/geo";
import { COUNTRY_COOKIE, visitorCountry } from "@/server/geo";

export const dynamic = "force-dynamic";

/**
 * DEV ONLY (404 elsewhere): see what country/price we detect, or pose as a country.
 *   /dev/country          → JSON { cfCountry, tzCookie, devOverride, country, edition }
 *   /dev/country?c=BR     → pose as Brazil (R$), ?c=US → USD, ?c=clear → back to real detection
 */
export async function GET(req: Request) {
  if (process.env.APP_ENV !== "dev") return new Response("not found", { status: 404 });
  const url = new URL(req.url);
  const c = url.searchParams.get("c")?.toUpperCase();
  if (c) {
    const res = NextResponse.redirect(new URL("/", await requestOrigin()));
    if (c === "CLEAR") res.cookies.delete("sc_dev_country");
    else if (/^[A-Z]{2}$/.test(c)) res.cookies.set("sc_dev_country", c, { path: "/", maxAge: 86400 * 30, sameSite: "lax" });
    return res;
  }
  const jar = await cookies();
  const country = await visitorCountry();
  return Response.json(
    {
      cfCountry: countryFromHeader((await headers()).get("cf-ipcountry")),
      tzCookie: jar.get(COUNTRY_COOKIE)?.value ?? null,
      devOverride: jar.get("sc_dev_country")?.value ?? null,
      country,
      edition: editionForCountry(country),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
