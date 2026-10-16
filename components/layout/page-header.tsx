"use client";

import React from "react";
import { RefreshCw, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useApp } from "@/context/app-context";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: string | React.ReactNode;
  badge?: React.ReactNode;
  pageKey: string;
  onRefresh?: () => Promise<void> | void;
  children?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  badge,
  pageKey,
  onRefresh,
  children,
  className,
}: PageHeaderProps) {
  const { pageLoading, pageErrors, refreshPage } = useApp();
  const isRefreshing = !!pageLoading[pageKey];
  const errorMessage = pageErrors[pageKey];

  const handleRefresh = async () => {
    if (onRefresh) {
      await refreshPage(pageKey, async () => {
        await onRefresh();
      });
    } else {
      await refreshPage(pageKey);
    }
  };

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
            {badge}
          </div>
          {description && (
            <div className="text-sm text-muted-foreground">{description}</div>
          )}
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isRefreshing}
            onClick={handleRefresh}
            title="Refresh data from server"
            className="h-8 gap-1.5 text-xs font-medium hover:bg-muted/50 border-border/80"
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5 transition-transform",
                isRefreshing ? "animate-spin text-primary" : "text-muted-foreground"
              )}
            />
            <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
          </Button>

          {children}
        </div>
      </div>

      {errorMessage && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            className="h-6 text-xs text-destructive hover:bg-destructive/20"
          >
            Retry
          </Button>
        </div>
      )}
    </div>
  );
}
