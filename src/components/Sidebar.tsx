"use client";

import { LogOut, MessageSquare, Plus, Sparkles, Trash2, X } from "lucide-react";
import type { SavedConversation } from "@/lib/types";

interface SidebarProps {
  conversations: SavedConversation[];
  activeConversationId: string | null;
  open: boolean;
  authRequired?: boolean;
  username?: string | null;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onSignOut?: () => void;
}

/**
 * Lightweight conversation history sidebar backed by localStorage + fal conversation_id.
 */
export function Sidebar({
  conversations,
  activeConversationId,
  open,
  authRequired,
  username,
  onCloseMobile,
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
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-[2px] md:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-68 flex-col border-r border-white/[0.08] bg-[#0c0e14] transition-transform duration-200 md:static md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand header */}
        <div className="flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#7c5cff] to-[#4f46e5] text-white shadow-md shadow-[#7c5cff]/25">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <span className="block text-sm font-semibold tracking-tight text-[#f4f5f8]">
                ScriptShot
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-[#6f778d]">
                Creative Studio
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-[#8d95aa] hover:bg-white/[0.06] hover:text-white md:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* New chat button */}
        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 text-xs font-semibold text-[#f4f5f8] transition hover:border-white/20 hover:bg-white/[0.09]"
          >
            <Plus className="h-3.5 w-3.5" />
            New session
          </button>
        </div>

        {/* History list */}
        <div className="flex-1 overflow-y-auto px-2 pb-4">
          <p className="px-2 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[#636a7e]">
            Recent sessions
          </p>

          {conversations.length === 0 ? (
            <div className="mx-2 rounded-xl border border-dashed border-white/[0.08] px-3 py-5 text-center text-xs text-[#6f778d]">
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
                          ? "bg-[#7c5cff]/18 font-medium text-[#f4f5f8]"
                          : "text-[#9ca4b8] hover:bg-white/[0.05] hover:text-[#e4e7f0]"
                      }`}
                    >
                      <MessageSquare
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive ? "text-[#a78bfa]" : "text-[#636a7e]"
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
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#636a7e] opacity-0 transition hover:bg-rose-500/15 hover:text-rose-300 group-hover:opacity-100"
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
        <div className="border-t border-white/[0.06] px-3 py-3">
          {authRequired && onSignOut ? (
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[11px] text-[#7c8499]">
                {username || "Signed in"}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-[#b8bfd1] transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
              >
                <LogOut className="h-3 w-3" />
                Sign out
              </button>
            </div>
          ) : (
            <p className="px-1 text-[11px] text-[#5e6578]">
              Keys stay server-side. History saved locally.
            </p>
          )}
        </div>
      </aside>
    </>
  );
}
