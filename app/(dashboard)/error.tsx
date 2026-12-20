"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function DashboardRouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-md"><CardContent className="flex flex-col items-center gap-3 p-8 text-center">
        <AlertTriangle className="size-6 text-destructive" aria-hidden="true" />
        <div><h1 className="text-lg font-semibold">Page temporarily unavailable</h1><p className="mt-1 text-sm text-muted-foreground">We could not load this page. Please try again.</p>{error.digest ? <p className="mt-1 text-[11px] text-muted-foreground">Reference: {error.digest}</p> : null}</div>
        <Button type="button" onClick={reset}><RefreshCw data-icon="inline-start" /> Try again</Button>
      </CardContent></Card>
    </div>
  );
}
