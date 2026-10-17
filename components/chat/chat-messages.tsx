"use client";

import { Sparkles, User, AlertCircle, RefreshCw } from "lucide-react";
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
  isStreaming?: boolean;
  onRetry?: () => void;
  onConfirmationResolved?: (executionId: string, result: { success: boolean; output?: any }) => void;
}

export function ChatMessages({
  messages,
  onRetry,
  onConfirmationResolved,
}: ChatMessagesProps) {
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
    <MessageScrollerProvider autoScroll>
      <MessageScroller className="flex-1 min-h-0">
        <MessageScrollerViewport className="p-4 md:p-6">
          <MessageScrollerContent className="gap-6 max-w-3xl mx-auto w-full">
            {messages.map((msg) => {
              const isUser = msg.role === "USER";

              return (
                <MessageScrollerItem
                  key={msg.id}
                  messageId={msg.id}
                  scrollAnchor={isUser}
                >
                  <Message align={isUser ? "end" : "start"} className="gap-3">
                    {!isUser && (
                      <MessageAvatar className="size-7 rounded-lg border bg-primary/10 text-primary shadow-xs shrink-0 mt-0.5">
                        <Sparkles className="size-3.5" />
                      </MessageAvatar>
                    )}

                    <MessageContent className="max-w-[85%] md:max-w-[75%] gap-2.5">
                      {/* Tool Execution Traces — Assistant turn only */}
                      {!isUser && msg.tools && msg.tools.length > 0 && (
                        <div className="flex flex-col gap-1 pb-1 w-full">
                          {msg.tools.map((t) => (
                            <ToolStatusChip key={t.executionId} tool={t} />
                          ))}
                        </div>
                      )}

                      {/* Confirmation Cards — Assistant turn only */}
                      {!isUser && msg.confirmations && msg.confirmations.length > 0 && (
                        <div className="flex flex-col gap-2 w-full">
                          {msg.confirmations.map((conf) => (
                            <ConfirmationCard
                              key={conf.executionId}
                              confirmation={conf}
                              onResolved={(res) => onConfirmationResolved?.(conf.executionId, res)}
                            />
                          ))}
                        </div>
                      )}

                      {/* Message Bubble */}
                      {msg.content && (
                        <Bubble
                          variant={isUser ? "default" : "outline"}
                          align={isUser ? "end" : "start"}
                          className="shadow-2xs"
                        >
                          <BubbleContent
                            className={
                              isUser
                                ? "bg-primary text-primary-foreground font-medium text-xs leading-relaxed break-words whitespace-pre-wrap"
                                : "bg-card text-foreground"
                            }
                          >
                            {isUser ? (
                              msg.content
                            ) : (
                              <Markdown content={msg.content} className="space-y-1" />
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
                              onClick={onRetry}
                              className="h-6 gap-1 px-2 text-xs hover:bg-destructive/20"
                            >
                              <RefreshCw className="size-3" />
                              Retry
                            </Button>
                          )}
                        </div>
                      )}
                    </MessageContent>

                    {isUser && (
                      <MessageAvatar className="size-7 rounded-lg border bg-muted text-muted-foreground shadow-xs shrink-0 mt-0.5">
                        <User className="size-3.5" />
                      </MessageAvatar>
                    )}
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
