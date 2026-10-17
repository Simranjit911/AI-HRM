"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Role } from "@prisma/client";
import { toast } from "sonner";
import {
  ConversationSidebar,
  type ConversationSummary,
} from "@/components/chat/conversation-sidebar";
import {
  ChatMessages,
  type UiChatMessage,
} from "@/components/chat/chat-messages";
import { ChatComposer } from "@/components/chat/chat-composer";
import type { ChatEvent } from "@/lib/ai/agent";

export interface ChatClientProps {
  initialConversations: ConversationSummary[];
  currentUser: {
    id: string;
    name?: string | null;
    email?: string;
    role: Role;
  };
}

function mapToUiMessages(rawMessages: any[], executions: any[]): UiChatMessage[] {
  return rawMessages.map((m: any) => {
    const relatedExecutions = executions.filter(
      (e: any) => e.messageId === m.id
    );

    const tools = relatedExecutions
      .filter((e: any) => e.status !== "CONFIRMATION_REQUIRED")
      .map((e: any) => ({
        executionId: e.id,
        toolName: e.toolName,
        status: e.status,
        summary:
          e.output?.summary ||
          e.output?.message ||
          `${e.toolName} ${e.status.toLowerCase()}`,
      }));

    const confirmations = relatedExecutions
      .filter((e: any) => e.status === "CONFIRMATION_REQUIRED")
      .map((e: any) => ({
        executionId: e.id,
        toolName: e.toolName,
        summary: e.output?.summary || `Confirm ${e.toolName}`,
        details: e.output?.details || e.input,
      }));

    return {
      id: m.id,
      role: m.role,
      content: m.content,
      createdAt: m.createdAt,
      sources: m.sources || undefined,
      tools: tools.length > 0 ? tools : undefined,
      confirmations: confirmations.length > 0 ? confirmations : undefined,
    };
  });
}

export function ChatClient({ initialConversations, currentUser }: ChatClientProps) {
  const [conversations, setConversations] = useState<ConversationSummary[]>(initialConversations);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    initialConversations[0]?.id || null
  );
  const [messages, setMessages] = useState<UiChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(
    () => Boolean(initialConversations[0]?.id)
  );
  const [lastUserMessage, setLastUserMessage] = useState<string | null>(null);

  // Synchronization refs to prevent race conditions and stale closures
  const activeConversationIdRef = useRef<string | null>(activeConversationId);
  const loadRequestIdRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  // Cleanup abort controller on component unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  // Refresh conversation list from server
  const refreshConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/conversations");
      if (res.ok) {
        const data = await res.json();
        setConversations(data.conversations || []);
      }
    } catch {
      // ignore background refresh error
    }
  }, []);

  // Load conversation messages with request ID tracking to prevent race conditions
  const loadConversationMessages = useCallback(async (conversationId: string) => {
    const reqId = ++loadRequestIdRef.current;
    activeConversationIdRef.current = conversationId;
    setIsLoadingMessages(true);

    try {
      const res = await fetch(`/api/chat/conversations/${conversationId}`);
      if (!res.ok) {
        throw new Error("Failed to load conversation history");
      }
      const data = await res.json();

      // Guard against race condition: discard if user switched conversations while loading
      if (
        loadRequestIdRef.current !== reqId ||
        activeConversationIdRef.current !== conversationId
      ) {
        return;
      }

      const rawMessages = data.conversation?.messages || [];
      const executions = data.conversation?.executions || [];
      setMessages(mapToUiMessages(rawMessages, executions));
    } catch (err: unknown) {
      if (
        loadRequestIdRef.current === reqId &&
        activeConversationIdRef.current === conversationId
      ) {
        const msg = err instanceof Error ? err.message : "Error loading messages";
        toast.error(msg);
      }
    } finally {
      if (
        loadRequestIdRef.current === reqId &&
        activeConversationIdRef.current === conversationId
      ) {
        setIsLoadingMessages(false);
      }
    }
  }, []);

  // Initial load of the first conversation on mount
  useEffect(() => {
    const firstId = initialConversations[0]?.id;
    if (!firstId) {
      return;
    }
    let ignore = false;

    fetch(`/api/chat/conversations/${firstId}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load initial conversation");
        return res.json();
      })
      .then((data) => {
        if (ignore) return;
        const rawMessages = data.conversation?.messages || [];
        const executions = data.conversation?.executions || [];
        setMessages(mapToUiMessages(rawMessages, executions));
      })
      .catch((err: unknown) => {
        if (ignore) return;
        const msg = err instanceof Error ? err.message : "Error loading messages";
        toast.error(msg);
      })
      .finally(() => {
        if (!ignore) {
          setIsLoadingMessages(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [initialConversations]);

  const handleSelectConversation = (id: string) => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    setActiveConversationId(id);
    loadConversationMessages(id);
  };

  const handleNewConversation = () => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    setActiveConversationId(null);
    setMessages([]);
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      const res = await fetch(`/api/chat/conversations/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete conversation");

      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        const remaining = conversations.filter((c) => c.id !== id);
        const nextId = remaining[0]?.id || null;
        setActiveConversationId(nextId);
        if (nextId) {
          loadConversationMessages(nextId);
        } else {
          setMessages([]);
        }
      }
      toast.success("Conversation deleted");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Delete error";
      toast.error(msg);
    }
  };

  const handleStopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    toast.info("Response generation stopped");
  }, []);

  const handleSendMessage = async (text: string) => {
    if (isStreaming || !text.trim()) return;

    setLastUserMessage(text);
    setIsStreaming(true);

    const tempUserId = `user-${Date.now()}`;
    const tempAssistantId = `asst-${Date.now()}`;

    // 1. Optimistic user message
    const userMsg: UiChatMessage = {
      id: tempUserId,
      role: "USER",
      content: text,
      createdAt: new Date(),
    };

    // 2. Initial empty assistant message placeholder
    const assistantMsg: UiChatMessage = {
      id: tempAssistantId,
      role: "ASSISTANT",
      content: "",
      createdAt: new Date(),
      tools: [],
      confirmations: [],
      sources: [],
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          conversationId: activeConversationId || undefined,
          message: text,
        }),
      });

      if (res.status === 429) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Rate limit exceeded. Please wait a moment.");
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `HTTP ${res.status}: Failed to send message`);
      }

      if (!res.body) {
        throw new Error("No response stream available");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        // Keep incomplete trailing segment in buffer
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          try {
            const event = JSON.parse(trimmed) as ChatEvent;

            // Handle metadata side-effects strictly outside state updaters
            if (event.type === "meta") {
              if (!activeConversationIdRef.current) {
                activeConversationIdRef.current = event.conversationId;
                setActiveConversationId(event.conversationId);
                void refreshConversations();
              }

              // Reconcile optimistic user message ID purely
              setMessages((prevMessages) =>
                prevMessages.map((m) =>
                  m.id === tempUserId ? { ...m, id: event.messageId } : m
                )
              );
              continue;
            }

            // Pure state update for assistant message tokens, tools, confirmations, sources, and errors
            setMessages((prevMessages) => {
              const updated = [...prevMessages];
              const lastIdx = updated.length - 1;
              if (lastIdx < 0) return updated;

              const currentAsst = { ...updated[lastIdx] };

              if (event.type === "token") {
                currentAsst.content = (currentAsst.content || "") + event.value;
              } else if (event.type === "tool_start") {
                const tools = [...(currentAsst.tools || [])];
                tools.push({
                  executionId: event.executionId,
                  toolName: event.toolName,
                  status: "running",
                });
                currentAsst.tools = tools;
              } else if (event.type === "tool_end") {
                const tools = (currentAsst.tools || []).map((t) =>
                  t.executionId === event.executionId
                    ? { ...t, status: event.status, summary: event.summary }
                    : t
                );
                currentAsst.tools = tools;
              } else if (event.type === "confirmation") {
                const confirmations = [...(currentAsst.confirmations || [])];
                confirmations.push({
                  executionId: event.executionId,
                  toolName: event.toolName,
                  summary: (event.payload as any)?.summary || `Confirm ${event.toolName}`,
                  details: (event.payload as any)?.details,
                });
                currentAsst.confirmations = confirmations;
              } else if (event.type === "sources") {
                currentAsst.sources = event.items;
              } else if (event.type === "error") {
                currentAsst.error = event.message;
              }

              updated[lastIdx] = currentAsst;
              return updated;
            });
          } catch (jsonErr) {
            console.error("Failed to parse NDJSON line:", trimmed, jsonErr);
          }
        }
      }
    } catch (err: unknown) {
      // AbortError indicates intentional cancellation by user via Stop button or conversation switch
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }

      const msg = err instanceof Error ? err.message : "Error sending message";
      toast.error(msg);

      setMessages((prev) => {
        const updated = [...prev];
        const lastIdx = updated.length - 1;
        if (lastIdx >= 0) {
          updated[lastIdx] = {
            ...updated[lastIdx],
            error: msg,
          };
        }
        return updated;
      });
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleRetry = () => {
    if (lastUserMessage) {
      handleSendMessage(lastUserMessage);
    }
  };

  const handleConfirmationResolved = (
    _executionId: string,
    result: { success: boolean; output?: any }
  ) => {
    // If confirmation completed successfully, refresh conversation to show updated server records
    if (result.success && activeConversationId) {
      setTimeout(() => {
        loadConversationMessages(activeConversationId);
      }, 800);
    }
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-background">
      {/* Conversation History Sidebar */}
      <ConversationSidebar
        conversations={conversations}
        activeId={activeConversationId || undefined}
        onSelect={handleSelectConversation}
        onNew={handleNewConversation}
        onDelete={handleDeleteConversation}
        isLoading={isLoadingMessages}
      />

      {/* Main Chat Area */}
      <div className="flex flex-1 flex-col h-full overflow-hidden">
        <ChatMessages
          messages={messages}
          isStreaming={isStreaming}
          onRetry={handleRetry}
          onConfirmationResolved={handleConfirmationResolved}
        />

        <ChatComposer
          onSend={handleSendMessage}
          onStop={handleStopStreaming}
          isLoading={isStreaming}
          role={currentUser.role}
        />
      </div>
    </div>
  );
}
