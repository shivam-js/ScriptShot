"use client";

import {
  LogOut,
  MessageSquare,
  PanelLeftClose,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { SavedConversation } from "@/lib/types";

interface SidebarProps {
  conversations: SavedConversation[];
  activeConversationId: string | null;
  open: boolean;
  desktopOpen: boolean;
  authRequired?: boolean;
  username?: string | null;
  onCloseMobile: () => void;
  onToggleDesktop: () => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onSignOut?: () => void;
}

/**
 * Collapsible conversation history sidebar backed by localStorage + fal conversation_id.
 * Supports toggling open/closed on both desktop and mobile viewports.
 */
export function Sidebar({
  conversations,
  activeConversationId,
  open,
  desktopOpen,
  authRequired,
  username,
  onCloseMobile,
  onToggleDesktop,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onSignOut,
}: SidebarProps) {
  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[2px] md:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-68 flex-col overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] transition-all duration-200 md:static md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        } ${desktopOpen ? "md:w-68 md:opacity-100" : "md:w-0 md:border-r-0 md:opacity-0 md:pointer-events-none"}`}
      >
        {/* Brand header with close toggle */}
        <div className="flex w-68 items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#7c5cff] to-[#4f46e5] text-white shadow-md shadow-[#7c5cff]/25">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <span className="block text-sm font-semibold tracking-tight text-[var(--text-primary)]">
                ScriptShot
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-[var(--text-faint)]">
                Creative Studio
              </span>
            </div>
          </div>

          {/* Close button: closes drawer on mobile, collapses sidebar on desktop */}
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onToggleDesktop();
            }}
            className="hidden rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] md:inline-flex"
            aria-label="Close sidebar"
            title="Close sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="inline-flex rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] md:hidden"
            aria-label="Close sidebar"
            title="Close sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>

        {/* New chat button */}
        <div className="w-68 px-3 pb-3">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-pill)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
          >
            <Plus className="h-3.5 w-3.5" />
            New session
          </button>
        </div>

        {/* History list */}
        <div className="w-68 flex-1 overflow-y-auto px-2 pb-4">
          <p className="px-2 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-faint)]">
            Recent sessions
          </p>

          {conversations.length === 0 ? (
            <div className="mx-2 rounded-xl border border-dashed border-[var(--border-subtle)] px-3 py-5 text-center text-xs text-[var(--text-muted)]">
              Your generated sessions will appear here automatically.
            </div>
          ) : (
            <ul className="space-y-0.5">
              {conversations.map((conv) => {
                const isActive = conv.id === activeConversationId;
                return (
                  <li key={conv.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(conv.id);
                        onCloseMobile();
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 pr-8 text-left text-xs transition ${
                        isActive
                          ? "bg-[#7c5cff]/18 font-medium text-[var(--text-primary)]"
                          : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <MessageSquare
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive ? "text-[#7c5cff]" : "text-[var(--text-faint)]"
                        }`}
                      />
                      <span className="truncate">{conv.title}</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteConversation(conv.id);
                      }}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[var(--text-faint)] opacity-0 transition hover:bg-rose-500/15 hover:text-rose-500 group-hover:opacity-100"
                      aria-label={`Remove ${conv.title}`}
                      title="Remove from local history"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer note & optional sign out */}
        <div className="w-68 border-t border-[var(--border-subtle)] px-3 py-3">
          {authRequired && onSignOut ? (
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[11px] text-[var(--text-muted)]">
                {username || "Signed in"}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-pill)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <LogOut className="h-3 w-3" />
                Sign out
              </button>
            </div>
          ) : (
            <p className="px-1 text-[11px] text-[var(--text-faint)]">
              Keys stay server-side. History saved locally.
            </p>
          )}
        </div>
      </aside>
    </>
  );
}
