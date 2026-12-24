import { NextRequest } from "next/server";
import type { AgentInputContent } from "@fal-ai/client";
import { createNdjsonStream, getFalClient, serializeSnapshot } from "@/lib/fal";
import type { ChatRequestBody } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/chat
 * Starts a fal Agent run and streams complete response snapshots as NDJSON.
 * IMPORTANT: Each snapshot REPLACES the previous UI state — never append output_text.
 */
export async function POST(req: NextRequest) {
  let body: ChatRequestBody;
  try {
    body = (await req.json()) as ChatRequestBody;
  } catch {
    return Response.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const trimmedInput = body.input?.trim() ?? "";
  const attachments = Array.isArray(body.attachments) ? body.attachments : [];
  const refineArtifactId = body.refineArtifactId?.trim();

  if (!trimmedInput && attachments.length === 0 && !refineArtifactId) {
    return Response.json(
      { error: "Please enter a prompt or attach a reference file." },
      { status: 400 }
    );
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

  // Build structured multimodal input when attachments or a refinement artifact exist.
  const hasRichInput = attachments.length > 0 || Boolean(refineArtifactId);
  const content: AgentInputContent[] = [];

  if (refineArtifactId) {
    content.push({
      type: "fal.input_artifact",
      artifact_id: refineArtifactId,
      revision: 1,
    });
  }

  for (const att of attachments) {
    if (!att.url) continue;
    if (att.kind === "image") {
      content.push({
        type: "input_image",
        image_url: att.url,
      });
    } else {
      content.push({
        type: "input_file",
        file_url: att.url,
        ...(att.mimeType ? { mime_type: att.mimeType } : {}),
      });
    }
  }

  if (trimmedInput) {
    content.push({
      type: "input_text",
      text: trimmedInput,
    });
  }

  const requestInput = hasRichInput
    ? ([{ role: "user", content }] as [{ role: "user"; content: AgentInputContent[] }])
    : trimmedInput;

  return createNdjsonStream(async (emit) => {
    const stream = client.agent.stream(
      {
        input: requestInput,
        ...(body.conversationId ? { conversation: body.conversationId } : {}),
        fal: { on_ambiguity: "ask" },
      },
      {
        // Note: aborting this signal stops local stream observation only.
        // True server cancellation MUST call POST /api/chat/cancel.
        signal: req.signal,
      }
    );

    for await (const snapshot of stream) {
      emit({ type: "snapshot", snapshot: serializeSnapshot(snapshot) });
    }
  }, req.signal);
}
