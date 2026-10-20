"use client"

import React from "react"
import { RefreshCw } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useApp } from "@/context/app-context"
import { cn } from "@/lib/utils"

interface PageHeaderProps {
  title: string
  description?: string | React.ReactNode
  badge?: React.ReactNode
  pageKey: string
  onRefresh?: () => Promise<void> | void
  children?: React.ReactNode
  className?: string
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
  const { pageLoading, pageErrors, refreshPage } = useApp()
  const isRefreshing = !!pageLoading[pageKey]
  const errorMessage = pageErrors[pageKey]

  const handleRefresh = async () => {
    if (onRefresh) {
      await refreshPage(pageKey, async () => {
        await onRefresh()
      })
    } else {
      await refreshPage(pageKey)
    }
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {title}
            </h1>
            {badge}
          </div>
          {description && (
            <div className="text-sm text-muted-foreground">{description}</div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isRefreshing}
            onClick={handleRefresh}
            title="Refresh data"
          >
            <RefreshCw
              data-icon="inline-start"
              className={cn(
                "transition-transform",
                isRefreshing
                  ? "animate-spin text-primary"
                  : "text-muted-foreground"
              )}
            />
            <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
          </Button>

          {children}
        </div>
      </div>

      {errorMessage && (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-2">
            <span>{errorMessage}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              className="shrink-0 border-destructive/30 text-destructive"
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
