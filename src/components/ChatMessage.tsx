"use client";

import {
  AlertTriangle,
  FileText,
  RotateCcw,
  Sparkles,
  User,
} from "lucide-react";
import type { AgentAnswer, ChatTurn, RefineRef } from "@/lib/types";
import { MediaCard } from "./MediaCard";
import { PendingInputCard } from "./PendingInputCard";
import { ProgressCard } from "./ProgressCard";

interface ChatMessageProps {
  turn: ChatTurn;
  isBusy: boolean;
  isCancelling: boolean;
  isSubmittingAnswer: boolean;
  onCancel: (responseId: string) => void;
  onRefine: (ref: RefineRef) => void;
  onAnswer: (
    turnId: string,
    responseId: string,
    inputRequestId: string,
    answer: AgentAnswer
  ) => void;
  onRetry: (turn: ChatTurn) => void;
}

/**
 * Renders one chat turn (either user prompt or assistant snapshot).
 * Always reads snapshot.output_text directly — replaced on each stream snapshot.
 * Also displays partial artifacts even if a response failed or ended incomplete.
 */
export function ChatMessage({
  turn,
  isBusy,
  isCancelling,
  isSubmittingAnswer,
  onCancel,
  onRefine,
  onAnswer,
  onRetry,
}: ChatMessageProps) {
  if (turn.role === "user") {
    return (
      <div className="flex justify-end gap-3">
        <div className="max-w-[85%] space-y-2 sm:max-w-[75%]">
          {turn.refine && (
            <div className="flex justify-end">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7c5cff]/35 bg-[#7c5cff]/12 px-2.5 py-1 text-[11px] font-medium text-[#cbbcff]">
                <Sparkles className="h-3 w-3" />
                Refining artifact {turn.refine.artifactId.slice(-8)}
              </span>
            </div>
          )}

          {turn.attachments && turn.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {turn.attachments.map((att) =>
                att.kind === "image" ? (
                  <img
                    key={att.id}
                    src={att.url}
                    alt={att.fileName}
                    className="h-24 w-24 rounded-xl border border-white/10 object-cover"
                  />
                ) : (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#151822] px-3 py-2 text-xs text-[#d1d6e3]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#a78bfa]" />
                    <span className="max-w-[180px] truncate">{att.fileName}</span>
                  </div>
                )
              )}
            </div>
          )}

          {turn.text && (
            <div className="rounded-2xl rounded-tr-sm border border-[var(--border-subtle)] bg-[var(--bg-user-bubble)] px-4 py-3 text-sm leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap">
              {turn.text}
            </div>
          )}
        </div>

        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]">
          <User className="h-3.5 w-3.5" />
        </div>
      </div>
    );
  }

  const snap = turn.snapshot;
  const messageTexts = (snap?.output ?? [])
    .filter((item) => item.type === "message")
    .map((msg) =>
      msg.content
        .filter((block) => block.type === "output_text" && block.text.trim())
        .map((block) => (block as { text: string }).text.trim())
        .join("\n")
    )
    .filter(Boolean);
  const outputText =
    messageTexts.length > 1
      ? messageTexts.join("\n\n")
      : snap?.output_text?.trim() ?? "";
  const artifacts = snap?.artifacts ?? [];
  const pendingInputs = snap?.pending_inputs ?? [];
  const isWaitingForInput =
    snap?.fal.phase === "waiting_for_input" || pendingInputs.length > 0;
  const showProgress =
    Boolean(turn.isStreaming) && !isWaitingForInput;

  const isFailed =
    Boolean(turn.transportError) ||
    snap?.status === "failed" ||
    snap?.status === "incomplete" ||
    Boolean(snap?.error);

  const isCancelled = snap?.status === "cancelled";

  const errorMessage =
    turn.transportError?.message ||
    snap?.error?.message ||
    (snap?.status === "incomplete"
      ? "This run ended incomplete. You can retry or refine your prompt."
      : snap?.status === "failed"
      ? "Generation failed."
      : "");

  const errorCode =
    turn.transportError?.code || snap?.error?.code || snap?.status || "";

  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#7c5cff] to-[#4f46e5] text-white shadow-sm shadow-[#7c5cff]/30">
        <Sparkles className="h-3.5 w-3.5" />
      </div>

      <div className="min-w-0 flex-1 space-y-3">
        {/* Assistant message text (complete snapshot replacement) */}
        {outputText && (
          <div className="text-sm leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap">
            {outputText}
          </div>
        )}

        {/* Live progress card with Cancel button */}
        {showProgress && (
          <ProgressCard
            snapshot={snap}
            isCancelling={isCancelling}
            onCancel={() => snap?.id && onCancel(snap.id)}
          />
        )}

        {/* Inline clarifying questions / approval requests */}
        {pendingInputs.length > 0 && snap?.id && (
          <div className="space-y-2.5">
            {pendingInputs.map((req) => (
              <PendingInputCard
                key={req.id}
                request={req}
                submittedAnswer={turn.submittedAnswers?.[req.id]}
                isSubmitting={isSubmittingAnswer}
                onSubmit={(inputRequestId, answer) =>
                  onAnswer(turn.id, snap.id, inputRequestId, answer)
                }
              />
            ))}
          </div>
        )}

        {/* Generated media artifacts (also shown on partial failure!) */}
        {artifacts.length > 0 && (
          <div
            className={`grid gap-3 ${
              artifacts.length === 1 ? "grid-cols-1 max-w-2xl" : "grid-cols-1 sm:grid-cols-2"
            }`}
          >
            {artifacts.map((artifact) => (
              <MediaCard
                key={artifact.id}
                artifact={artifact}
                onRefine={onRefine}
                disabled={isBusy}
              />
            ))}
          </div>
        )}

        {/* Cancelled state badge */}
        {isCancelled && !turn.isStreaming && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-[#a1a7b8]">
            <span>Generation cancelled.</span>
            {turn.retryPayload && (
              <button
                type="button"
                onClick={() => onRetry(turn)}
                disabled={isBusy}
                className="inline-flex items-center gap-1 font-medium text-[#c8bcff] hover:underline disabled:opacity-50"
              >
                <RotateCcw className="h-3 w-3" />
                Retry
              </button>
            )}
          </div>
        )}

        {/* Graceful error card with retry button & partial artifact note */}
        {isFailed && !turn.isStreaming && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/[0.08] p-3.5 text-sm text-rose-800 dark:text-rose-100">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-rose-900 dark:text-rose-200">
                    {artifacts.length > 0
                      ? "Run finished with an error (partial results kept above)"
                      : "Couldn't complete this run"}
                  </p>
                  {errorCode && (
                    <span className="rounded-md bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] text-rose-700 dark:text-rose-300">
                      {errorCode}
                    </span>
                  )}
                </div>
                {errorMessage && (
                  <p className="mt-1 text-xs leading-relaxed text-rose-800/85 dark:text-rose-200/80">
                    {errorMessage}
                  </p>
                )}
                {getHelpfulErrorHint(errorMessage) && (
                  <p className="mt-1.5 rounded-lg border border-rose-500/20 bg-rose-500/[0.06] dark:bg-black/25 px-2.5 py-1.5 text-[11px] leading-relaxed text-rose-900/90 dark:text-rose-100/90">
                    {getHelpfulErrorHint(errorMessage)}
                  </p>
                )}
                {turn.retryPayload && (
                  <button
                    type="button"
                    onClick={() => onRetry(turn)}
                    disabled={isBusy}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/12 px-3 py-1.5 text-xs font-medium text-rose-800 dark:text-rose-100 transition hover:bg-rose-500/22 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Retry prompt
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Turns common fal Agent SDK error strings into plain-language guidance
 * so first-time users know immediately how to recover.
 */
function getHelpfulErrorHint(message: string): string | null {
  const lower = message.toLowerCase();
  if (lower.includes("account is locked")) {
    return "Tip: Your fal account appears to have a $0.00 balance or billing isn't enabled yet. Add credits at fal.ai/dashboard/billing, then click Retry.";
  }
  if (lower.includes("agent preset permissions")) {
    return "Tip: The fal Agent v2 endpoint requires Agent preset permissions. On fal.ai/dashboard/keys, create a key using a preset that includes Agent access (such as Full access if no standalone Agent preset is listed).";
  }
  if (lower.includes("fal_key is not configured")) {
    return "Tip: Copy .env.example to .env.local, add FAL_KEY=<your_key>, and restart the Next.js server.";
  }
  return null;
}
