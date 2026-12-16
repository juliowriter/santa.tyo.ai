import { NextResponse } from "next/server";
import { ADMIN_COOKIE, isAdminEmail, sessionValue } from "@/server/admin";
import { verify } from "@/server/ids";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const email = (u.searchParams.get("e") || "").toLowerCase();
  const base = process.env.APP_URL || u.origin;
  if (!isAdminEmail(email) || !verify(`admin-login:${email}`, u.searchParams.get("t"))) return NextResponse.redirect(new URL("/admin/login", base));
  const res = NextResponse.redirect(new URL("/admin", base));
  res.cookies.set(ADMIN_COOKIE, sessionValue(email), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 7 * 86400 });
  return res;
}
