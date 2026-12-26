import type {
  AgentArtifact,
  AgentConversationItem,
  AgentInputRequest,
  AgentMessage,
  AgentOutputItem,
  Attachment,
  ChatTurn,
  SerializedAgentSnapshot,
} from "./types";

/**
 * Reconstructs clean UI ChatTurn objects from the persisted items returned by
 * `agent.conversations.items.list(conversationId)`.
 */
export function mapConversationItemsToTurns(
  conversationId: string,
  items: AgentConversationItem[]
): ChatTurn[] {
  const turns: ChatTurn[] = [];
  const assistantByResponseId = new Map<string, ChatTurn>();
  let fallbackCounter = 0;

  const sorted = [...items].sort((a, b) => a.sequence_number - b.sequence_number);

  for (const item of sorted) {
    if (item.type === "input") {
      const { text, attachments, refineArtifactId } = parseInput(item.input);
      turns.push({
        id: item.id,
        role: "user",
        text,
        attachments,
        ...(refineArtifactId ? { refine: { artifactId: refineArtifactId } } : {}),
        createdAt: Date.now() + fallbackCounter++,
      });
      continue;
    }

    if (item.type === "answer" && item.response_id) {
      const target = assistantByResponseId.get(item.response_id);
      if (target) {
        target.submittedAnswers = {
          ...(target.submittedAnswers ?? {}),
          [item.input_request_id]: item.answer,
        };
      }
      continue;
    }

    if (item.type === "output") {
      const respKey = item.response_id ?? `legacy-${item.id}`;
      let assistantTurn = assistantByResponseId.get(respKey);

      if (!assistantTurn) {
        const snapshot: SerializedAgentSnapshot = {
          id: respKey,
          status: "completed",
          output: [],
          error: null,
          usage: null,
          fal: {
            conversation_id: conversationId,
            phase: "finished",
            sequence_number: item.sequence_number,
            pending_input_ids: [],
            final_artifact_ids: [],
          },
          output_text: "",
          artifacts: [],
          final_artifacts: [],
          pending_inputs: [],
        };

        assistantTurn = {
          id: `resp-${respKey}`,
          role: "assistant",
          snapshot,
          isStreaming: false,
          createdAt: Date.now() + fallbackCounter++,
        };

        assistantByResponseId.set(respKey, assistantTurn);
        turns.push(assistantTurn);
      }

      const snap = assistantTurn.snapshot!;
      const outputItem: AgentOutputItem = item.item;
      snap.output.push(outputItem);

      if (outputItem.type === "message") {
        snap.output_text = extractTextFromMessages(snap.output);
      } else if (outputItem.type === "fal.artifact") {
        snap.artifacts.push(outputItem as AgentArtifact);
      } else if (outputItem.type === "fal.input_request") {
        const req = outputItem as AgentInputRequest;
        if (req.status === "pending") {
          snap.pending_inputs.push(req);
          snap.fal.pending_input_ids.push(req.id);
          snap.fal.phase = "waiting_for_input";
        }
      }
    }
  }

  return turns;
}

const MODEL_DIRECTIVE_PATTERN =
  /\s*(?:\[Use only (?:text-to-image|image editing) model "[^"]+"\. Image-only mode: do not generate video\.\]|\(Please edit using [^)]+\.\))\s*$/i;

function stripInternalDirective(text: string): string {
  return text.replace(MODEL_DIRECTIVE_PATTERN, "").trim();
}

function parseInput(input: unknown): {
  text: string;
  attachments: Attachment[];
  refineArtifactId?: string;
} {
  if (typeof input === "string") {
    return { text: stripInternalDirective(input), attachments: [] };
  }

  const attachments: Attachment[] = [];
  const texts: string[] = [];
  let refineArtifactId: string | undefined;

  if (Array.isArray(input)) {
    for (const part of input) {
      const content = (part as { content?: unknown[] })?.content;
      if (!Array.isArray(content)) continue;
      for (const block of content) {
        const b = block as Record<string, unknown>;
        if (b.type === "input_text" && typeof b.text === "string") {
          texts.push(b.text);
        } else if (b.type === "input_image" && typeof b.image_url === "string") {
          attachments.push({
            id: crypto.randomUUID(),
            kind: "image",
            url: b.image_url,
            fileName: guessFileName(b.image_url, "Reference image"),
            source: "url",
          });
        } else if (b.type === "input_file" && typeof b.file_url === "string") {
          const mime = typeof b.mime_type === "string" ? b.mime_type : undefined;
          const isImageFile = Boolean(
            mime?.startsWith("image/") ||
              /\.(png|jpe?g|webp|gif|avif)$/i.test(b.file_url)
          );
          attachments.push({
            id: crypto.randomUUID(),
            kind: isImageFile ? "image" : "file",
            url: b.file_url,
            mimeType: mime,
            fileName: guessFileName(b.file_url, isImageFile ? "Reference image" : "Reference file"),
            source: "url",
          });
        } else if (b.type === "fal.input_artifact" && typeof b.artifact_id === "string") {
          refineArtifactId = b.artifact_id;
        }
      }
    }
  }

  return {
    text: stripInternalDirective(texts.join("\n").trim()),
    attachments,
    refineArtifactId,
  };
}

function extractTextFromMessages(output: AgentOutputItem[]): string {
  const parts: string[] = [];
  for (const item of output) {
    if (item.type !== "message") continue;
    const msg = item as AgentMessage;
    for (const block of msg.content) {
      if (block.type === "output_text" && block.text) {
        parts.push(block.text);
      }
    }
  }
  return parts.join("\n\n").trim();
}

function guessFileName(url: string, fallback: string): string {
  try {
    const pathname = new URL(url).pathname;
    const last = pathname.split("/").filter(Boolean).pop();
    return last ? decodeURIComponent(last) : fallback;
  } catch {
    return fallback;
  }
}
