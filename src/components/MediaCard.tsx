"use client";

import { useState } from "react";
import {
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Maximize2,
  Music2,
  Sparkles,
  X,
} from "lucide-react";
import type { AgentArtifact, RefineRef } from "@/lib/types";

interface MediaCardProps {
  artifact: AgentArtifact;
  onRefine: (ref: RefineRef) => void;
  disabled?: boolean;
}

/**
 * Renders a generated fal Agent artifact cleanly:
 * - Images: preview card + zoom lightbox + Download + "Refine this"
 * - Videos: inline playable <video controls> + Download + "Refine this"
 * - Audio / other files: compact player or download link
 */
export function MediaCard({ artifact, onRefine, disabled }: MediaCardProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const primaryFile =
    artifact.files?.find((f) => f.role === "primary" || f.role === "output") ??
    artifact.files?.[0];

  if (!primaryFile?.url) {
    return null;
  }

  const mime = primaryFile.mime_type || "";
  const isVideo = artifact.media_type === "video" || mime.startsWith("video/");
  const isImage =
    artifact.media_type === "image" || (!isVideo && mime.startsWith("image/"));
  const isAudio = artifact.media_type === "audio" || mime.startsWith("audio/");

  const mediaType = isVideo ? "video" : isImage ? "image" : isAudio ? "audio" : undefined;

  const handleRefine = () => {
    onRefine({
      artifactId: artifact.id,
      previewUrl: isImage ? primaryFile.url : undefined,
      mediaType,
    });
  };

  const ext = inferExtension(mime, isVideo ? "mp4" : isImage ? "png" : isAudio ? "mp3" : "bin");
  const downloadName = `scriptshot-${artifact.id.slice(-8)}.${ext}`;
  const modelLabel =
    typeof artifact.metadata?.model === "string"
      ? artifact.metadata.model
      : null;

  return (
    <>
      <div className="group overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition hover:border-[var(--border-strong)]">
        {isImage && (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="relative block w-full overflow-hidden bg-[var(--bg-elevated)] text-left focus:outline-none focus:ring-2 focus:ring-[#7c5cff]"
            aria-label="Inspect generated image full screen"
          >
            <img
              src={primaryFile.url}
              alt="Generated visual asset"
              className="max-h-[420px] w-full object-contain bg-[var(--bg-elevated)] transition duration-300 group-hover:scale-[1.01]"
            />
            <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white/90 opacity-0 backdrop-blur transition group-hover:opacity-100">
              <Maximize2 className="h-3 w-3" />
              Expand
            </span>
          </button>
        )}

        {isVideo && (
          <div className="relative bg-black">
            <video
              src={primaryFile.url}
              controls
              playsInline
              preload="metadata"
              className="max-h-[420px] w-full bg-black object-contain"
            />
          </div>
        )}

        {isAudio && (
          <div className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7c5cff]/15 text-[#a78bfa]">
              <Music2 className="h-5 w-5" />
            </div>
            <audio src={primaryFile.url} controls className="w-full" />
          </div>
        )}

        {!isImage && !isVideo && !isAudio && (
          <div className="flex items-center justify-between p-4 text-sm text-[#a1a7b8]">
            <span>Generated file ({mime || "unknown type"})</span>
            <a
              href={primaryFile.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#a78bfa] hover:underline"
            >
              Open <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        {/* Footer actions */}
        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2 text-xs text-[var(--text-muted)]">
            {isVideo ? (
              <Film className="h-3.5 w-3.5 shrink-0 text-[#7c5cff]" />
            ) : isAudio ? (
              <Music2 className="h-3.5 w-3.5 shrink-0 text-[#7c5cff]" />
            ) : (
              <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#7c5cff]" />
            )}
            <span className="truncate font-medium capitalize text-[var(--text-secondary)]">
              {mediaType ?? "file"}
            </span>
            {modelLabel && (
              <span className="hidden truncate rounded-md border border-[var(--border-subtle)] bg-[var(--bg-pill)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)] sm:inline">
                {modelLabel}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {(isImage || isVideo) && (
              <button
                type="button"
                onClick={handleRefine}
                disabled={disabled}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#7c5cff]/40 bg-[#7c5cff]/12 px-2.5 py-1.5 text-xs font-medium text-[#6c47ff] dark:text-[#d4c8ff] transition hover:border-[#7c5cff]/70 hover:bg-[#7c5cff]/22 disabled:cursor-not-allowed disabled:opacity-50"
                title="Reuse this artifact as input in your next prompt"
              >
                <Sparkles className="h-3 w-3" />
                Refine this
              </button>
            )}

            <a
              href={primaryFile.url}
              download={downloadName}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-pill)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
            >
              <Download className="h-3 w-3" />
              Download
            </a>
          </div>
        </div>
      </div>

      {/* Lightbox modal for full-res image inspection */}
      {lightboxOpen && isImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute right-4 top-4 rounded-full border border-white/15 bg-[#151822] p-2 text-white/80 transition hover:bg-[#1f2432] hover:text-white"
            aria-label="Close image preview"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={primaryFile.url}
            alt="Full resolution generated asset"
            className="max-h-[90vh] max-w-[92vw] rounded-xl border border-white/10 object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}

function inferExtension(mime: string, fallback: string): string {
  if (mime.includes("png")) return "png";
  if (mime.includes("jpeg") || mime.includes("jpg")) return "jpg";
  if (mime.includes("webp")) return "webp";
  if (mime.includes("gif")) return "gif";
  if (mime.includes("mp4")) return "mp4";
  if (mime.includes("webm")) return "webm";
  if (mime.includes("mov") || mime.includes("quicktime")) return "mov";
  if (mime.includes("mpeg") || mime.includes("mp3")) return "mp3";
  if (mime.includes("wav")) return "wav";
  return fallback;
}
