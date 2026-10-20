"use client"

import Link from "next/link"
import {
  ArrowRight,
  Bell,
  Calendar,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  Clock,
  FileText,
  Sparkles,
  type LucideIcon,
} from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { LeaveStatusBadge, StatusBadge } from "@/components/ui/status-badge"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { PageHeader } from "@/components/layout/page-header"
import { AttendanceWidget } from "./attendance-widget"
import { StatCard } from "./stat-card"
import {
  AnnouncementsCard,
  type DashboardAnnouncement,
} from "./announcements-card"
import type { LeaveRequestStatus, NotificationType } from "@prisma/client"

const EMPLOYEE_SHORTCUTS: Array<{
  href: string
  label: string
  icon: LucideIcon
}> = [
  { href: "/leaves", label: "Apply for leave", icon: Calendar },
  { href: "/attendance", label: "My attendance", icon: Clock },
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/ai-assistant", label: "AI assistant", icon: Sparkles },
]

interface EmployeeDashboardProps {
  user: {
    id: string
    name: string
    email: string
  }
  todayRecord: {
    id: string
    checkInAt: Date | string | null
    checkOutAt: Date | string | null
    workedMinutes: number
    isLate: boolean
    isEarlyDeparture: boolean
  } | null
  leaveSummary: {
    balances: Array<{
      id: string
      leaveTypeName: string
      remainingDays: number
      usedDays: number
      entitledDays: number
    }>
    totalPendingDays: number
  }
  recentLeaves: Array<{
    id: string
    startDate: Date | string
    endDate: Date | string
    days: number
    status: LeaveRequestStatus
    leaveType: { name: string }
  }>
  attendanceHistory: Array<{
    id: string
    date: Date | string
    checkInAt: Date | string | null
    checkOutAt: Date | string | null
    workedMinutes: number
    isLate: boolean
    isEarlyDeparture: boolean
    missingCheckout: boolean
    corrections: Array<{
      id: string
      status: "PENDING" | "APPROVED" | "REJECTED"
      createdAt: Date | string
    }>
  }>
  announcements: DashboardAnnouncement[]
  recentNotifications: Array<{
    id: string
    title: string
    body: string
    type: NotificationType
    isRead: boolean
    createdAt: Date | string
    linkUrl: string | null
  }>
  unreadCount: number
}

function formatDateOnly(
  value: Date | string,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }
): string {
  return new Date(value).toLocaleDateString(undefined, {
    ...options,
    timeZone: "UTC",
  })
}

function formatRange(start: Date | string, end: Date | string): string {
  const startLabel = formatDateOnly(start)
  const endLabel = formatDateOnly(end)
  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`
}

function formatTime(value: Date | string | null): string {
  if (!value) return "—"
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  })
}

function CorrectionBadge({
  status,
}: {
  status: "PENDING" | "APPROVED" | "REJECTED"
}) {
  if (status === "PENDING") {
    return <Badge variant="warning">Correction pending</Badge>
  }
  if (status === "APPROVED") {
    return <Badge variant="success">Correction approved</Badge>
  }
  return <Badge variant="destructive">Correction rejected</Badge>
}

export function EmployeeDashboard({
  user,
  todayRecord,
  leaveSummary,
  recentLeaves,
  attendanceHistory,
  announcements,
  recentNotifications,
  unreadCount,
}: EmployeeDashboardProps) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Employee dashboard"
        description={
          <>
            Welcome back,{" "}
            <span className="font-medium text-foreground">{user.name}</span>.
            Here is today&apos;s overview.
          </>
        }
        pageKey="dashboard"
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <AttendanceWidget todayRecord={todayRecord} />

        <div className="flex flex-col gap-3 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-3">
            {leaveSummary.balances.slice(0, 3).map((balance) => (
              <StatCard
                key={balance.id}
                title={balance.leaveTypeName}
                value={balance.remainingDays.toFixed(1)}
                hint={`${balance.usedDays.toFixed(1)} used of ${balance.entitledDays.toFixed(1)} days`}
                icon={CalendarCheck2}
                tone="primary"
                href="/leaves"
                footer="View leave balance"
              />
            ))}
            {leaveSummary.balances.length === 0 ? (
              <Card className="sm:col-span-3">
                <CardContent className="flex flex-col items-start gap-2 p-4">
                  <p className="text-sm font-medium text-foreground">
                    No leave balances yet
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Balances are created automatically for the current leave
                    year.
                  </p>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/leaves">View leave</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <CalendarClock className="size-3.5" aria-hidden="true" />
              {leaveSummary.totalPendingDays.toFixed(1)} pending{" "}
              {leaveSummary.totalPendingDays === 1 ? "day" : "days"}
            </span>
            <Link
              href="/leaves"
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              Manage leave <ArrowRight className="size-3" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3 pb-2">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Calendar className="size-4 text-primary" aria-hidden="true" />
                Recent leave requests
              </CardTitle>
              <CardDescription className="text-xs">
                Your latest requests
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="shrink-0">
              <Link href="/leaves">
                View all <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentLeaves.length === 0 ? (
              <Empty className="border border-dashed border-border/60 py-8">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <CalendarDays />
                  </EmptyMedia>
                  <EmptyTitle>No leave requests</EmptyTitle>
                  <EmptyDescription>
                    Your leave requests will appear here.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="flex flex-col gap-2">
                {recentLeaves.slice(0, 4).map((leave) => (
                  <div
                    key={leave.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/20 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {leave.leaveType.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatRange(leave.startDate, leave.endDate)} ·{" "}
                        {Number(leave.days).toFixed(1)}{" "}
                        {Number(leave.days) === 1 ? "day" : "days"}
                      </p>
                    </div>
                    <LeaveStatusBadge status={leave.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3 pb-2">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Clock className="size-4 text-primary" aria-hidden="true" />
                Attendance history
              </CardTitle>
              <CardDescription className="text-xs">
                Recent days and correction status
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="shrink-0">
              <Link href="/attendance">
                View all <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {attendanceHistory.length === 0 ? (
              <Empty className="border border-dashed border-border/60 py-8">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Clock />
                  </EmptyMedia>
                  <EmptyTitle>No attendance history</EmptyTitle>
                  <EmptyDescription>
                    Your recorded days will appear here.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="flex flex-col gap-2">
                {attendanceHistory.slice(0, 4).map((record) => {
                  const latestCorrection = record.corrections[0]

                  return (
                    <div
                      key={record.id}
                      className="rounded-lg border border-border/60 bg-muted/20 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-foreground">
                          {formatDateOnly(record.date, {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          })}
                        </p>
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {record.workedMinutes > 0
                            ? `${(record.workedMinutes / 60).toFixed(1)} h`
                            : "—"}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="tabular-nums">
                          In {formatTime(record.checkInAt)}
                        </span>
                        <span className="tabular-nums">
                          Out {formatTime(record.checkOutAt)}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {latestCorrection ? (
                          <CorrectionBadge status={latestCorrection.status} />
                        ) : record.missingCheckout ? (
                          <Badge variant="outline">Missing checkout</Badge>
                        ) : record.isLate ? (
                          <Badge variant="warning">Late arrival</Badge>
                        ) : (
                          <StatusBadge tone="success">On time</StatusBadge>
                        )}
                        {latestCorrection && record.missingCheckout ? (
                          <Badge variant="outline">Missing checkout</Badge>
                        ) : null}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3 pb-2">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Bell className="size-4 text-primary" aria-hidden="true" />
                Notifications
                {unreadCount > 0 ? (
                  <Badge variant="secondary" className="tabular-nums">
                    {unreadCount} unread
                  </Badge>
                ) : null}
              </CardTitle>
              <CardDescription className="text-xs">
                Latest updates for you
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="shrink-0">
              <Link href="/notifications">
                View all <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentNotifications.length === 0 ? (
              <Empty className="border border-dashed border-border/60 py-8">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Bell />
                  </EmptyMedia>
                  <EmptyTitle>No notifications</EmptyTitle>
                  <EmptyDescription>
                    New notifications will appear here.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ul className="flex flex-col gap-2">
                {recentNotifications.slice(0, 4).map((notification) => {
                  const content = (
                    <>
                      <span className="mt-1.5 flex size-1.5 shrink-0 rounded-full">
                        {!notification.isRead ? (
                          <span className="size-1.5 rounded-full bg-primary" />
                        ) : null}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-foreground">
                          {notification.title}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">
                          {notification.body}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">
                          {new Date(
                            notification.createdAt
                          ).toLocaleDateString()}
                        </span>
                      </span>
                    </>
                  )

                  return (
                    <li key={notification.id}>
                      {notification.linkUrl ? (
                        <Link
                          href={notification.linkUrl}
                          className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-muted/20 p-3 transition-colors hover:bg-muted/40"
                        >
                          {content}
                        </Link>
                      ) : (
                        <div className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-muted/20 p-3">
                          {content}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <AnnouncementsCard
          announcements={announcements}
          className="lg:col-span-2"
        />

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Sparkles className="size-4 text-primary" aria-hidden="true" />
              Quick actions
            </CardTitle>
            <CardDescription className="text-xs">
              Self-service shortcuts
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {EMPLOYEE_SHORTCUTS.map((shortcut) => (
              <Link
                key={shortcut.href}
                href={shortcut.href}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <shortcut.icon
                    className="size-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span className="truncate">{shortcut.label}</span>
                </span>
                <ArrowRight className="size-3 shrink-0" aria-hidden="true" />
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
