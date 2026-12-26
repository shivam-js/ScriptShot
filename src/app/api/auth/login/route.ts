import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieConfig,
  isAuthEnabled,
  verifyCredentials,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/auth/login
 * Validates DEMO_USERNAME / DEMO_PASSWORD on the server and sets an HTTP-only
 * signed session cookie so the hosted live link and FAL_KEY stay protected.
 */
export async function POST(req: NextRequest) {
  if (!isAuthEnabled()) {
    return NextResponse.json({
      ok: true,
      authRequired: false,
      username: "local-dev",
    });
  }

  let body: { username?: string; password?: string };
  try {
    body = (await req.json()) as { username?: string; password?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const username = body.username ?? "";
  const password = body.password ?? "";

  if (!username.trim() || !password) {
    return NextResponse.json(
      { error: "Please enter both your login ID and password." },
      { status: 400 }
    );
  }

  if (!verifyCredentials(username, password)) {
    return NextResponse.json(
      { error: "Invalid login ID or password." },
      { status: 401 }
    );
  }

  const token = createSessionToken(username.trim());
  const res = NextResponse.json({
    ok: true,
    authRequired: true,
    username: username.trim(),
  });
  res.cookies.set(getSessionCookieConfig(token));
  return res;
}
