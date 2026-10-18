import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const TONE_CLASSES = {
  default: "text-muted-foreground",
  primary: "text-primary",
  success: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
  info: "text-blue-600 dark:text-blue-400",
  destructive: "text-destructive",
} as const;

const ICON_TILE_CLASSES = {
  default: "border-border/60 bg-muted/40 text-muted-foreground",
  primary: "border-primary/15 bg-primary/10 text-primary",
  success:
    "border-emerald-500/15 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  warning:
    "border-amber-500/15 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  info: "border-blue-500/15 bg-blue-500/10 text-blue-600 dark:text-blue-400",
  destructive: "border-destructive/15 bg-destructive/10 text-destructive",
} as const;

const TREND_CLASSES = {
  neutral: "text-muted-foreground",
  positive: "text-emerald-600 dark:text-emerald-400",
  negative: "text-rose-600 dark:text-rose-400",
} as const;

export type StatCardTone = keyof typeof TONE_CLASSES;
export type StatCardTrendTone = keyof typeof TREND_CLASSES;

interface StatCardProps {
  title: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon: LucideIcon;
  tone?: StatCardTone;
  coloredValue?: boolean;
  className?: string;
  href?: string;
  trend?: {
    value: React.ReactNode;
    tone?: StatCardTrendTone;
  };
  footer?: React.ReactNode;
}

export function StatCard({
  title,
  value,
  hint,
  icon: Icon,
  tone = "default",
  coloredValue = false,
  className,
  href,
  trend,
  footer,
}: StatCardProps) {
  return (
    <Card
      className={cn(
        "group relative h-full gap-0 overflow-hidden py-0 transition-colors",
        href && "hover:border-primary/30 hover:bg-muted/10 focus-within:border-primary/40",
        className
      )}
    >
      <CardContent className="flex h-full flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            {title}
          </p>
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg border",
              ICON_TILE_CLASSES[tone]
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
          </span>
        </div>

        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span
            className={cn(
              "text-2xl font-semibold leading-none tracking-tight tabular-nums",
              coloredValue && TONE_CLASSES[tone]
            )}
          >
            {value}
          </span>
          {trend ? (
            <span
              className={cn(
                "text-[11px] font-medium",
                TREND_CLASSES[trend.tone ?? "neutral"]
              )}
            >
              {trend.value}
            </span>
          ) : null}
        </div>

        {hint ? (
          <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>
        ) : null}

        {footer ? (
          <div className="mt-auto border-t border-border/50 pt-2 text-[11px] text-muted-foreground">
            {footer}
          </div>
        ) : null}
      </CardContent>

      {href ? (
        <Link
          href={href}
          className="absolute inset-0 z-10 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <span className="sr-only">{title}</span>
          <ArrowUpRight
            className="absolute bottom-3 right-3 size-3.5 text-muted-foreground/0 transition-colors group-hover:text-muted-foreground"
            aria-hidden="true"
          />
        </Link>
      ) : null}
    </Card>
  );
}
