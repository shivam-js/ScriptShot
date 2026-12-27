"use client";

import { useState } from "react";
import { Check, CheckCircle2, HelpCircle, Loader2, ShieldAlert, X } from "lucide-react";
import type { AgentAnswer, AgentInputRequest } from "@/lib/types";

interface PendingInputCardProps {
  request: AgentInputRequest;
  submittedAnswer?: AgentAnswer;
  isSubmitting?: boolean;
  onSubmit: (inputRequestId: string, answer: AgentAnswer) => void;
}

/**
 * Inline human-in-the-loop UI for response.pending_inputs.
 * Supports both:
 *   1. kind === "clarification" (single/multi-select options + optional free text)
 *   2. kind === "approval" (Approve / Reject buttons)
 */
export function PendingInputCard({
  request,
  submittedAnswer,
  isSubmitting,
  onSubmit,
}: PendingInputCardProps) {
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});

  // Already answered state (shown cleanly in conversation history)
  if (submittedAnswer || request.status !== "pending") {
    return (
      <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3.5 py-2.5 text-xs text-emerald-200/90">
        <div className="flex items-center gap-2 font-medium">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>
            {submittedAnswer?.kind === "approval"
              ? submittedAnswer.decision === "approve"
                ? "Approved — continuing generation"
                : "Rejected"
              : request.status === "answered" || submittedAnswer
              ? "Response submitted"
              : `Request ${request.status}`}
          </span>
        </div>
        {request.prompt && (
          <p className="mt-1 text-[#9ca5b8]">{request.prompt}</p>
        )}
      </div>
    );
  }

  // Approval card
  if (request.kind === "approval") {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] p-4">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Approval needed
            </p>
            <p className="mt-1 text-sm text-[#eef0f6]">{request.prompt}</p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {request.accepted_answers.includes("approve") && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    onSubmit(request.id, { kind: "approval", decision: "approve" })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  Approve & Continue
                </button>
              )}

              {request.accepted_answers.includes("reject") && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    onSubmit(request.id, { kind: "approval", decision: "reject" })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-[#d9dde8] transition hover:bg-white/[0.1] disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" />
                  Reject
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Clarification card (1 or more questions with selectable options and/or free text)
  const toggleOption = (questionId: string, optionId: string, multiple: boolean) => {
    setSelected((prev) => {
      const current = prev[questionId] ?? [];
      if (!multiple) {
        return { ...prev, [questionId]: current.includes(optionId) ? [] : [optionId] };
      }
      return {
        ...prev,
        [questionId]: current.includes(optionId)
          ? current.filter((id) => id !== optionId)
          : [...current, optionId],
      };
    });
  };

  const canSubmit = request.questions.every((q) => {
    const hasSelected = (selected[q.id]?.length ?? 0) > 0;
    const hasText = Boolean(textAnswers[q.id]?.trim());
    return hasSelected || hasText;
  });

  const handleSubmitAnswers = () => {
    const answers = request.questions.map((q) => ({
      question_id: q.id,
      selected_option_ids: selected[q.id] ?? [],
      ...(textAnswers[q.id]?.trim() ? { text: textAnswers[q.id].trim() } : {}),
    }));

    onSubmit(request.id, { kind: "answers", answers });
  };

  return (
    <div className="rounded-2xl border border-[#7c5cff]/35 bg-[#7c5cff]/[0.07] p-4">
      <div className="flex items-start gap-2.5">
        <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#7c5cff]" />
        <div className="min-w-0 flex-1 space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6c47ff] dark:text-[#b5a2ff]">
              Quick clarification
            </p>
            {request.prompt && (
              <p className="mt-1 text-sm text-[var(--text-primary)]">{request.prompt}</p>
            )}
          </div>

          {request.questions.map((q) => {
            const chosen = selected[q.id] ?? [];
            return (
              <div key={q.id} className="space-y-2">
                <p className="text-sm font-medium text-[var(--text-primary)]">{q.text}</p>

                {q.options.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {q.options.map((opt) => {
                      const active = chosen.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleOption(q.id, opt.id, q.multiple)}
                          className={`rounded-xl border px-3 py-1.5 text-left text-xs transition ${
                            active
                              ? "border-[#7c5cff] bg-[#7c5cff]/20 text-[var(--text-primary)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
                          }`}
                        >
                          <span className="font-medium">{opt.label}</span>
                          {opt.description && (
                            <span className="block text-[11px] text-[var(--text-muted)]">
                              {opt.description}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {q.allow_text && (
                  <input
                    type="text"
                    value={textAnswers[q.id] ?? ""}
                    onChange={(e) =>
                      setTextAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder={
                      q.options.length > 0
                        ? "Or type a custom answer…"
                        : "Type your answer…"
                    }
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:border-[#7c5cff] focus:outline-none"
                  />
                )}
              </div>
            );
          })}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!canSubmit || isSubmitting}
              onClick={handleSubmitAnswers}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#7c5cff] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#6c47ff] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Continue
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
