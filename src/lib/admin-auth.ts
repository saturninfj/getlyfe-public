import { cookies } from "next/headers";
import { createHmac } from "crypto";

/** Comma-separated lowercase EVM addresses allowed to sign into /admin. */
const ADMIN_ADDRESSES = (process.env.ADMIN_ADDRESSES ?? "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "";
const ADMIN_SECRET = process.env.ADMIN_SESSION_SECRET ?? "";

export const ADMIN_COOKIE = "getlyfe.admin";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24h

export function isAdminAddress(address: string | null | undefined): boolean {
  if (!address) return false;
  return ADMIN_ADDRESSES.includes(address.toLowerCase());
}

export function isAdminPassword(pw: string | null | undefined): boolean {
  if (!pw || !ADMIN_PASSWORD) return false;
  // Constant-time compare — avoid timing leak. Use HMAC of both with the
  // secret so attacker can't probe individual chars even with timing.
  const a = sign(pw);
  const b = sign(ADMIN_PASSWORD);
  return a === b;
}

/** HMAC-SHA256 hex of payload + ADMIN_SECRET. Used for the session cookie. */
function sign(payload: string): string {
  return createHmac("sha256", ADMIN_SECRET || "no-secret-configured")
    .update(payload)
    .digest("hex");
}

/** Cookie value format: <expiresAtMs>.<addressLower>.<hmac> */
export function makeSessionToken(address: string): string {
  const exp = Date.now() + SESSION_TTL_MS;
  const lower = address.toLowerCase();
  const payload = `${exp}.${lower}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(
  token: string | undefined
): { address: string } | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [expStr, addr, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return null;
  const expected = sign(`${expStr}.${addr}`);
  if (sig !== expected) return null;
  if (!isAdminAddress(addr)) return null;
  return { address: addr };
}

/** Read the admin session from the request cookies (server component). */
export async function readAdminSession(): Promise<{ address: string } | null> {
  const jar = await cookies();
  return verifySessionToken(jar.get(ADMIN_COOKIE)?.value);
}

export function adminConfigured(): boolean {
  return ADMIN_ADDRESSES.length > 0 && !!ADMIN_PASSWORD && !!ADMIN_SECRET;
}

export { ADMIN_ADDRESSES, SESSION_TTL_MS };
