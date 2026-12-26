import crypto from "crypto";
import type { NextRequest } from "next/server";

export const SESSION_COOKIE_NAME = "scriptshot_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

/**
 * Auth is enabled whenever DEMO_USERNAME and DEMO_PASSWORD are set in the
 * server environment (always recommended for deployed live links).
 * When both are unset locally, dev mode stays open unless configured.
 */
export function isAuthEnabled(): boolean {
  return Boolean(
    process.env.DEMO_USERNAME?.trim() && process.env.DEMO_PASSWORD?.trim()
  );
}

function getSigningSecret(): string {
  // Prefer an explicit SESSION_SECRET; fall back to an HMAC derived from
  // server-side credentials so tokens stay deterministic across restarts.
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit) return explicit;
  const fallbackMaterial = `${process.env.DEMO_USERNAME ?? ""}:${process.env.DEMO_PASSWORD ?? ""}:${process.env.FAL_KEY ?? "local"}`;
  return crypto.createHash("sha256").update(fallbackMaterial).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies a login ID and password against server-side env vars using
 * constant-time comparison to avoid timing attacks.
 */
export function verifyCredentials(username: string, password: string): boolean {
  const expectedUser = process.env.DEMO_USERNAME?.trim() ?? "";
  const expectedPass = process.env.DEMO_PASSWORD?.trim() ?? "";
  if (!expectedUser || !expectedPass) return false;

  const userOk = safeEqual(username.trim(), expectedUser);
  const passOk = safeEqual(password, expectedPass);
  return userOk && passOk;
}

/**
 * Creates an HMAC-signed session token: `<base64url(payload)>.<signature>`.
 */
export function createSessionToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: username,
      exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
    })
  ).toString("base64url");

  const signature = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");

  return `${payload}.${signature}`;
}

/**
 * Verifies an HMAC-signed session token and returns the username if valid.
 */
export function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payload, signature] = parts;
  if (!payload || !signature) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");

  if (!safeEqual(signature, expectedSig)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { sub?: string; exp?: number };

    if (!decoded.sub || typeof decoded.exp !== "number") return null;
    if (Date.now() > decoded.exp) return null;
    return decoded.sub;
  } catch {
    return null;
  }
}

/**
 * Returns true if the request is allowed to access protected API routes.
 */
export function isRequestAuthorized(req: NextRequest): boolean {
  if (!isAuthEnabled()) return true;
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return Boolean(verifySessionToken(token));
}

export function getSessionCookieConfig(value: string, maxAge = SESSION_MAX_AGE_SECONDS) {
  return {
    name: SESSION_COOKIE_NAME,
    value,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}
