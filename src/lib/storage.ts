import type { SavedConversation } from "./types";

const STORAGE_KEY = "scriptshot_conversations_v1";
const MAX_SAVED_CONVERSATIONS = 40;

/**
 * Safely read saved conversations from localStorage (returns [] on SSR or errors).
 */
export function loadConversations(): SavedConversation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedConversation =>
          typeof item === "object" &&
          item !== null &&
          typeof item.id === "string" &&
          typeof item.title === "string" &&
          typeof item.updatedAt === "number"
      )
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

/**
 * Persist conversation list to localStorage.
 */
export function saveConversations(conversations: SavedConversation[]): void {
  if (typeof window === "undefined") return;
  try {
    const trimmed = [...conversations]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_SAVED_CONVERSATIONS);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors in private browsing mode.
  }
}

/**
 * Insert or update a single conversation entry and return the updated sorted list.
 */
export function upsertConversation(
  existing: SavedConversation[],
  entry: SavedConversation
): SavedConversation[] {
  const withoutCurrent = existing.filter((c) => c.id !== entry.id);
  const next = [entry, ...withoutCurrent].sort((a, b) => b.updatedAt - a.updatedAt);
  saveConversations(next);
  return next;
}

/**
 * Remove a conversation from localStorage history.
 */
export function removeConversation(
  existing: SavedConversation[],
  conversationId: string
): SavedConversation[] {
  const next = existing.filter((c) => c.id !== conversationId);
  saveConversations(next);
  return next;
}

/**
 * Build a concise sidebar title from the user's first prompt.
 */
export function makeConversationTitle(prompt: string): string {
  const cleaned = prompt.replace(/\s+/g, " ").trim();
  if (!cleaned) return "New creative session";
  if (cleaned.length <= 46) return cleaned;
  return `${cleaned.slice(0, 45).trimEnd()}…`;
}
