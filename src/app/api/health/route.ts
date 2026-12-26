import { isAuthEnabled } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/health
 * Lightweight server check for reviewers & deployments (never exposes secrets).
 */
export async function GET() {
  return Response.json({
    ok: true,
    falKeyConfigured: Boolean(process.env.FAL_KEY?.trim()),
    authEnabled: isAuthEnabled(),
    nodeVersion: process.version,
  });
}
