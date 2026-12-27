"use client";

import { useRef, useState } from "react";
import {
  ArrowUp,
  FileText,
  Link2,
  Loader2,
  Paperclip,
  Sparkles,
  X,
} from "lucide-react";
import { ALLOWED_MODELS } from "@/lib/models";
import type { Attachment, RefineRef } from "@/lib/types";

interface PromptComposerProps {
  value: string;
  onChange: (next: string) => void;
  selectedModelId: string;
  onModelChange: (modelId: string) => void;
  attachments: Attachment[];
  onAddAttachment: (att: Attachment) => void;
  onRemoveAttachment: (id: string) => void;
  refineRef: RefineRef | null;
  onClearRefine: () => void;
  onSubmit: () => void;
  disabled?: boolean;
}

/**
 * Bottom prompt bar with:
 * - Auto-growing textarea (Enter to send, Shift+Enter for newline)
 * - Local file upload via POST /api/upload -> fal storage (keeps FAL_KEY private)
 * - Paste external image/file URL popover
 * - Authorized 6-model selector (4 text-to-image + 2 image editing models)
 * - Active "Refining artifact" badge when clicking "Refine this" on a MediaCard
 */
export function PromptComposer({
  value,
  onChange,
  selectedModelId,
  onModelChange,
  attachments,
  onAddAttachment,
  onRemoveAttachment,
  refineRef,
  onClearRefine,
  onSubmit,
  disabled,
}: PromptComposerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [urlPopoverOpen, setUrlPopoverOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");

  const canSend =
    !disabled &&
    !isUploading &&
    (value.trim().length > 0 || attachments.length > 0 || Boolean(refineRef));

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadError(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Upload failed.");
      }

      onAddAttachment({
        id: crypto.randomUUID(),
        kind: data.kind === "image" ? "image" : "file",
        url: data.url,
        mimeType: data.mimeType,
        fileName: data.fileName || file.name,
        source: "upload",
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Could not upload file.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) return;

    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        throw new Error("URL must start with http:// or https://");
      }

      const lowerPath = parsed.pathname.toLowerCase();
      const isImage = /\.(png|jpe?g|webp|gif|avif|bmp)$/.test(lowerPath);
      const isVideo = /\.(mp4|webm|mov)$/.test(lowerPath);
      const fileName =
        parsed.pathname.split("/").filter(Boolean).pop() || parsed.hostname;

      onAddAttachment({
        id: crypto.randomUUID(),
        kind: isImage ? "image" : "file",
        url: trimmed,
        mimeType: isVideo ? "video/mp4" : undefined,
        fileName: decodeURIComponent(fileName),
        source: "url",
      });

      setUrlDraft("");
      setUrlPopoverOpen(false);
      setUploadError(null);
    } catch {
      setUploadError("Please paste a valid http(s) image or file URL.");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSend) onSubmit();
    }
  };

  return (
    <div className="relative mx-auto w-full max-w-3xl">
      {/* Inline URL attach popover */}
      {urlPopoverOpen && (
        <div className="mb-2 flex items-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2 shadow-xl">
          <Link2 className="ml-1.5 h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddUrl();
              }
              if (e.key === "Escape") setUrlPopoverOpen(false);
            }}
            placeholder="Paste an https:// image or video URL…"
            autoFocus
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAddUrl}
            className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)]"
          >
            Attach
          </button>
          <button
            type="button"
            onClick={() => setUrlPopoverOpen(false)}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            aria-label="Close URL input"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {uploadError && (
        <div className="mb-2 flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="ml-2 text-rose-300 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg shadow-black/10 transition focus-within:border-[#7c5cff]/60 focus-within:ring-1 focus-within:ring-[#7c5cff]/30">
        {/* Active attachment & refine chips */}
        {(refineRef || attachments.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] px-3.5 py-2.5">
            {refineRef && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#7c5cff]/40 bg-[#7c5cff]/12 px-2.5 py-1 text-xs text-[#5b35f0] dark:text-[#e0d6ff]">
                {refineRef.previewUrl ? (
                  <img
                    src={refineRef.previewUrl}
                    alt="Artifact being refined"
                    className="h-5 w-5 rounded object-cover"
                  />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[#7c5cff]" />
                )}
                <span>Refining {refineRef.artifactId.slice(-8)}</span>
                <button
                  type="button"
                  onClick={onClearRefine}
                  className="rounded p-0.5 hover:bg-[var(--bg-hover)]"
                  aria-label="Remove refinement reference"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}

            {attachments.map((att) => (
              <div
                key={att.id}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-pill)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
              >
                {att.kind === "image" ? (
                  <img
                    src={att.url}
                    alt={att.fileName}
                    className="h-5 w-5 rounded object-cover"
                  />
                ) : (
                  <FileText className="h-3.5 w-3.5 text-[#7c5cff]" />
                )}
                <span className="max-w-[140px] truncate">{att.fileName}</span>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  aria-label={`Remove ${att.fileName}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Text input row */}
        <textarea
          rows={1}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            e.target.style.height = "auto";
            e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            refineRef
              ? "Describe how to edit or refine this shot…"
              : "Describe an image or edit you want to create…"
          }
          disabled={disabled}
          className="max-h-40 w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-sm leading-relaxed text-[var(--text-primary)] placeholder-[var(--text-faint)] focus:outline-none disabled:opacity-60"
        />

        {/* Toolbar row */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf,text/plain"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading || disabled}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
              title="Upload a reference image"
            >
              {isUploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7c5cff]" />
              ) : (
                <Paperclip className="h-3.5 w-3.5" />
              )}
              <span>{isUploading ? "Uploading…" : "Upload"}</span>
            </button>

            <button
              type="button"
              onClick={() => setUrlPopoverOpen((open) => !open)}
              disabled={disabled}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
              title="Attach an external image URL"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>URL</span>
            </button>

            {/* Authorized 6-model selector */}
            <label className="ml-1 inline-flex items-center">
              <span className="sr-only">Select image model</span>
              <select
                value={selectedModelId}
                onChange={(e) => onModelChange(e.target.value)}
                disabled={disabled}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] focus:border-[#7c5cff] focus:outline-none disabled:opacity-50"
              >
                <optgroup label="Text to Image" className="bg-[var(--bg-surface)] text-[var(--text-muted)]">
                  {ALLOWED_MODELS.filter((m) => m.task === "text-to-image").map((m) => (
                    <option key={m.id} value={m.id} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                      {m.shortLabel}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Image Editing" className="bg-[var(--bg-surface)] text-[var(--text-muted)]">
                  {ALLOWED_MODELS.filter((m) => m.task === "image-to-image").map((m) => (
                    <option key={m.id} value={m.id} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                      {m.shortLabel}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>
          </div>

          <button
            type="button"
            onClick={onSubmit}
            disabled={!canSend}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent)] text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:bg-[var(--bg-hover)] disabled:text-[var(--text-faint)]"
            aria-label="Send prompt"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </div>

      <p className="mt-2 text-center text-[11px] text-[var(--text-faint)]">
        Powered by the fal Agent SDK (alpha). Enter to send · Shift+Enter for new line.
      </p>
    </div>
  );
}
