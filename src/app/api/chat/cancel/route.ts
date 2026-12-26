import { NextRequest } from "next/server";
import { isRequestAuthorized } from "@/lib/auth";
import { getFalClient, serializeSnapshot } from "@/lib/fal";
import type { CancelRequestBody } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/chat/cancel
 * Explicitly cancels server-side execution of an active fal Agent response.
 * Aborting fetch or closing a stream alone does NOT stop execution on fal servers.
 */
export async function POST(req: NextRequest) {
  if (!isRequestAuthorized(req)) {
    return Response.json(
      { error: "Unauthorized. Please sign in first." },
      { status: 401 }
    );
  }

  let body: CancelRequestBody;
  try {
    body = (await req.json()) as CancelRequestBody;
  } catch {
    return Response.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  if (!body.responseId?.trim()) {
    return Response.json({ error: "responseId is required." }, { status: 400 });
  }

  let client: ReturnType<typeof getFalClient>;
  try {
    client = getFalClient();
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "FAL_KEY is not configured." },
      { status: 500 }
    );
  }

  try {
    const cancelled = await client.agent.responses.cancel(body.responseId.trim());
    return Response.json({ ok: true, snapshot: serializeSnapshot(cancelled) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to cancel generation.";
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
