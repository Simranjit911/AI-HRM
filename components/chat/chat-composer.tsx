"use client";

import { useState, useRef, useEffect } from "react";
import { ArrowUp, Square, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupTextarea,
  InputGroupAddon,
} from "@/components/ui/input-group";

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
    // Never submit while an IME composition (e.g. CJK input) is in progress
    if (e.nativeEvent.isComposing || e.key === "Process") {
      return;
    }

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
    <div className="flex flex-col gap-2 p-3 md:p-4 bg-background/95 backdrop-blur-xs border-t">
      {/* Suggestions if input is empty */}
      {input.length === 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70 shrink-0 flex items-center gap-1 pl-1">
            <Sparkles className="size-3" />
            Suggestions:
          </span>
          {promptSuggestions.map((suggestion) => (
            <Button
              key={suggestion}
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoading}
              onClick={() => onSend(suggestion)}
              className="h-6.5 text-[11px] rounded-full px-2.5 font-normal text-muted-foreground hover:text-foreground shrink-0"
            >
              {suggestion}
            </Button>
          ))}
        </div>
      )}

      {/* Input Group Form */}
      <form onSubmit={handleSubmit} className="relative w-full">
        <InputGroup className="min-h-12 items-end rounded-2xl border border-input bg-card/60 p-1.5 shadow-2xs focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20 transition-all">
          <InputGroupTextarea
            ref={textareaRef}
            value={input}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            placeholder={
              isLoading
                ? "Assistant is responding…"
                : "Ask a question about HR policies or request an action…"
            }
            disabled={isLoading}
            rows={1}
            maxLength={4000}
            className="min-h-[44px] max-h-40 px-3 py-2 text-xs leading-relaxed"
          />

          <InputGroupAddon align="inline-end" className="pb-1 pr-1">
            {isLoading && onStop ? (
              <Button
                type="button"
                size="icon"
                variant="destructive"
                onClick={onStop}
                className="size-8 rounded-full shrink-0 shadow-xs transition-transform active:scale-95"
                title="Stop response (Esc)"
              >
                <Square className="size-3.5 fill-current" />
                <span className="sr-only">Stop generating</span>
              </Button>
            ) : (
              <Button
                type="submit"
                size="icon"
                disabled={!input.trim() || isLoading}
                className="size-8 rounded-full shrink-0 shadow-xs transition-transform active:scale-95 bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <ArrowUp className="size-4" />
                <span className="sr-only">Send message</span>
              </Button>
            )}
          </InputGroupAddon>
        </InputGroup>
      </form>

      {/* Composer status footer */}
      <div className="flex items-center justify-between px-1 text-[10px] text-muted-foreground/70">
        <span>
          {isLoading
            ? "Press Esc or click Stop to cancel generation"
            : "Press Enter to send, Shift+Enter for newline"}
        </span>
        {input.length > 2500 && (
          <span className="font-mono">{input.length} / 4000</span>
        )}
      </div>
    </div>
  );
}
