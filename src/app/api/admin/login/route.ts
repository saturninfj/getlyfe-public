import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  SESSION_TTL_MS,
  adminConfigured,
  isAdminAddress,
  isAdminPassword,
  makeSessionToken,
} from "@/lib/admin-auth";
import { limit, tooMany } from "@/lib/ratelimit";

export const runtime = "nodejs";

type Body = { address?: string; password?: string };

export async function POST(req: Request) {
  // Tight brute-force gate: 5 attempts per IP / per address every 5 minutes.
  const ipRl = await limit("admin-login", req);
  if (!ipRl.ok) return tooMany(ipRl.retryAfter);

  if (!adminConfigured()) {
    return NextResponse.json(
      { error: "Admin not configured. Set ADMIN_ADDRESSES, ADMIN_PASSWORD, ADMIN_SESSION_SECRET env." },
      { status: 503 }
    );
  }
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }
  const { address, password } = body;
  const addrRl = await limit("admin-login", req, address ?? "anon");
  if (!addrRl.ok) return tooMany(addrRl.retryAfter);
  if (!isAdminAddress(address)) {
    return NextResponse.json({ error: "Address not authorized" }, { status: 401 });
  }
  if (!isAdminPassword(password)) {
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }
  const token = makeSessionToken(address!);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/admin",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
  return res;
}
