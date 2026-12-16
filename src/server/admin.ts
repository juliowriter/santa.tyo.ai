import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { sign, verify } from "./ids";

export const ADMIN_COOKIE = "sc_admin";
export const adminEmails = () => (process.env.ADMIN_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
export const isAdminEmail = (e: string) => adminEmails().includes(e.trim().toLowerCase());

export const adminLink = (email: string) => `${process.env.APP_URL}/admin/auth?e=${encodeURIComponent(email)}&t=${sign(`admin-login:${email}`, 15 * 60)}`;
export const sessionValue = (email: string) => `${email}|${sign(`admin:${email}`, 7 * 86400)}`;

export async function currentAdmin(): Promise<string | null> {
  const v = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!v) return null;
  const [email, token] = v.split("|");
  return email && isAdminEmail(email) && verify(`admin:${email}`, token) ? email : null;
}

/** Pages: unknown visitors get a 404 (the admin area isn't advertised). */
export async function requireAdmin(): Promise<string> {
  const a = await currentAdmin();
  if (!a) notFound();
  return a;
}
