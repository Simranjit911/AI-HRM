"use client";

import React from "react";
import { Loader2, AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function SectionLoading({ message = "Loading section..." }: { message?: string }) {
  return (
    <div className="flex h-36 w-full items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/20">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-primary" />
        <span>{message}</span>
      </div>
    </div>
  );
}

export function SectionErrorBox({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex h-36 w-full flex-col items-center justify-center gap-2.5 rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-center">
      <div className="flex items-center gap-2 text-xs font-semibold text-destructive">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="h-7 gap-1.5 text-xs hover:bg-background"
        >
          <RefreshCw className="h-3 w-3" />
          <span>Retry</span>
        </Button>
      )}
    </div>
  );
}
