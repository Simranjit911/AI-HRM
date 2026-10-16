import type { LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const TONE_CLASSES = {
  default: "text-muted-foreground",
  primary: "text-primary",
  success: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
  info: "text-blue-600 dark:text-blue-400",
  destructive: "text-destructive",
} as const;

export type StatCardTone = keyof typeof TONE_CLASSES;

interface StatCardProps {
  title: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon: LucideIcon;
  tone?: StatCardTone;
  coloredValue?: boolean;
  className?: string;
}

export function StatCard({
  title,
  value,
  hint,
  icon: Icon,
  tone = "default",
  coloredValue = false,
  className,
}: StatCardProps) {
  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="truncate text-xs font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className={cn("size-4 shrink-0", TONE_CLASSES[tone])} />
      </CardHeader>
      <CardContent>
        <div
          className={cn(
            "text-2xl font-semibold tabular-nums tracking-tight",
            coloredValue && TONE_CLASSES[tone]
          )}
        >
          {value}
        </div>
        {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  );
}
