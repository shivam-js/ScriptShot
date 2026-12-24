export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/health
 * Lightweight server check for reviewers & deployments (never exposes FAL_KEY).
 */
export async function GET() {
  return Response.json({
    ok: true,
    falKeyConfigured: Boolean(process.env.FAL_KEY?.trim()),
    nodeVersion: process.version,
  });
}
