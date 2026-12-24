import { createFalClient, type AgentResponseView } from "@fal-ai/client";
import type { SerializedAgentSnapshot } from "./types";

/**
 * Returns a server-only fal client authenticated with FAL_KEY.
 * Keeping this inside a helper (instead of creating at module import time)
 * allows `next build` to succeed even when FAL_KEY is not set in CI/build envs.
 */
export function getFalClient() {
  const credentials = process.env.FAL_KEY?.trim();

  if (!credentials) {
    throw new Error(
      "FAL_KEY is not configured on the server. Copy .env.example to .env.local and add a fal API key with the AGENT permission preset."
    );
  }

  return createFalClient({ credentials });
}

/**
 * Converts an SDK AgentResponseView into a plain JSON-serializable snapshot.
 * Why? Derived fields like `output_text`, `artifacts`, and `pending_inputs`
 * can be getters on the SDK object, so spreading `{ ...view }` alone could
 * omit them when sending NDJSON over HTTP.
 */
export function serializeSnapshot(view: AgentResponseView): SerializedAgentSnapshot {
  return {
    id: view.id,
    status: view.status,
    output: view.output,
    error: view.error,
    usage: view.usage,
    fal: view.fal,
    output_text: view.output_text ?? "",
    artifacts: view.artifacts ?? [],
    final_artifacts: view.final_artifacts ?? [],
    pending_inputs: view.pending_inputs ?? [],
  };
}

/**
 * Helper to create a Response that streams complete Agent snapshots as NDJSON
 * (one JSON object per line). Each line replaces the UI's previous snapshot.
 */
export function createNdjsonStream(
  producer: (emit: (event: NdjsonEvent) => void) => Promise<void>,
  signal?: AbortSignal
): Response {
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;

      const safeClose = () => {
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // Stream already closed by client disconnect.
          }
        }
      };

      const emit = (event: NdjsonEvent) => {
        if (closed || signal?.aborted) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          closed = true;
        }
      };

      try {
        await producer(emit);
      } catch (err) {
        if (!signal?.aborted) {
          const message =
            err instanceof Error ? err.message : "An unexpected error occurred while streaming.";
          const status =
            typeof err === "object" && err !== null && "status" in err
              ? Number((err as { status?: unknown }).status) || undefined
              : undefined;
          const code =
            typeof err === "object" && err !== null && "name" in err
              ? String((err as { name?: unknown }).name)
              : "STREAM_ERROR";

          emit({
            type: "error",
            error: { code, message, status },
          });
        }
      } finally {
        safeClose();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

export type NdjsonEvent =
  | { type: "snapshot"; snapshot: SerializedAgentSnapshot }
  | { type: "error"; error: { code: string; message: string; status?: number } };
