import { NextResponse } from "next/server";
import { getSessionCookieConfig } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/auth/logout
 * Clears the signed session cookie.
 */
export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(getSessionCookieConfig("", 0));
  return res;
}
