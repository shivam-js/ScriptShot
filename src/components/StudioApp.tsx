"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Coins,
  Loader2,
  Menu,
  Moon,
  Palette,
  PanelLeftOpen,
  Sparkles,
  Sun,
  Wand2,
} from "lucide-react";
import { mapConversationItemsToTurns } from "@/lib/conversationMapper";
import {
  DEFAULT_EDIT_MODEL_ID,
  DEFAULT_GENERATE_MODEL_ID,
  getAllowedModel,
} from "@/lib/models";
import {
  loadConversations,
  makeConversationTitle,
  removeConversation,
  upsertConversation,
} from "@/lib/storage";
import {
  formatNanoUsd,
  type AgentAnswer,
  type AgentGenerationSummary,
  type Attachment,
  type ChatTurn,
  type ConversationDetailResponse,
  type RefineRef,
  type SavedConversation,
  type SerializedAgentSnapshot,
  type StreamEvent,
} from "@/lib/types";
import { ChatMessage } from "./ChatMessage";
import { LoginScreen } from "./LoginScreen";
import { PromptComposer } from "./PromptComposer";
import { Sidebar } from "./Sidebar";

const STARTER_PROMPTS = [
  {
    icon: Camera,
    label: "Product shot",
    prompt:
      "Generate a crisp studio product photo of a matte blue ceramic coffee mug on a warm oak table with soft morning light.",
  },
  {
    icon: Palette,
    label: "Editorial portrait",
    prompt:
      "Create a clean editorial studio portrait of a minimalist espresso machine with dramatic rim lighting on charcoal stone.",
  },
  {
    icon: Wand2,
    label: "Campaign concept",
    prompt:
      "Design a minimalist launch poster for a wireless studio headphone brand — ask me any clarifying questions first.",
  },
];

export function StudioApp() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [username, setUsername] = useState<string | null>(null);

  const [selectedModelId, setSelectedModelId] = useState<string>(
    DEFAULT_GENERATE_MODEL_ID
  );
  const [conversations, setConversations] = useState<SavedConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [refineRef, setRefineRef] = useState<RefineRef | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  const [isStreaming, setIsStreaming] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [costSummary, setCostSummary] = useState<AgentGenerationSummary | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setConversations(loadConversations());
    const savedTheme =
      typeof window !== "undefined"
        ? window.localStorage.getItem("scriptshot_theme")
        : null;
    if (savedTheme === "light" || savedTheme === "dark") {
      setTheme(savedTheme);
    }
    fetch("/api/auth/session")
      .then((res) => res.json())
      .then((data: { authenticated?: boolean; authRequired?: boolean; username?: string | null }) => {
        setAuthRequired(Boolean(data.authRequired));
        setAuthenticated(Boolean(data.authenticated));
        setUsername(data.username ?? null);
      })
      .catch(() => {
        setAuthenticated(true);
      })
      .finally(() => {
        setAuthChecked(true);
      });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "light") {
      root.classList.remove("dark");
      root.classList.add("light");
    } else {
      root.classList.remove("light");
      root.classList.add("dark");
    }
    try {
      window.localStorage.setItem("scriptshot_theme", theme);
    } catch {
      // Ignore storage quota errors in private browsing mode.
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  const lastTurn = turns[turns.length - 1];
  const lastTurnText = lastTurn?.snapshot?.output_text;
  const lastTurnArtifactCount = lastTurn?.snapshot?.artifacts.length ?? 0;

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns.length, lastTurnText, lastTurnArtifactCount]);

  const refreshCostSummary = useCallback(async (conversationId: string) => {
    try {
      const res = await fetch(`/api/conversations/${encodeURIComponent(conversationId)}`);
      if (!res.ok) return;
      const data = (await res.json()) as ConversationDetailResponse;
      if (data.generationSummary) {
        setCostSummary(data.generationSummary);
      }
    } catch {
      // Cost badge is optional polish; never block the chat flow.
    }
  }, []);

  const persistConversation = useCallback(
    (conversationId: string, titleHint: string, lastResponseId?: string) => {
      setConversations((prev) => {
        const existing = prev.find((c) => c.id === conversationId);
        return upsertConversation(prev, {
          id: conversationId,
          title: existing?.title || makeConversationTitle(titleHint),
          lastResponseId: lastResponseId ?? existing?.lastResponseId,
          updatedAt: Date.now(),
        });
      });
    },
    []
  );

  /**
   * Reads an NDJSON stream line-by-line and invokes onSnapshot with each complete
   * snapshot (REPLACING UI state — never appending output_text).
   */
  const consumeNdjsonStream = useCallback(
    async (
      res: Response,
      onSnapshot: (snapshot: SerializedAgentSnapshot) => void,
      onError: (err: { code: string; message: string; status?: number }) => void
    ) => {
      if (!res.ok) {
        let message = `Request failed (${res.status})`;
        try {
          const body = await res.json();
          if (body?.error) message = body.error;
        } catch {
          // Keep status message.
        }
        onError({ code: `HTTP_${res.status}`, message, status: res.status });
        return;
      }

      if (!res.body) {
        onError({ code: "EMPTY_STREAM", message: "Server returned an empty stream." });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) continue;
          try {
            const event = JSON.parse(line) as StreamEvent;
            if (event.type === "snapshot" && event.snapshot) {
              onSnapshot(event.snapshot);
            } else if (event.type === "error" && event.error) {
              onError(event.error);
            }
          } catch {
            // Ignore malformed keepalive chunk.
          }
        }
      }
    },
    []
  );

  const sendPrompt = useCallback(
    async (override?: {
      input: string;
      attachments?: Attachment[];
      refine?: RefineRef | null;
    }) => {
      const text = (override ? override.input : prompt).trim();
      const usedAttachments = override ? override.attachments ?? [] : attachments;
      const usedRefine = override ? override.refine ?? null : refineRef;

      if (!text && usedAttachments.length === 0 && !usedRefine) return;
      if (isStreaming) return;

      const userTurnId = crypto.randomUUID();
      const assistantTurnId = crypto.randomUUID();

      const retryPayload = {
        input: text,
        attachments: usedAttachments,
        refine: usedRefine ?? undefined,
      };

      const userTurn: ChatTurn = {
        id: userTurnId,
        role: "user",
        text,
        attachments: usedAttachments,
        refine: usedRefine ?? undefined,
        createdAt: Date.now(),
      };

      const assistantTurn: ChatTurn = {
        id: assistantTurnId,
        role: "assistant",
        isStreaming: true,
        retryPayload,
        createdAt: Date.now(),
      };

      setTurns((prev) => [...prev, userTurn, assistantTurn]);
      if (!override) {
        setPrompt("");
        setAttachments([]);
        setRefineRef(null);
      }

      setHistoryError(null);
      setIsStreaming(true);
      setIsCancelling(false);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      let latestConvId = activeConversationId;

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId: activeConversationId ?? undefined,
            input: text,
            attachments: usedAttachments,
            refineArtifactId: usedRefine?.artifactId,
            modelId: selectedModelId,
          }),
          signal: controller.signal,
        });

        if (res.status === 401) {
          setAuthenticated(false);
          setAuthRequired(true);
          return;
        }

        await consumeNdjsonStream(
          res,
          (snapshot) => {
            if (snapshot.fal.conversation_id) {
              latestConvId = snapshot.fal.conversation_id;
              setActiveConversationId(latestConvId);
              persistConversation(latestConvId, text || "Media refinement", snapshot.id);
            }

            // CRITICAL: Replace snapshot entirely (do not append output_text).
            setTurns((prev) =>
              prev.map((t) =>
                t.id === assistantTurnId ? { ...t, snapshot } : t
              )
            );
          },
          (error) => {
            setTurns((prev) =>
              prev.map((t) =>
                t.id === assistantTurnId
                  ? { ...t, transportError: error, isStreaming: false }
                  : t
              )
            );
          }
        );
      } catch (err) {
        if (!controller.signal.aborted) {
          setTurns((prev) =>
            prev.map((t) =>
              t.id === assistantTurnId
                ? {
                    ...t,
                    transportError: {
                      code: "NETWORK_ERROR",
                      message:
                        err instanceof Error
                          ? err.message
                          : "Lost connection to the server.",
                    },
                    isStreaming: false,
                  }
                : t
            )
          );
        }
      } finally {
        abortControllerRef.current = null;
        setIsStreaming(false);
        setIsCancelling(false);
        setTurns((prev) =>
          prev.map((t) =>
            t.id === assistantTurnId ? { ...t, isStreaming: false } : t
          )
        );
        if (latestConvId) {
          void refreshCostSummary(latestConvId);
        }
      }
    },
    [
      activeConversationId,
      attachments,
      consumeNdjsonStream,
      isStreaming,
      persistConversation,
      prompt,
      refineRef,
      refreshCostSummary,
      selectedModelId,
    ]
  );

  const handleAnswer = useCallback(
    async (
      turnId: string,
      responseId: string,
      inputRequestId: string,
      answer: AgentAnswer
    ) => {
      if (isSubmittingAnswer) return;
      setIsSubmittingAnswer(true);
      setIsStreaming(true);

      setTurns((prev) =>
        prev.map((t) =>
          t.id === turnId
            ? {
                ...t,
                isStreaming: true,
                transportError: undefined,
                submittedAnswers: {
                  ...(t.submittedAnswers ?? {}),
                  [inputRequestId]: answer,
                },
              }
            : t
        )
      );

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const res = await fetch("/api/chat/answer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ responseId, inputRequestId, answer }),
          signal: controller.signal,
        });

        await consumeNdjsonStream(
          res,
          (snapshot) => {
            setTurns((prev) =>
              prev.map((t) => (t.id === turnId ? { ...t, snapshot } : t))
            );
          },
          (error) => {
            setTurns((prev) =>
              prev.map((t) =>
                t.id === turnId
                  ? { ...t, transportError: error, isStreaming: false }
                  : t
              )
            );
          }
        );
      } catch (err) {
        if (!controller.signal.aborted) {
          setTurns((prev) =>
            prev.map((t) =>
              t.id === turnId
                ? {
                    ...t,
                    transportError: {
                      code: "ANSWER_ERROR",
                      message:
                        err instanceof Error
                          ? err.message
                          : "Could not submit your response.",
                    },
                    isStreaming: false,
                  }
                : t
            )
          );
        }
      } finally {
        abortControllerRef.current = null;
        setIsSubmittingAnswer(false);
        setIsStreaming(false);
        setTurns((prev) =>
          prev.map((t) => (t.id === turnId ? { ...t, isStreaming: false } : t))
        );
        if (activeConversationId) {
          void refreshCostSummary(activeConversationId);
        }
      }
    },
    [activeConversationId, consumeNdjsonStream, isSubmittingAnswer, refreshCostSummary]
  );

  const handleCancel = useCallback(async (responseId: string) => {
    setIsCancelling(true);
    try {
      const res = await fetch("/api/chat/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ responseId }),
      });

      const data = await res.json();
      if (data?.snapshot) {
        const cancelledSnapshot = data.snapshot as SerializedAgentSnapshot;
        setTurns((prev) =>
          prev.map((t) =>
            t.snapshot?.id === responseId
              ? { ...t, snapshot: cancelledSnapshot, isStreaming: false }
              : t
          )
        );
      }
    } finally {
      abortControllerRef.current?.abort();
      setIsCancelling(false);
      setIsStreaming(false);
    }
  }, []);

  const handleNewChat = useCallback(() => {
    abortControllerRef.current?.abort();
    setActiveConversationId(null);
    setTurns([]);
    setPrompt("");
    setAttachments([]);
    setRefineRef(null);
    setCostSummary(null);
    setHistoryError(null);
    setIsStreaming(false);
    setIsCancelling(false);
  }, []);

  const handleSelectConversation = useCallback(async (conversationId: string) => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    setIsLoadingHistory(true);
    setHistoryError(null);
    setRefineRef(null);
    setAttachments([]);

    try {
      const res = await fetch(`/api/conversations/${encodeURIComponent(conversationId)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Could not load conversation.");
      }

      const detail = data as ConversationDetailResponse;
      setActiveConversationId(detail.id);
      setTurns(mapConversationItemsToTurns(detail.id, detail.items));
      setCostSummary(detail.generationSummary);
    } catch (err) {
      setHistoryError(
        err instanceof Error ? err.message : "Failed to load past session."
      );
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  const handleDeleteConversation = useCallback(
    (conversationId: string) => {
      setConversations((prev) => removeConversation(prev, conversationId));
      if (activeConversationId === conversationId) {
        handleNewChat();
      }
    },
    [activeConversationId, handleNewChat]
  );

  const handleRefine = useCallback((ref: RefineRef) => {
    setRefineRef(ref);
    setSelectedModelId((current) =>
      getAllowedModel(current)?.task === "image-to-image"
        ? current
        : DEFAULT_EDIT_MODEL_ID
    );
  }, []);

  const handleAddAttachment = useCallback((att: Attachment) => {
    setAttachments((prev) => [...prev, att]);
    if (att.kind === "image") {
      setSelectedModelId((current) =>
        getAllowedModel(current)?.task === "image-to-image"
          ? current
          : DEFAULT_EDIT_MODEL_ID
      );
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthenticated(false);
    setUsername(null);
    handleNewChat();
  }, [handleNewChat]);

  const handleRetry = useCallback(
    (turn: ChatTurn) => {
      if (!turn.retryPayload || isStreaming) return;
      void sendPrompt({
        input: turn.retryPayload.input,
        attachments: turn.retryPayload.attachments,
        refine: turn.retryPayload.refine ?? null,
      });
    },
    [isStreaming, sendPrompt]
  );

  if (!authChecked) {
    return (
      <div className="flex h-dvh w-screen items-center justify-center bg-[var(--bg-canvas)]">
        <Loader2 className="h-5 w-5 animate-spin text-[#7c5cff]" />
      </div>
    );
  }

  if (authRequired && !authenticated) {
    return (
      <LoginScreen
        theme={theme}
        onToggleTheme={toggleTheme}
        onSuccess={(user) => {
          setUsername(user);
          setAuthenticated(true);
        }}
      />
    );
  }

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-[var(--bg-canvas)] transition-colors">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        open={sidebarOpen}
        desktopOpen={desktopSidebarOpen}
        authRequired={authRequired}
        username={username}
        onCloseMobile={() => setSidebarOpen(false)}
        onToggleDesktop={() => setDesktopSidebarOpen((prev) => !prev)}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={handleDeleteConversation}
        onSignOut={handleSignOut}
      />

      {/* Main studio pane */}
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 px-4 backdrop-blur">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* Mobile drawer open button */}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] md:hidden"
              aria-label="Open sessions sidebar"
              title="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Desktop reopen button (shown only when sidebar is collapsed) */}
            {!desktopSidebarOpen && (
              <button
                type="button"
                onClick={() => setDesktopSidebarOpen(true)}
                className="hidden rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] md:inline-flex"
                aria-label="Open sidebar"
                title="Open sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}

            <h1 className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {activeConversationId
                ? conversations.find((c) => c.id === activeConversationId)?.title ??
                  "Active session"
                : "New studio session"}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {costSummary && costSummary.totalCount > 0 && (
              <div
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]"
                title={`${costSummary.totalCount} billed media item(s) in this session`}
              >
                <Coins className="h-3.5 w-3.5 text-amber-500" />
                <span>{formatNanoUsd(costSummary.totalCostNanoUsd)}</span>
              </div>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Scrollable chat thread */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          <div className="mx-auto w-full max-w-3xl space-y-6">
            {isLoadingHistory && (
              <div className="flex items-center justify-center gap-2 py-20 text-sm text-[#8d95aa]">
                <Loader2 className="h-4 w-4 animate-spin text-[#a78bfa]" />
                Loading session history…
              </div>
            )}

            {historyError && (
              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
                {historyError}
              </div>
            )}

            {/* Empty state with starter prompt chips */}
            {!isLoadingHistory && turns.length === 0 && (
              <div className="flex flex-col items-center justify-center py-14 text-center sm:py-20">
                <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#7c5cff]/30 bg-gradient-to-br from-[#7c5cff]/25 to-[#4f46e5]/15 text-[#c6b8ff] shadow-lg shadow-[#7c5cff]/10">
                  <Sparkles className="h-7 w-7" />
                </div>

                <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                  What are we shooting today?
                </h2>
                <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
                  Describe an image or edit. Attach a reference, answer quick
                  clarifying questions, and watch your assets stream live.
                </p>

                <div className="mt-8 grid w-full max-w-2xl gap-3 text-left sm:grid-cols-3">
                  {STARTER_PROMPTS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => void sendPrompt({ input: item.prompt })}
                        className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition hover:border-[#7c5cff]/50 hover:bg-[var(--bg-elevated)]"
                      >
                        <div className="mb-2.5 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-pill)] text-[#7c5cff] transition group-hover:bg-[#7c5cff]/18">
                          <Icon className="h-4 w-4" />
                        </div>
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {item.label}
                        </p>
                        <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
                          {item.prompt}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Message turns */}
            {!isLoadingHistory &&
              turns.map((turn) => (
                <ChatMessage
                  key={turn.id}
                  turn={turn}
                  isBusy={isStreaming}
                  isCancelling={isCancelling}
                  isSubmittingAnswer={isSubmittingAnswer}
                  onCancel={handleCancel}
                  onRefine={handleRefine}
                  onAnswer={handleAnswer}
                  onRetry={handleRetry}
                />
              ))}

            <div ref={scrollEndRef} />
          </div>
        </div>

        {/* Sticky composer footer */}
        <footer className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 px-4 py-3.5 backdrop-blur">
          <PromptComposer
            value={prompt}
            onChange={setPrompt}
            selectedModelId={selectedModelId}
            onModelChange={setSelectedModelId}
            attachments={attachments}
            onAddAttachment={handleAddAttachment}
            onRemoveAttachment={(id) =>
              setAttachments((prev) => prev.filter((a) => a.id !== id))
            }
            refineRef={refineRef}
            onClearRefine={() => setRefineRef(null)}
            onSubmit={() => void sendPrompt()}
            disabled={isStreaming}
          />
        </footer>
      </main>
    </div>
  );
}
