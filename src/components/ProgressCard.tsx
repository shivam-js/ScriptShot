"use client";

import { Loader2, Square, Sparkles } from "lucide-react";
import type { AgentOperation, SerializedAgentSnapshot } from "@/lib/types";

interface ProgressCardProps {
  snapshot?: SerializedAgentSnapshot;
  isCancelling?: boolean;
  onCancel: () => void;
}

/**
 * Shows live progress for an active generation with the latest operation or
 * activity label, animated shimmer bar, and an explicit Cancel button that calls
 * POST /api/chat/cancel (which calls agent.responses.cancel on the server).
 */
export function ProgressCard({
  snapshot,
  isCancelling,
  onCancel,
}: ProgressCardProps) {
  const activeOps = (snapshot?.output ?? []).filter(
    (item): item is AgentOperation =>
      item.type === "fal.operation" &&
      (item.status === "queued" || item.status === "in_progress")
  );

  const runningActivity = snapshot?.fal.activities
    ?.slice()
    .reverse()
    .find((a) => a.status === "running");

  const primaryOp = activeOps[activeOps.length - 1];

  const headline = isCancelling
    ? "Cancelling generation…"
    : primaryOp?.name ||
      runningActivity?.label ||
      (snapshot?.fal.phase === "queued"
        ? "Queued in studio…"
        : "Generating your creative…");

  const subtext =
    primaryOp?.progress?.message ||
    (primaryOp?.progress?.total
      ? `Step ${primaryOp.progress.completed} of ${primaryOp.progress.total}`
      : snapshot?.fal.phase === "queued"
      ? "Waiting for agent worker"
      : "Live snapshots streaming — updates replace in place");

  return (
    <div className="overflow-hidden rounded-2xl border border-[#7c5cff]/30 bg-[var(--bg-surface)] p-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#7c5cff]/15 text-[#7c5cff]">
            {isCancelling ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 animate-pulse" />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-[var(--text-primary)]">
              {headline}
            </p>
            <p className="truncate text-xs text-[var(--text-muted)]">{subtext}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          disabled={!snapshot?.id || isCancelling}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-300 transition hover:border-rose-500/50 hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Square className="h-3 w-3 fill-current" />
          {isCancelling ? "Stopping…" : "Cancel"}
        </button>
      </div>

      {/* Indeterminate studio shimmer progress bar */}
      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[var(--bg-hover)]">
        <div className="animate-shimmer h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-[#7c5cff] to-transparent" />
      </div>
    </div>
  );
}
