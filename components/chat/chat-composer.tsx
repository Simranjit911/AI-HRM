"use client";

import { useState, useRef, useEffect } from "react";
import { ArrowUp, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export interface ChatComposerProps {
  onSend: (message: string) => void;
  onStop?: () => void;
  isLoading: boolean;
  role?: string;
}

export function ChatComposer({ onSend, onStop, isLoading, role }: ChatComposerProps) {
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isLoading && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isLoading]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;
    onSend(input.trim());
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    } else if (e.key === "Escape" && isLoading && onStop) {
      e.preventDefault();
      onStop();
    }
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    // Auto-expand textarea
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
  };

  const promptSuggestions =
    role === "SYSTEM_ADMIN"
      ? [
          "Check today's leave approval queue",
          "Search active employees in Engineering",
          "What company policies are currently indexed?",
        ]
      : role === "MANAGER"
        ? [
            "Show today's team attendance",
            "Are there any pending leave requests for my team?",
            "What is our policy on compassionate leave?",
          ]
        : [
            "What is my remaining leave balance?",
            "Show my attendance record for this month",
            "How do I request an attendance correction?",
          ];

  return (
    <div className="flex flex-col gap-2 p-4 border-t bg-background/95 backdrop-blur-xs">
      {/* Suggestion pills if input is empty */}
      {input.length === 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {promptSuggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={isLoading}
              onClick={() => onSend(suggestion)}
              className="shrink-0 rounded-full border border-border/80 bg-muted/40 px-3 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-muted hover:text-foreground disabled:opacity-50"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="relative flex items-end gap-2 rounded-2xl border bg-muted/30 p-1.5 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
        <Textarea
          ref={textareaRef}
          value={input}
          onChange={handleTextChange}
          onKeyDown={handleKeyDown}
          placeholder={isLoading ? "Generating response…" : "Ask a question about HR policies or request an action…"}
          disabled={isLoading}
          rows={1}
          maxLength={4000}
          className="min-h-[40px] max-h-40 resize-none border-0 bg-transparent px-3 py-2 text-xs shadow-none focus-visible:ring-0 leading-relaxed placeholder:text-muted-foreground/70"
        />

        <div className="flex items-center gap-1.5 pb-0.5 pr-0.5">
          {isLoading && onStop ? (
            <Button
              type="button"
              size="icon"
              variant="destructive"
              onClick={onStop}
              className="size-8 rounded-full shrink-0 shadow-xs transition-transform active:scale-95"
              title="Stop generating (Esc)"
            >
              <Square className="size-3.5 fill-current" />
              <span className="sr-only">Stop generating</span>
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon"
              disabled={!input.trim() || isLoading}
              className="size-8 rounded-full shrink-0 shadow-xs transition-transform active:scale-95"
            >
              <ArrowUp className="size-4" />
              <span className="sr-only">Send message</span>
            </Button>
          )}
        </div>
      </form>

      <div className="flex items-center justify-between px-1 text-[10px] text-muted-foreground/70">
        <span>
          {isLoading
            ? "Press Esc or click Stop to cancel generation"
            : "Press Enter to send, Shift+Enter for newline"}
        </span>
        {input.length > 3000 && (
          <span>{input.length} / 4000</span>
        )}
      </div>
    </div>
  );
}
