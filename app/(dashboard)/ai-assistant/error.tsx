"use client"

import { AlertTriangle, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

export default function AIAssistantError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-md">
        <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="size-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-foreground">
              AI Assistant temporarily unavailable
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              The database connection is temporarily unavailable. Please try again.
            </p>
            {error.digest ? (
              <p className="mt-1 text-[11px] text-muted-foreground/80">
                Reference: {error.digest}
              </p>
            ) : null}
          </div>
          <Button type="button" onClick={reset} className="mt-1">
            <RefreshCw data-icon="inline-start" />
            Try again
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
