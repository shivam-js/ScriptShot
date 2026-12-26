import type {
  AgentAnswer,
  AgentArtifact,
  AgentConversationItem,
  AgentFailure,
  AgentGenerationSummary,
  AgentInputRequest,
  AgentMessage,
  AgentOperation,
  AgentOutputItem,
  AgentResponse,
  AgentStatus,
} from "@fal-ai/client";

export type {
  AgentAnswer,
  AgentArtifact,
  AgentConversationItem,
  AgentFailure,
  AgentGenerationSummary,
  AgentInputRequest,
  AgentMessage,
  AgentOperation,
  AgentOutputItem,
  AgentStatus,
};

/**
 * Plain JSON-serializable mirror of AgentResponseView sent over NDJSON.
 */
export interface SerializedAgentSnapshot {
  id: string;
  status: AgentStatus;
  output: AgentOutputItem[];
  error: AgentFailure | null;
  usage: AgentResponse["usage"];
  fal: AgentResponse["fal"];
  output_text: string;
  artifacts: AgentArtifact[];
  final_artifacts: AgentArtifact[];
  pending_inputs: AgentInputRequest[];
}

export interface Attachment {
  id: string;
  kind: "image" | "file";
  url: string;
  mimeType?: string;
  fileName: string;
  source: "upload" | "url";
}

export interface RefineRef {
  artifactId: string;
  previewUrl?: string;
  mediaType?: "image" | "video" | "audio" | "3d";
}

export interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  /** User prompt text (for user turns). */
  text?: string;
  /** User attachments (for user turns). */
  attachments?: Attachment[];
  /** Artifact referenced for refinement (for user turns). */
  refine?: RefineRef;
  /** Complete latest snapshot from the fal Agent SDK (for assistant turns). */
  snapshot?: SerializedAgentSnapshot;
  /** Local transport/API error message (separate from snapshot.error). */
  transportError?: {
    code: string;
    message: string;
    status?: number;
  };
  /** Whether this assistant turn is actively streaming right now. */
  isStreaming?: boolean;
  /** Answers already submitted by the user for input requests in this turn. */
  submittedAnswers?: Record<string, AgentAnswer>;
  /** Retry payload attached to failed turns so the user can retry in one click. */
  retryPayload?: {
    input: string;
    attachments?: Attachment[];
    refine?: RefineRef;
  };
  createdAt: number;
}

export interface SavedConversation {
  id: string;
  title: string;
  lastResponseId?: string;
  updatedAt: number;
}

export interface StreamEvent {
  type: "snapshot" | "error";
  snapshot?: SerializedAgentSnapshot;
  error?: {
    code: string;
    message: string;
    status?: number;
  };
}

export interface ChatRequestBody {
  conversationId?: string;
  input: string;
  attachments?: Attachment[];
  refineArtifactId?: string;
  /** Must be one of the 6 authorized model IDs in src/lib/models.ts */
  modelId?: string;
}

export interface AnswerRequestBody {
  responseId: string;
  inputRequestId: string;
  answer: AgentAnswer;
}

export interface CancelRequestBody {
  responseId: string;
}

export interface ConversationDetailResponse {
  id: string;
  title: string | null;
  items: AgentConversationItem[];
  generationSummary: AgentGenerationSummary | null;
}

/** Format nano-USD costs (from fal generationSummary) into readable USD text. */
export function formatNanoUsd(nanoUsd: number): string {
  const usd = nanoUsd / 1_000_000_000;
  if (usd === 0) return "$0.00";
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  return `$${usd.toFixed(2)}`;
}
