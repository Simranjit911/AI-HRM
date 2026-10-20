"use client"

import { useMemo, useTransition } from "react"
import { usePathname, useRouter } from "next/navigation"
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

export interface TeamLeaveEvent {
  id: string
  startDate: Date | string
  endDate: Date | string
  status: "APPROVED" | "PENDING" | "REJECTED" | "CANCELLED" | string
  employee: {
    user: { name: string; email: string }
    department: { name: string } | null
  }
  leaveType: { name: string }
}

interface TeamCalendarCardProps {
  events: TeamLeaveEvent[]
  month: number
  year: number
  heading?: string
  description?: string
  monthParam?: string
  yearParam?: string
  className?: string
  todayIso?: string
}

const DOT_COLORS = [
  "bg-blue-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-violet-500",
  "bg-rose-500",
  "bg-teal-500",
]

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

function colorForLeaveType(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  }
  return DOT_COLORS[hash % DOT_COLORS.length]
}

function formatMonth(month: number, year: number): string {
  return new Date(year, month - 1, 1).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  })
}

function toDateOnly(value: Date | string): Date {
  const iso =
    value instanceof Date
      ? value.toISOString().slice(0, 10)
      : value.slice(0, 10)
  const [year, month, day] = iso.split("-").map(Number)
  return new Date(year, month - 1, day)
}

function toDateKey(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number)
  return `${year}-${month}-${day}`
}

export function TeamCalendarCard({
  events,
  month,
  year,
  heading = "Leave schedule",
  description,
  monthParam = "month",
  yearParam = "year",
  className,
  todayIso,
}: TeamCalendarCardProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [isPending, startTransition] = useTransition()

  const navigate = (delta: number) => {
    let nextMonth = month + delta
    let nextYear = year
    if (nextMonth < 1) {
      nextMonth = 12
      nextYear -= 1
    } else if (nextMonth > 12) {
      nextMonth = 1
      nextYear += 1
    }
    startTransition(() => {
      router.push(
        `${pathname}?${monthParam}=${nextMonth}&${yearParam}=${nextYear}`
      )
    })
  }

  const eventsByDay = useMemo(() => {
    const map = new Map<string, TeamLeaveEvent[]>()
    for (const event of events) {
      const start = toDateOnly(event.startDate)
      const end = toDateOnly(event.endDate)
      const cursor = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate()
      )
      const last = new Date(end.getFullYear(), end.getMonth(), end.getDate())
      while (cursor <= last) {
        const key = `${cursor.getFullYear()}-${cursor.getMonth() + 1}-${cursor.getDate()}`
        const list = map.get(key) ?? []
        list.push(event)
        map.set(key, list)
        cursor.setDate(cursor.getDate() + 1)
      }
    }
    return map
  }, [events])

  const legendTypes = useMemo(() => {
    const names = new Set<string>()
    for (const event of events) names.add(event.leaveType.name)
    return Array.from(names)
  }, [events])

  const approvedCount = events.filter((e) => e.status === "APPROVED").length
  const pendingCount = events.filter((e) => e.status === "PENDING").length

  const daysInMonth = new Date(year, month, 0).getDate()
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay()
  const today = new Date()
  const todayKey = todayIso
    ? toDateKey(todayIso)
    : `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`

  const calendarDays: Array<number | null> = []
  for (let i = 0; i < firstDayOfWeek; i++) calendarDays.push(null)
  for (let d = 1; d <= daysInMonth; d++) calendarDays.push(d)

  return (
    <Card className={className}>
      <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <CalendarDays className="size-4 text-primary" />
            {heading}
          </CardTitle>
          <CardDescription className="text-xs">
            {description ?? "Approved and pending leave"}
          </CardDescription>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => navigate(-1)}
            disabled={isPending}
            aria-label="Previous month"
          >
            <ChevronLeft />
          </Button>
          <span className="flex min-w-32 items-center justify-center gap-1.5 text-sm font-semibold">
            {isPending ? <Spinner className="size-3.5" /> : null}
            {formatMonth(month, year)}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => navigate(1)}
            disabled={isPending}
            aria-label="Next month"
          >
            <ChevronRight />
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-7 gap-1 pb-2 text-center text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          {WEEKDAY_LABELS.map((label) => (
            <div key={label}>{label}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((day, idx) => {
            if (day === null) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-20 rounded-lg bg-muted/20"
                />
              )
            }

            const dayKey = `${year}-${month}-${day}`
            const dayEvents = eventsByDay.get(dayKey) ?? []
            const isToday = todayKey === dayKey
            const visible = dayEvents.slice(0, 3)
            const hiddenCount = dayEvents.length - visible.length

            return (
              <div
                key={dayKey}
                className={cn(
                  "flex min-h-20 flex-col gap-1 rounded-lg border border-border/60 p-1.5 transition-colors sm:min-h-24",
                  isToday ? "border-primary/50 bg-primary/5" : "bg-card"
                )}
              >
                <span
                  className={cn(
                    "flex size-5 items-center justify-center rounded-full text-[11px] font-semibold",
                    isToday
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground"
                  )}
                >
                  {day}
                </span>

                <div className="flex flex-col gap-0.5 overflow-hidden">
                  {visible.map((event) => {
                    const isPendingEvent = event.status === "PENDING"
                    return (
                      <div
                        key={`${event.id}-${day}`}
                        title={`${event.employee.user.name} — ${event.leaveType.name}${
                          event.employee.department
                            ? ` (${event.employee.department.name})`
                            : ""
                        }${isPendingEvent ? " · Pending" : " · Approved"}`}
                        className={cn(
                          "flex items-center gap-1 rounded border px-1 py-0.5",
                          isPendingEvent
                            ? "border-dashed border-border/80 bg-muted/20 opacity-75"
                            : "border-border/60 bg-muted/40"
                        )}
                      >
                        <span
                          className={cn(
                            "size-1.5 shrink-0 rounded-full",
                            colorForLeaveType(event.leaveType.name)
                          )}
                        />
                        <span className="truncate text-[10px] leading-4 font-medium">
                          {event.employee.user.name}
                        </span>
                        {isPendingEvent ? (
                          <span className="ml-auto shrink-0 text-[9px] tracking-wide text-muted-foreground uppercase">
                            Pending
                          </span>
                        ) : null}
                      </div>
                    )
                  })}
                  {hiddenCount > 0 ? (
                    <span className="px-1 text-[10px] font-medium text-muted-foreground">
                      +{hiddenCount} more
                    </span>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
          <div className="flex flex-wrap items-center gap-3">
            {legendTypes.length === 0 ? (
              <span className="text-xs text-muted-foreground">
                No approved or pending leaves scheduled this month.
              </span>
            ) : (
              legendTypes.map((name) => (
                <span
                  key={name}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground"
                >
                  <span
                    className={cn(
                      "size-2 rounded-full",
                      colorForLeaveType(name)
                    )}
                  />
                  {name}
                </span>
              ))
            )}
          </div>
          <span className="text-xs text-muted-foreground">
            {approvedCount} approved · {pendingCount} pending
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
