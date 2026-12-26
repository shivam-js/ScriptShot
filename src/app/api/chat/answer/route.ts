import { NextRequest } from "next/server";
import { isAgentStopped } from "@fal-ai/client";
import { isRequestAuthorized } from "@/lib/auth";
import { createNdjsonStream, getFalClient, serializeSnapshot } from "@/lib/fal";
import type { AnswerRequestBody } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/chat/answer
 * Submits a user's answer or approval decision for a pending_inputs request,
 * then streams resumed snapshots for the same response until it stops again.
 */
export async function POST(req: NextRequest) {
  if (!isRequestAuthorized(req)) {
    return Response.json(
      { error: "Unauthorized. Please sign in first." },
      { status: 401 }
    );
  }

  let body: AnswerRequestBody;
  try {
    body = (await req.json()) as AnswerRequestBody;
  } catch {
    return Response.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  if (!body.responseId || !body.inputRequestId || !body.answer) {
    return Response.json(
      { error: "responseId, inputRequestId, and answer are required." },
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

  return createNdjsonStream(async (emit) => {
    const answered = await client.agent.responses.answer(
      body.responseId,
      {
        input_request_id: body.inputRequestId,
        answer: body.answer,
      },
      { signal: req.signal }
    );

    emit({ type: "snapshot", snapshot: serializeSnapshot(answered) });

    // If the response resumed running, stream snapshots until terminal / waiting_for_input.
    if (!isAgentStopped(answered)) {
      const resumedStream = client.agent.responses.stream(body.responseId, {
        signal: req.signal,
      });

      for await (const snapshot of resumedStream) {
        emit({ type: "snapshot", snapshot: serializeSnapshot(snapshot) });
      }
    }
  }, req.signal);
}
