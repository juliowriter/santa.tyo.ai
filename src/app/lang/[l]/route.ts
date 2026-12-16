import { requestOrigin } from "@/server/site";
import { NextResponse } from "next/server";
import { LOCALE_COOKIE, LOCALES } from "@/i18n/locales";

export async function GET(req: Request, ctx: { params: Promise<{ l: string }> }) {
  const { l } = await ctx.params;
  const url = new URL(req.url);
  const back = url.searchParams.get("next") || "/";
  const res = NextResponse.redirect(new URL(back.startsWith("/") ? back : "/", await requestOrigin()));
  if ((LOCALES as readonly string[]).includes(l)) res.cookies.set(LOCALE_COOKIE, l, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return res;
}
