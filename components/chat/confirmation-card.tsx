"use client";

import { useState } from "react";
import { Check, X, AlertTriangle, Loader2, CheckCircle2, ShieldAlert } from "lucide-react";
import {
  Item,
  ItemMedia,
  ItemContent,
  ItemTitle,
  ItemDescription,
  ItemActions,
} from "@/components/ui/item";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export interface ConfirmationPayload {
  executionId: string;
  toolName: string;
  summary: string;
  details?: Record<string, any>;
}

export function ConfirmationCard({
  confirmation,
  onResolved,
}: {
  confirmation: ConfirmationPayload;
  onResolved?: (result: { success: boolean; output?: any }) => void;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resolvedState, setResolvedState] = useState<"confirmed" | "denied" | null>(null);
  const [resolvedOutput, setResolvedOutput] = useState<any>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleApprove = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/chat/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          executionId: confirmation.executionId,
          action: "approve",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to confirm operation");
      }

      setResolvedState("confirmed");
      setResolvedOutput(data.output);
      toast.success("Action confirmed and executed successfully");
      onResolved?.({ success: true, output: data.output });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error executing confirmed action";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeny = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/chat/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          executionId: confirmation.executionId,
          action: "deny",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to deny operation");
      }

      setResolvedState("denied");
      toast.info("Action cancelled by user");
      onResolved?.({ success: false, output: data.output });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error cancelling action";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (resolvedState === "confirmed") {
    return (
      <Item variant="outline" className="border-emerald-500/30 bg-emerald-500/5 my-2">
        <ItemMedia variant="icon" className="text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="size-4" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle className="text-emerald-900 dark:text-emerald-300 font-semibold">
            Action Approved & Executed
          </ItemTitle>
          <ItemDescription className="text-xs text-muted-foreground">
            {resolvedOutput?.summary || resolvedOutput?.message || confirmation.summary}
          </ItemDescription>
        </ItemContent>
      </Item>
    );
  }

  if (resolvedState === "denied") {
    return (
      <Item variant="outline" className="border-muted bg-muted/30 my-2 opacity-80">
        <ItemMedia variant="icon" className="text-muted-foreground">
          <ShieldAlert className="size-4" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle className="text-muted-foreground font-medium line-through">
            Action Denied
          </ItemTitle>
          <ItemDescription className="text-xs text-muted-foreground">
            {confirmation.summary}
          </ItemDescription>
        </ItemContent>
      </Item>
    );
  }

  return (
    <div className="flex flex-col gap-2 my-2.5">
      <Item variant="outline" className="border-amber-500/40 bg-amber-500/5 shadow-2xs p-3">
        <ItemMedia variant="icon" className="text-amber-600 dark:text-amber-400 shrink-0">
          <AlertTriangle className="size-4" />
        </ItemMedia>
        <ItemContent className="gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ItemTitle className="text-amber-950 dark:text-amber-200 font-semibold">
              Confirmation Required
            </ItemTitle>
            <Badge variant="outline" className="font-mono text-[10px] uppercase tracking-wider">
              {confirmation.toolName}
            </Badge>
          </div>
          <ItemDescription className="text-xs font-medium text-foreground">
            {confirmation.summary}
          </ItemDescription>

          {confirmation.details && Object.keys(confirmation.details).length > 0 && (
            <div className="mt-1 rounded-md border border-amber-500/20 bg-background/80 p-2 text-[11px] font-mono flex flex-col gap-1 max-h-40 overflow-y-auto">
              {Object.entries(confirmation.details).map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-2">
                  <span className="text-muted-foreground shrink-0">{k}:</span>
                  <span className="text-right truncate font-medium text-foreground">
                    {typeof v === "object" ? JSON.stringify(v) : String(v)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {errorMessage && (
            <p className="mt-1 text-[11px] text-destructive font-medium">
              {errorMessage}
            </p>
          )}

          <ItemActions className="mt-1 justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={isSubmitting}
              onClick={handleDeny}
              className="h-7 text-xs"
            >
              <X className="size-3 mr-1" />
              Deny
            </Button>
            <Button
              size="sm"
              disabled={isSubmitting}
              onClick={handleApprove}
              className="h-7 text-xs bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-500 dark:hover:bg-amber-600"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-3 mr-1 animate-spin" />
                  Processing…
                </>
              ) : (
                <>
                  <Check className="size-3 mr-1" />
                  Approve
                </>
              )}
            </Button>
          </ItemActions>
        </ItemContent>
      </Item>
    </div>
  );
}
