"use client"

import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import { Role } from "@prisma/client"
import { toast } from "sonner"
import { Menu, Plus, Bot, PanelLeftClose, PanelLeftOpen } from "lucide-react"
import {
  ConversationSidebar,
  ConversationSidebarContent,
  type ConversationSummary,
} from "@/components/chat/conversation-sidebar"
import {
  ChatMessages,
  type UiChatMessage,
} from "@/components/chat/chat-messages"
import { mapToUiMessages } from "@/components/chat/message-mapping"
import { ChatComposer } from "@/components/chat/chat-composer"
import { buildChatSuggestions } from "@/components/chat/chat-suggestions"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import type { ChatEvent } from "@/lib/ai/agent"

export interface ChatClientProps {
  initialConversations: ConversationSummary[]
  currentUser: {
    id: string
    name?: string | null
    email?: string
    role: Role
  }
}

export function ChatClient({
  initialConversations,
  currentUser,
}: ChatClientProps) {
  const [conversations, setConversations] =
    useState<ConversationSummary[]>(initialConversations)
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(initialConversations[0]?.id || null)
  const [messages, setMessages] = useState<UiChatMessage[]>([])
  const [isStreaming, setIsStreaming] = useState(false)
  const [isLoadingMessages, setIsLoadingMessages] = useState(() =>
    Boolean(initialConversations[0]?.id)
  )
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)

  // Synchronization refs to prevent race conditions and stale closures
  const activeConversationIdRef = useRef<string | null>(activeConversationId)
  const loadRequestIdRef = useRef<number>(0)
  const abortControllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId
  }, [activeConversationId])

  // Cleanup abort controller on component unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  // Refresh conversation list from server
  const refreshConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/conversations")
      if (res.ok) {
        const data = await res.json()
        setConversations(data.conversations || [])
      }
    } catch {
      // ignore background refresh error
    }
  }, [])

  // Load conversation messages with request ID tracking to prevent race conditions
  const loadConversationMessages = useCallback(
    async (conversationId: string) => {
      const reqId = ++loadRequestIdRef.current
      activeConversationIdRef.current = conversationId
      setIsLoadingMessages(true)

      try {
        const res = await fetch(`/api/chat/conversations/${conversationId}`)
        if (!res.ok) {
          throw new Error("Could not load conversation history.")
        }
        const data = await res.json()

        // Guard against race condition: discard if user switched conversations while loading
        if (
          loadRequestIdRef.current !== reqId ||
          activeConversationIdRef.current !== conversationId
        ) {
          return
        }

        const rawMessages = data.conversation?.messages || []
        const executions = data.conversation?.executions || []
        setMessages(mapToUiMessages(rawMessages, executions))
      } catch (err: unknown) {
        if (
          loadRequestIdRef.current === reqId &&
          activeConversationIdRef.current === conversationId
        ) {
          const msg =
            err instanceof Error ? err.message : "Error loading messages"
          toast.error(msg)
        }
      } finally {
        if (
          loadRequestIdRef.current === reqId &&
          activeConversationIdRef.current === conversationId
        ) {
          setIsLoadingMessages(false)
        }
      }
    },
    []
  )

  // Initial load of the first conversation on mount
  useEffect(() => {
    const firstId = initialConversations[0]?.id
    if (!firstId) {
      return
    }
    let ignore = false

    fetch(`/api/chat/conversations/${firstId}`)
      .then((res) => {
        if (!res.ok) throw new Error("Could not load conversation.")
        return res.json()
      })
      .then((data) => {
        if (ignore) return
        const rawMessages = data.conversation?.messages || []
        const executions = data.conversation?.executions || []
        setMessages(mapToUiMessages(rawMessages, executions))
      })
      .catch((err: unknown) => {
        if (ignore) return
        const msg =
          err instanceof Error ? err.message : "Error loading messages"
        toast.error(msg)
      })
      .finally(() => {
        if (!ignore) {
          setIsLoadingMessages(false)
        }
      })

    return () => {
      ignore = true
    }
  }, [initialConversations])

  const handleSelectConversation = (id: string) => {
    if (id === activeConversationId && messages.length > 0) return
    if (isStreaming) {
      abortControllerRef.current?.abort()
      setIsStreaming(false)
    }
    setActiveConversationId(id)
    setMessages([])
    setIsLoadingMessages(true)
    loadConversationMessages(id)
  }

  const handleNewConversation = () => {
    if (isStreaming) {
      abortControllerRef.current?.abort()
      setIsStreaming(false)
    }
    setActiveConversationId(null)
    setMessages([])
  }

  const handleCopyChat = useCallback(async () => {
    const transcript = messages
      .filter((m) => m.content?.trim())
      .map(
        (m) =>
          `${m.role === "USER" ? "You" : "AI HR Assistant"}:\n${m.content.trim()}`
      )
      .join("\n\n")

    if (!transcript) {
      toast.error("There are no messages to copy yet")
      return
    }

    try {
      await navigator.clipboard.writeText(transcript)
      toast.success("Chat copied to clipboard")
    } catch {
      toast.error("Could not copy the chat to clipboard")
    }
  }, [messages])

  const dynamicSuggestions = useMemo(
    () => buildChatSuggestions({ role: currentUser.role, messages }),
    [currentUser.role, messages]
  )

  const handleDeleteConversation = async (id: string) => {
    try {
      const res = await fetch(`/api/chat/conversations/${id}`, {
        method: "DELETE",
      })
      if (!res.ok) throw new Error("Could not delete conversation.")

      setConversations((prev) => prev.filter((c) => c.id !== id))
      if (activeConversationId === id) {
        const remaining = conversations.filter((c) => c.id !== id)
        const nextId = remaining[0]?.id || null
        setActiveConversationId(nextId)
        if (nextId) {
          loadConversationMessages(nextId)
        } else {
          setMessages([])
        }
      }
      toast.success("Conversation deleted")
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Delete error"
      toast.error(msg)
    }
  }

  const handleStopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
    setIsStreaming(false)
    toast.info("Response generation stopped")
  }, [])

  const sendMessage = useCallback(
    async (opts: { text?: string; retry?: boolean }) => {
      if (isStreaming) return

      const text = opts.text?.trim()
      const isRetry = opts.retry === true

      if (!isRetry && !text) return
      if (isRetry && !activeConversationIdRef.current) return

      setIsStreaming(true)

      const tempAssistantId = `asst-${Date.now()}`
      const tempUserId = `user-${Date.now()}`

      // Initial empty assistant message placeholder
      const assistantMsg: UiChatMessage = {
        id: tempAssistantId,
        role: "ASSISTANT",
        content: "",
        createdAt: new Date(),
        tools: [],
        confirmations: [],
        sources: [],
      }

      if (isRetry) {
        // Retry reuses the last persisted user turn; never duplicate the user bubble
        setMessages((prev) => [...prev, assistantMsg])
      } else {
        const userMsg: UiChatMessage = {
          id: tempUserId,
          role: "USER",
          content: text as string,
          createdAt: new Date(),
        }
        setMessages((prev) => [...prev, userMsg, assistantMsg])
      }

      const controller = new AbortController()
      abortControllerRef.current = controller

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify(
            isRetry
              ? { conversationId: activeConversationIdRef.current, retry: true }
              : {
                  conversationId: activeConversationId || undefined,
                  message: text,
                }
          ),
        })

        if (res.status === 429) {
          const data = await res.json().catch(() => ({}))
          throw new Error(
            data.error || "Too many messages. Try again in a moment."
          )
        }

        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          throw new Error(data.error || "Could not send your message.")
        }

        if (!res.body) {
          throw new Error("No response stream available")
        }

        const reader = res.body.getReader()
        const decoder = new TextDecoder("utf-8")
        let buffer = ""

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split("\n")
          // Keep incomplete trailing segment in buffer
          buffer = lines.pop() || ""

          for (const line of lines) {
            const trimmed = line.trim()
            if (!trimmed) continue

            try {
              const event = JSON.parse(trimmed) as ChatEvent

              // Handle metadata side-effects strictly outside state updaters
              if (event.type === "meta") {
                if (!activeConversationIdRef.current) {
                  activeConversationIdRef.current = event.conversationId
                  setActiveConversationId(event.conversationId)
                  void refreshConversations()
                }

                // Reconcile BOTH optimistic user and assistant message IDs
                const resolvedUserId = event.userMessageId || event.messageId
                const resolvedAsstId = event.assistantMessageId

                setMessages((prevMessages) =>
                  prevMessages.map((m) => {
                    if (m.id === tempUserId && resolvedUserId) {
                      return { ...m, id: resolvedUserId }
                    }
                    if (m.id === tempAssistantId && resolvedAsstId) {
                      return { ...m, id: resolvedAsstId }
                    }
                    return m
                  })
                )
                continue
              }

              // Pure state update for assistant message tokens, tools, confirmations, sources, and errors
              setMessages((prevMessages) => {
                const updated = [...prevMessages]
                const lastIdx = updated.length - 1
                if (lastIdx < 0) return updated

                const currentAsst = { ...updated[lastIdx] }

                if (event.type === "token") {
                  currentAsst.content =
                    (currentAsst.content || "") + event.value
                } else if (event.type === "tool_start") {
                  const tools = [...(currentAsst.tools || [])]
                  tools.push({
                    executionId: event.executionId,
                    toolName: event.toolName,
                    status: "running",
                  })
                  currentAsst.tools = tools
                } else if (event.type === "tool_end") {
                  const tools = (currentAsst.tools || []).map((t) =>
                    t.executionId === event.executionId
                      ? { ...t, status: event.status, summary: event.summary }
                      : t
                  )
                  currentAsst.tools = tools
                } else if (event.type === "confirmation") {
                  const confirmations = [...(currentAsst.confirmations || [])]
                  confirmations.push({
                    executionId: event.executionId,
                    toolName: event.toolName,
                    summary:
                      (event.payload as any)?.summary ||
                      `Confirm ${event.toolName}`,
                    details: (event.payload as any)?.details,
                  })
                  currentAsst.confirmations = confirmations
                } else if (event.type === "sources") {
                  currentAsst.sources = event.items
                } else if (event.type === "error") {
                  currentAsst.error = event.message
                }

                updated[lastIdx] = currentAsst
                return updated
              })
            } catch (jsonErr) {
              console.error("Failed to parse NDJSON line:", trimmed, jsonErr)
            }
          }
        }
      } catch (err: unknown) {
        // AbortError indicates intentional cancellation by user via Stop button or conversation switch
        if (err instanceof Error && err.name === "AbortError") {
          setMessages((prev) => {
            const updated = [...prev]
            const lastIdx = updated.length - 1
            if (lastIdx >= 0 && updated[lastIdx].role === "ASSISTANT") {
              const current = updated[lastIdx]
              updated[lastIdx] = {
                ...current,
                content: current.content
                  ? `${current.content}\n\n*Response stopped by user.*`
                  : "*Response stopped by user.*",
              }
            }
            return updated
          })
          return
        }

        const msg = err instanceof Error ? err.message : "Error sending message"
        toast.error(msg)

        setMessages((prev) => {
          const updated = [...prev]
          const lastIdx = updated.length - 1
          if (lastIdx >= 0) {
            updated[lastIdx] = {
              ...updated[lastIdx],
              error: msg,
            }
          }
          return updated
        })
      } finally {
        abortControllerRef.current = null
        setIsStreaming(false)
      }
    },
    [isStreaming, activeConversationId, refreshConversations]
  )

  const handleSendMessage = useCallback(
    (text: string) => {
      void sendMessage({ text })
    },
    [sendMessage]
  )

  const handleRetry = useCallback(
    (failedAssistantId?: string) => {
      if (isStreaming) return

      // Drop the failed assistant turn locally; the server reuses the persisted user turn
      setMessages((prev) => {
        if (failedAssistantId) {
          return prev.filter((m) => m.id !== failedAssistantId)
        }
        if (prev.length > 0 && prev[prev.length - 1].role === "ASSISTANT") {
          return prev.slice(0, -1)
        }
        return prev
      })

      void sendMessage({ retry: true })
    },
    [isStreaming, sendMessage]
  )

  const handleConfirmationResolved = useCallback(
    (executionId: string, result: { success: boolean; output?: any }) => {
      // Update local assistant message immediately to reflect resolution
      setMessages((prev) =>
        prev.map((m) => {
          if (m.role !== "ASSISTANT") return m

          const resolvedConfirmation = (m.confirmations || []).find(
            (c) => c.executionId === executionId
          )

          // Remove from pending confirmations
          const updatedConfirmations = (m.confirmations || []).filter(
            (c) => c.executionId !== executionId
          )

          // Add or update tool status in the traces
          const currentTools = m.tools || []
          const existingIdx = currentTools.findIndex(
            (t) => t.executionId === executionId
          )
          const resolvedToolStatus = result.success
            ? ("SUCCESS" as const)
            : ("DENIED" as const)
          const resolvedSummary =
            result.output?.summary ||
            (result.success
              ? "Operation approved & executed"
              : "Operation denied")

          const updatedTools = [...currentTools]
          if (existingIdx >= 0) {
            updatedTools[existingIdx] = {
              ...updatedTools[existingIdx],
              status: resolvedToolStatus,
              summary: resolvedSummary,
            }
          } else {
            updatedTools.push({
              executionId,
              toolName: resolvedConfirmation?.toolName || "Operation",
              status: resolvedToolStatus,
              summary: resolvedSummary,
            })
          }

          return {
            ...m,
            confirmations:
              updatedConfirmations.length > 0
                ? updatedConfirmations
                : undefined,
            tools: updatedTools.length > 0 ? updatedTools : undefined,
          }
        })
      )

      // Refresh conversation data from server
      if (activeConversationId) {
        setTimeout(() => {
          loadConversationMessages(activeConversationId)
        }, 600)
      }
    },
    [activeConversationId, loadConversationMessages]
  )

  return (
    <div className="flex h-full w-full overflow-hidden bg-background">
      {/* Desktop Docked Sidebar */}
      <ConversationSidebar
        conversations={conversations}
        activeId={activeConversationId || undefined}
        onSelect={handleSelectConversation}
        onNew={handleNewConversation}
        onDelete={handleDeleteConversation}
        onCopyChat={handleCopyChat}
        isCopyDisabled={messages.length === 0}
        isLoading={isLoadingMessages}
        collapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(true)}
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
              handleSelectConversation(id)
              setMobileDrawerOpen(false)
            }}
            onNew={() => {
              handleNewConversation()
              setMobileDrawerOpen(false)
            }}
            onDelete={handleDeleteConversation}
            onCopyChat={handleCopyChat}
            isCopyDisabled={messages.length === 0}
            isLoading={isLoadingMessages}
          />
        </SheetContent>
      </Sheet>

      {/* Main Chat Shell */}
      <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
        {/* Chat Header Bar */}
        <div className="flex h-13 shrink-0 items-center justify-between border-b bg-card/40 px-4 backdrop-blur-xs">
          <div className="flex items-center gap-2.5">
            {/* Mobile Drawer Trigger */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileDrawerOpen(true)}
              className="-ml-1 size-8 shrink-0 text-muted-foreground hover:text-foreground md:hidden"
            >
              <Menu className="size-4" />
              <span className="sr-only">Toggle conversations</span>
            </Button>

            {/* Desktop Sidebar Toggle */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsSidebarCollapsed((prev) => !prev)}
              className="-ml-1 hidden size-8 shrink-0 text-muted-foreground hover:text-foreground md:flex"
              title={
                isSidebarCollapsed
                  ? "Expand conversations sidebar"
                  : "Collapse conversations sidebar"
              }
            >
              {isSidebarCollapsed ? (
                <PanelLeftOpen className="size-4" />
              ) : (
                <PanelLeftClose className="size-4" />
              )}
              <span className="sr-only">Toggle conversations sidebar</span>
            </Button>

            <div className="flex size-7 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary shadow-2xs">
              <Bot className="size-4" />
            </div>

            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-foreground">
                  AI Assistant
                </span>
                <span className="inline-flex size-1.5 animate-pulse rounded-full bg-emerald-500" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* <Button
              size="sm"
              variant="outline"
              onClick={handleNewConversation}
              className="h-7.5 gap-1 text-xs px-2.5 shadow-2xs"
            >
              <Plus className="size-3.5" />
              <span className="hidden sm:inline">New Thread</span>
            </Button> */}
          </div>
        </div>

        {/* Message Thread (Single Bounded Owner) */}
        <ChatMessages
          messages={messages}
          isLoading={isLoadingMessages}
          isStreaming={isStreaming}
          onRetry={handleRetry}
          onConfirmationResolved={handleConfirmationResolved}
        />

        {/* Fixed Bounded Composer */}
        <div className="mx-auto w-full max-w-5xl shrink-0 px-4 pb-3 sm:px-6 md:px-8 xl:max-w-6xl 2xl:max-w-7xl">
          <ChatComposer
            onSend={handleSendMessage}
            onStop={handleStopStreaming}
            isLoading={isStreaming}
            role={currentUser.role}
            suggestions={dynamicSuggestions}
          />
        </div>
      </div>
    </div>
  )
}
