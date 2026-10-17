"use client";

import { useState } from "react";
import { Check, X, AlertTriangle, Loader2, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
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
  const [resolvedState, setResolvedState] = useState<"confirmed" | "cancelled" | null>(null);
  const [resolvedOutput, setResolvedOutput] = useState<any>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleConfirm = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/chat/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ executionId: confirmation.executionId }),
      });

      const data = await res.json();
      if (!res.ok) {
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

  const handleCancel = () => {
    setResolvedState("cancelled");
    toast.info("Action cancelled");
    onResolved?.({ success: false });
  };

  if (resolvedState === "confirmed") {
    return (
      <Card className="border-emerald-500/30 bg-emerald-500/5 my-2">
        <CardContent className="flex items-center gap-2.5 p-3.5 text-xs text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold">Action Confirmed & Executed</span>
            <span className="text-muted-foreground">
              {resolvedOutput?.summary || resolvedOutput?.message || confirmation.summary}
            </span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (resolvedState === "cancelled") {
    return (
      <Card className="border-muted bg-muted/30 my-2">
        <CardContent className="flex items-center gap-2.5 p-3.5 text-xs text-muted-foreground">
          <X className="size-4 shrink-0" />
          <div className="flex flex-col gap-0.5">
            <span className="font-medium line-through">Action Cancelled</span>
            <span>{confirmation.summary}</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-amber-500/30 bg-amber-500/5 my-3 shadow-xs">
      <CardHeader className="p-3.5 pb-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <CardTitle className="text-xs font-semibold text-amber-900 dark:text-amber-200">
              Confirmation Required
            </CardTitle>
          </div>
          <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider">
            {confirmation.toolName}
          </Badge>
        </div>
        <CardDescription className="text-xs text-foreground font-medium pt-1">
          {confirmation.summary}
        </CardDescription>
      </CardHeader>

      {confirmation.details && Object.keys(confirmation.details).length > 0 && (
        <CardContent className="p-3.5 pt-0">
          <div className="rounded-md border border-amber-500/20 bg-background/80 p-2.5 text-[11px] font-mono flex flex-col gap-1 max-h-48 overflow-y-auto">
            {Object.entries(confirmation.details).map(([k, v]) => (
              <div key={k} className="flex items-start justify-between gap-2">
                <span className="text-muted-foreground shrink-0">{k}:</span>
                <span className="text-right truncate font-medium text-foreground">
                  {typeof v === "object" ? JSON.stringify(v) : String(v)}
                </span>
              </div>
            ))}
          </div>

          {errorMessage && (
            <p className="mt-2 text-[11px] text-destructive font-medium">
              {errorMessage}
            </p>
          )}
        </CardContent>
      )}

      <CardFooter className="flex items-center justify-end gap-2 p-3.5 pt-0">
        <Button
          size="sm"
          variant="outline"
          disabled={isSubmitting}
          onClick={handleCancel}
          className="h-7 text-xs"
        >
          <X className="size-3 mr-1" />
          Cancel
        </Button>
        <Button
          size="sm"
          disabled={isSubmitting}
          onClick={handleConfirm}
          className="h-7 text-xs bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-500 dark:hover:bg-amber-600"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-3 mr-1 animate-spin" />
              Confirming…
            </>
          ) : (
            <>
              <Check className="size-3 mr-1" />
              Confirm Action
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}
