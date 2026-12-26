import { NextRequest, NextResponse } from "next/server";
import { isAuthEnabled, SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/auth/session
 * Returns whether login is required and whether the current browser is signed in.
 */
export async function GET(req: NextRequest) {
  if (!isAuthEnabled()) {
    return NextResponse.json({
      authenticated: true,
      authRequired: false,
      username: null,
    });
  }

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const username = verifySessionToken(token);

  return NextResponse.json({
    authenticated: Boolean(username),
    authRequired: true,
    username,
  });
}
