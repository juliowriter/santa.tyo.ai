import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** URL-safe unguessable id (public order / video links). 16 chars of base64url = 96 bits. */
export const newPublicId = (len = 16) => randomBytes(Math.ceil((len * 3) / 4)).toString("base64url").slice(0, len);
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function secret() {
  const s = process.env.LINK_SECRET;
  if (!s) throw new Error("LINK_SECRET missing");
  return s;
}

/** HMAC-signed token "<payload>.<exp>.<sig>" for media URLs and admin sessions. */
export function sign(payload: string, ttlSec: number): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const sig = createHmac("sha256", secret()).update(`${payload}.${exp}`).digest("base64url").slice(0, 32);
  return `${exp}.${sig}`;
}

export function verify(payload: string, token: string | null | undefined): boolean {
  if (!token) return false;
  const [expS, sig] = token.split(".");
  const exp = Number(expS);
  if (!exp || exp < Date.now() / 1000 || !sig) return false;
  const want = createHmac("sha256", secret()).update(`${payload}.${exp}`).digest("base64url").slice(0, 32);
  return safeEqual(sig, want);
}
