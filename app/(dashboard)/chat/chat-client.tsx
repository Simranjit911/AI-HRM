"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Role } from "@prisma/client";
import { toast } from "sonner";
import { Sparkles, Menu, Plus, Bot, ShieldCheck } from "lucide-react";
import {
  ConversationSidebar,
  ConversationSidebarContent,
  type ConversationSummary,
} from "@/components/chat/conversation-sidebar";
import {
  ChatMessages,
  type UiChatMessage,
} from "@/components/chat/chat-messages";
import { ChatComposer } from "@/components/chat/chat-composer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
    const isUser = m.role === "USER";

    // Strictly attach tool executions and confirmations only to assistant messages
    const relatedExecutions = isUser
      ? []
      : executions.filter((e: any) => e.messageId === m.id);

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
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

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

              // Reconcile BOTH optimistic user and assistant message IDs
              const resolvedUserId = event.userMessageId || event.messageId;
              const resolvedAsstId = event.assistantMessageId;

              setMessages((prevMessages) =>
                prevMessages.map((m) => {
                  if (m.id === tempUserId && resolvedUserId) {
                    return { ...m, id: resolvedUserId };
                  }
                  if (m.id === tempAssistantId && resolvedAsstId) {
                    return { ...m, id: resolvedAsstId };
                  }
                  return m;
                })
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
        setMessages((prev) => {
          const updated = [...prev];
          const lastIdx = updated.length - 1;
          if (lastIdx >= 0 && updated[lastIdx].role === "ASSISTANT") {
            const current = updated[lastIdx];
            updated[lastIdx] = {
              ...current,
              content: current.content
                ? `${current.content}\n\n*Response stopped by user.*`
                : "*Response stopped by user.*",
            };
          }
          return updated;
        });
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
    executionId: string,
    result: { success: boolean; output?: any }
  ) => {
    // Update local assistant message immediately to reflect resolution
    setMessages((prev) =>
      prev.map((m) => {
        if (m.role !== "ASSISTANT") return m;

        // Remove from pending confirmations
        const updatedConfirmations = (m.confirmations || []).filter(
          (c) => c.executionId !== executionId
        );

        // Add or update tool status in the traces
        const currentTools = m.tools || [];
        const existingIdx = currentTools.findIndex((t) => t.executionId === executionId);
        const resolvedToolStatus = result.success ? ("SUCCESS" as const) : ("DENIED" as const);
        const resolvedSummary = result.output?.summary || (result.success ? "Operation approved & executed" : "Operation denied");

        const updatedTools = [...currentTools];
        if (existingIdx >= 0) {
          updatedTools[existingIdx] = {
            ...updatedTools[existingIdx],
            status: resolvedToolStatus,
            summary: resolvedSummary,
          };
        } else {
          updatedTools.push({
            executionId,
            toolName: "Operation",
            status: resolvedToolStatus,
            summary: resolvedSummary,
          });
        }

        return {
          ...m,
          confirmations: updatedConfirmations.length > 0 ? updatedConfirmations : undefined,
          tools: updatedTools.length > 0 ? updatedTools : undefined,
        };
      })
    );

    // Refresh conversation data from server
    if (activeConversationId) {
      setTimeout(() => {
        loadConversationMessages(activeConversationId);
      }, 600);
    }
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-background">
      {/* Desktop Docked Sidebar */}
      <ConversationSidebar
        conversations={conversations}
        activeId={activeConversationId || undefined}
        onSelect={handleSelectConversation}
        onNew={handleNewConversation}
        onDelete={handleDeleteConversation}
        isLoading={isLoadingMessages}
      />

      {/* Mobile Drawer (Sheet) */}
      <Sheet open={mobileDrawerOpen} onOpenChange={setMobileDrawerOpen}>
        <SheetContent side="left" className="w-80 p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Conversations</SheetTitle>
          </SheetHeader>
          <ConversationSidebarContent
            conversations={conversations}
            activeId={activeConversationId || undefined}
            onSelect={(id) => {
              handleSelectConversation(id);
              setMobileDrawerOpen(false);
            }}
            onNew={() => {
              handleNewConversation();
              setMobileDrawerOpen(false);
            }}
            onDelete={handleDeleteConversation}
            isLoading={isLoadingMessages}
          />
        </SheetContent>
      </Sheet>

      {/* Main Chat Shell */}
      <div className="flex flex-1 flex-col h-full min-h-0 overflow-hidden">
        {/* Chat Header Bar */}
        <div className="flex h-13 shrink-0 items-center justify-between border-b px-4 bg-card/40 backdrop-blur-xs">
          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileDrawerOpen(true)}
              className="md:hidden size-8 -ml-1 text-muted-foreground hover:text-foreground"
            >
              <Menu className="size-4" />
              <span className="sr-only">Toggle conversations</span>
            </Button>

            <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary border border-primary/20 shadow-2xs">
              <Bot className="size-4" />
            </div>

            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-foreground">AI HR Assistant</span>
                <span className="inline-flex size-1.5 rounded-full bg-emerald-500 animate-pulse" />
              </div>
              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                <ShieldCheck className="size-3 text-primary" />
                Role-aware & RBAC protected
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-[10px] font-mono capitalize hidden sm:inline-flex">
              {currentUser.role.toLowerCase().replace("_", " ")}
            </Badge>

            <Button
              size="sm"
              variant="outline"
              onClick={handleNewConversation}
              className="h-7.5 gap-1 text-xs px-2.5 shadow-2xs"
            >
              <Plus className="size-3.5" />
              <span className="hidden sm:inline">New Thread</span>
            </Button>
          </div>
        </div>

        {/* Message Thread (Single Bounded Owner) */}
        <ChatMessages
          messages={messages}
          isStreaming={isStreaming}
          onRetry={handleRetry}
          onConfirmationResolved={handleConfirmationResolved}
        />

        {/* Fixed Bounded Composer */}
        <div className="w-full shrink-0 max-w-3xl mx-auto">
          <ChatComposer
            onSend={handleSendMessage}
            onStop={handleStopStreaming}
            isLoading={isStreaming}
            role={currentUser.role}
          />
        </div>
      </div>
    </div>
  );
}
