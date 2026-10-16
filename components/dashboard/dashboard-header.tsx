"use client";

import React from "react";
import { RefreshCw, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useApp } from "@/context/app-context";

interface DashboardHeaderProps {
  title: string;
  subtitle: string | React.ReactNode;
}

export function DashboardHeader({ title, subtitle }: DashboardHeaderProps) {
  const { refreshDashboard, dashboardLoading, dashboardErrors } = useApp();
  const isRefreshing =
    dashboardLoading.stats ||
    dashboardLoading.attendance ||
    dashboardLoading.widgets;

  const activeError =
    dashboardErrors.stats ||
    dashboardErrors.attendance ||
    dashboardErrors.widgets ||
    dashboardErrors.activity;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-card px-5 py-4 shadow-xs sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
          <div className="text-sm text-muted-foreground">{subtitle}</div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isRefreshing}
          onClick={() => refreshDashboard()}
          className="gap-2 self-start sm:self-auto h-8 text-xs font-medium hover:bg-muted/50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${
              isRefreshing ? "animate-spin text-primary" : "text-muted-foreground"
            }`}
          />
          <span>{isRefreshing ? "Refreshing..." : "Refresh Live"}</span>
        </Button>
      </div>

      {activeError && (
        <Alert variant="destructive" className="py-2 px-3 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <AlertDescription className="text-xs">{activeError}</AlertDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refreshDashboard()}
            className="h-6 text-[10px] px-2 ml-2"
          >
            Retry
          </Button>
        </Alert>
      )}
    </div>
  );
}
