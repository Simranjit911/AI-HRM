"use client";

import { Sparkles, AlertCircle, RefreshCw, Loader2 } from "lucide-react";
import { Message, MessageAvatar, MessageContent } from "@/components/ui/message";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import {
  MessageScrollerProvider,
  MessageScroller,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerButton,
} from "@/components/ui/message-scroller";
import { ToolStatusChip, type ToolStatusState } from "./tool-status-chip";
import { ConfirmationCard, type ConfirmationPayload } from "./confirmation-card";
import { CitationPill, type CitationItem } from "./citation-pill";
import { Markdown } from "./markdown";
import { cn } from "cn";

export interface UiChatMessage {
  id: string;
  role: "USER" | "ASSISTANT" | "SYSTEM";
  content: string;
  createdAt?: string | Date;
  tools?: ToolStatusState[];
  confirmations?: ConfirmationPayload[];
  sources?: CitationItem[];
  error?: string;
}

export interface ChatMessagesProps {
  messages: UiChatMessage[];
  isLoading?: boolean;
  isStreaming?: boolean;
  onRetry?: (assistantMessageId: string) => void;
  onConfirmationResolved?: (executionId: string, result: { success: boolean; output?: any }) => void;
}

export function ChatMessages({
  messages,
  isLoading,
  isStreaming,
  onRetry,
  onConfirmationResolved,
}: ChatMessagesProps) {
  if (isLoading) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-muted-foreground animate-in fade-in-50 duration-200">
        <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-3 shadow-xs">
          <Loader2 className="size-5 animate-spin" />
        </div>
        <h3 className="text-sm font-semibold text-foreground">Loading conversation…</h3>
        <p className="text-xs text-muted-foreground mt-0.5">Retrieving conversation history</p>
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-muted-foreground">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-3">
          <Sparkles className="size-6" />
        </div>
        <h3 className="text-base font-semibold text-foreground">Secure HR Assistant</h3>
        <p className="text-xs max-w-sm text-muted-foreground mt-1">
          Ask questions about company policies, check your leave balances, view attendance, or request HR operations.
        </p>
      </div>
    );
  }

  return (
    <MessageScrollerProvider autoScroll={false} defaultScrollPosition="end">
      <MessageScroller className="flex-1 min-h-0">
        <MessageScrollerViewport className="p-3 sm:p-5 md:p-6">
          <MessageScrollerContent className="gap-6 w-full max-w-5xl xl:max-w-6xl 2xl:max-w-7xl mx-auto px-4 sm:px-6 md:px-8">
            {messages.map((msg, idx) => {
              const isUser = msg.role === "USER";
              const isLast = idx === messages.length - 1;
              const isAssistantStreaming = !isUser && isLast && Boolean(isStreaming);
              const hasTools = Boolean(msg.tools && msg.tools.length > 0);
              const hasConfirmations = Boolean(msg.confirmations && msg.confirmations.length > 0);
              const hasContent = Boolean(msg.content && msg.content.trim().length > 0);
              const showThinkingPlaceholder =
                isAssistantStreaming && !hasContent && !hasTools && !hasConfirmations;
              const showGeneratingDots = isAssistantStreaming && !hasContent && hasTools;

              return (
                <MessageScrollerItem
                  key={msg.id}
                  messageId={msg.id}
                  scrollAnchor={false}
                >
                  <Message
                    align={isUser ? "end" : "start"}
                    className={cn("gap-3", isUser ? "" : "items-start")}
                  >
                    {!isUser && (
                      <MessageAvatar className="size-7 rounded-lg border bg-primary/10 text-primary shadow-xs shrink-0 mt-0.5">
                        <Sparkles className="size-3.5" />
                      </MessageAvatar>
                    )}

                    <MessageContent
                      className={cn(
                        "max-w-[88%] sm:max-w-[82%] gap-2.5",
                        isUser ? "items-end" : "items-start"
                      )}
                    >
                      {/* Tool Execution Traces — Assistant turn only */}
                      {!isUser && hasTools && (
                        <div className="flex flex-col gap-1 pb-1 w-full">
                          {msg.tools!.map((t) => (
                            <ToolStatusChip key={t.executionId} tool={t} />
                          ))}
                        </div>
                      )}

                      {/* Confirmation Cards — Assistant turn only */}
                      {!isUser && hasConfirmations && (
                        <div className="flex flex-col gap-2 w-full">
                          {msg.confirmations!.map((conf) => (
                            <ConfirmationCard
                              key={conf.executionId}
                              confirmation={conf}
                              onResolved={(res) => onConfirmationResolved?.(conf.executionId, res)}
                            />
                          ))}
                        </div>
                      )}

                      {/* Active Thinking State during early streaming */}
                      {showThinkingPlaceholder && (
                        <div className="flex items-center gap-2.5 rounded-lg border border-border/50 bg-card/60 px-3.5 py-2.5 text-xs text-muted-foreground shadow-2xs">
                          <span className="flex size-2 rounded-full bg-primary animate-ping" />
                          <span className="text-xs font-medium text-foreground/80">Thinking…</span>
                        </div>
                      )}

                      {/* Active Generating State after tool completes */}
                      {showGeneratingDots && (
                        <div className="flex items-center gap-1.5 py-1 px-1 text-xs text-muted-foreground">
                          <span className="size-1.5 rounded-full bg-primary/60 animate-bounce [animation-delay:-0.3s]" />
                          <span className="size-1.5 rounded-full bg-primary/60 animate-bounce [animation-delay:-0.15s]" />
                          <span className="size-1.5 rounded-full bg-primary/60 animate-bounce" />
                          <span className="text-[11px] text-muted-foreground ml-1">Formulating response…</span>
                        </div>
                      )}

                      {/* Message Bubble */}
                      {hasContent && (
                        <Bubble
                          variant={isUser ? "default" : "outline"}
                          align={isUser ? "end" : "start"}
                          className="shadow-2xs"
                        >
                          <BubbleContent
                            className={
                              isUser
                                ? "bg-primary text-primary-foreground font-medium text-xs leading-relaxed break-words whitespace-pre-wrap px-3.5 py-2.5 rounded-2xl rounded-tr-xs"
                                : "bg-card text-foreground px-4 py-3 rounded-2xl rounded-tl-xs border-border/60"
                            }
                          >
                            {isUser ? (
                              msg.content
                            ) : (
                              <>
                                <Markdown content={msg.content} className="space-y-1.5" />
                                {isAssistantStreaming && (
                                  <span className="inline-block size-1.5 rounded-full bg-primary animate-pulse ml-1.5 align-baseline" />
                                )}
                              </>
                            )}
                          </BubbleContent>
                        </Bubble>
                      )}

                      {/* Citations */}
                      {msg.sources && msg.sources.length > 0 && (
                        <div className="flex flex-col gap-1 pt-1">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                            Sources
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.sources.map((s, idx) => (
                              <CitationPill key={`${s.documentId}-${idx}`} source={s} />
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Error state */}
                      {msg.error && (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive">
                          <div className="flex items-center gap-2">
                            <AlertCircle className="size-4 shrink-0" />
                            <span>{msg.error}</span>
                          </div>
                          {onRetry && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => onRetry(msg.id)}
                              className="h-6 gap-1 px-2 text-xs hover:bg-destructive/20"
                            >
                              <RefreshCw className="size-3" />
                              Retry
                            </Button>
                          )}
                        </div>
                      )}
                    </MessageContent>
                  </Message>
                </MessageScrollerItem>
              );
            })}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton />
      </MessageScroller>
    </MessageScrollerProvider>
  );
}
