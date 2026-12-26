import { NextRequest } from "next/server";
import { isRequestAuthorized } from "@/lib/auth";
import { getFalClient } from "@/lib/fal";
import type { ConversationDetailResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/conversations/[id]
 * Retrieves conversation metadata, persisted items, and billed generation cost summary.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isRequestAuthorized(req)) {
    return Response.json(
      { error: "Unauthorized. Please sign in first." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  if (!id?.trim()) {
    return Response.json({ error: "Conversation ID is required." }, { status: 400 });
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
    const [conversation, itemsPage, summaryResult] = await Promise.all([
      client.agent.conversations.retrieve(id),
      client.agent.conversations.items.list(id, { limit: 100 }),
      client.agent.conversations.generationSummary(id).catch(() => null),
    ]);

    const payload: ConversationDetailResponse = {
      id: conversation.id,
      title: conversation.title,
      items: itemsPage.data ?? [],
      generationSummary: summaryResult,
    };

    return Response.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load conversation.";
    const status =
      typeof err === "object" && err !== null && "status" in err
        ? Number((err as { status?: unknown }).status) || 500
        : 500;
    return Response.json({ error: message }, { status });
  }
}
