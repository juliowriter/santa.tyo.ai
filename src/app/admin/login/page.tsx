import type { Metadata } from "next";
import { sendEmail } from "@/server/messaging/email";
import { adminLink, isAdminEmail } from "@/server/admin";
import { hit } from "@/server/rate-limit";
import { clientIp } from "@/server/geo";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

async function sendLink(form: FormData) {
  "use server";
  const email = String(form.get("email") || "").trim().toLowerCase();
  if (!(await hit(`adminlogin:${await clientIp()}`, 5, 3600))) return;
  if (!isAdminEmail(email)) return; // same response either way
  await sendEmail(email, "Santa admin login", `<p><a href="${adminLink(email)}">Log in to Santa admin</a> (valid 15 minutes)</p>`, { kind: "admin_login", force: true });
}

export default function Login() {
  return (
    <main className="mx-auto max-w-sm px-4 pt-20">
      <form action={sendLink} className="parchment space-y-3 p-6">
        <h1 className="font-display text-2xl">Admin</h1>
        <input name="email" type="email" required className="field" placeholder="email" />
        <button className="btn-wax w-full">Email me a login link</button>
        <p className="text-sm text-ink-soft">If the address is an admin, a link is on its way.</p>
      </form>
    </main>
  );
}
