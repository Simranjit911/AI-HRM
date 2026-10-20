"use client"

import Link from "next/link"
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Megaphone,
  Sparkles,
  UserPlus,
  UserX,
  Users,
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
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { PageHeader } from "@/components/layout/page-header"
import { StatCard } from "./stat-card"
import {
  AnnouncementsCard,
  type DashboardAnnouncement,
} from "./announcements-card"
import { TeamCalendarCard, type TeamLeaveEvent } from "./team-leave-calendar"
import type { AdminAttendanceData } from "@/lib/services/dashboard-service"

const TEAM_SHORTCUTS: Array<{ href: string; label: string; icon: LucideIcon }> =
  [
    { href: "/my-team", label: "Direct reports", icon: Users },
    { href: "/attendance", label: "Team attendance", icon: Clock },
    { href: "/leaves/approvals", label: "Approval queue", icon: Calendar },
    { href: "/leaves/calendar", label: "Team calendar", icon: CalendarDays },
    { href: "/announcement", label: "Announcements", icon: Megaphone },
    { href: "/employees/invite", label: "Invite employee", icon: UserPlus },
  ]

interface ManagerDashboardProps {
  user: {
    id: string
    name: string
  }
  attendanceOverview: AdminAttendanceData
  pendingApprovals: Array<{
    id: string
    startDate: Date
    endDate: Date
    days: number
    employee: {
      user: { name: string; email: string }
    }
    leaveType: { name: string }
  }>
  pendingApprovalsTotal: number
  announcements: DashboardAnnouncement[]
  calMonth: number
  calYear: number
  calEvents: TeamLeaveEvent[]
  todayIso: string
}

function formatRange(start: Date | string, end: Date | string): string {
  const options: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }
  const startLabel = new Date(start).toLocaleDateString(undefined, options)
  const endLabel = new Date(end).toLocaleDateString(undefined, options)
  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`
}

export function ManagerDashboard({
  user,
  attendanceOverview,
  pendingApprovals,
  pendingApprovalsTotal,
  announcements,
  calMonth,
  calYear,
  calEvents,
  todayIso,
}: ManagerDashboardProps) {
  const { stats, records } = attendanceOverview
  const lateExceptionCount = records.filter((record) => record.isLate).length
  const missingCheckoutCount = records.filter(
    (record) => record.status === "MISSING_CHECKOUT"
  ).length
  const exceptions = records.filter(
    (record) => record.isLate || record.status === "MISSING_CHECKOUT"
  )
  const onLeaveRecords = records.filter(
    (record) => record.status === "ON_LEAVE"
  )
  const notCheckedInRecords = records.filter(
    (record) => record.status === "NOT_CHECKED_IN"
  )

  const statusRows = [
    {
      label: "Present",
      value: stats.presentTotal,
      tone: "bg-emerald-500",
    },
    {
      label: "On approved leave",
      value: stats.onLeaveCount,
      tone: "bg-blue-500",
    },
    {
      label: "Not checked in",
      value: stats.notCheckedInCount,
      tone: "bg-muted-foreground/40",
    },
    {
      label: "Late arrivals",
      value: lateExceptionCount,
      tone: "bg-amber-500",
    },
    {
      label: "Missing checkout",
      value: missingCheckoutCount,
      tone: "bg-rose-500",
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Manager dashboard"
        description={
          <>
            Welcome back,{" "}
            <span className="font-medium text-foreground">{user.name}</span>.
            Here is your team at a glance.
          </>
        }
        pageKey="dashboard"
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Direct reports"
          value={stats.totalEmployees}
          hint="Active team members"
          icon={Users}
          tone="primary"
          href="/my-team"
        />
        <StatCard
          title="Present today"
          value={stats.presentTotal}
          hint={`${stats.attendanceRate}% attendance · ${stats.onLeaveCount} on leave`}
          icon={CalendarCheck2}
          tone="success"
          href="/attendance"
        />
        <StatCard
          title="Pending approvals"
          value={pendingApprovalsTotal}
          hint={
            pendingApprovalsTotal > 0
              ? "Requests awaiting your decision"
              : "No leave requests waiting"
          }
          icon={Calendar}
          tone="warning"
          href="/leaves/approvals"
        />
        <StatCard
          title="Attendance exceptions"
          value={exceptions.length}
          hint={`${lateExceptionCount} late · ${missingCheckoutCount} missing checkout${
            missingCheckoutCount === 1 ? "" : "s"
          }`}
          icon={AlertTriangle}
          tone={exceptions.length > 0 ? "warning" : "default"}
          href="/attendance"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Calendar className="size-4 text-primary" aria-hidden="true" />
                Pending approvals
              </CardTitle>
              <CardDescription className="text-xs">
                Leave requests awaiting your review.
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="shrink-0">
              <Link href="/leaves/approvals">
                Review requests <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="px-0">
            {pendingApprovals.length === 0 ? (
              <div className="px-4">
                <Empty className="border border-dashed border-border/60 py-8">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <CheckCircle2 />
                    </EmptyMedia>
                    <EmptyTitle>No pending approvals</EmptyTitle>
                    <EmptyDescription>
                      Team requests will appear here when they need review.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {pendingApprovals.slice(0, 5).map((request) => (
                  <div
                    key={request.id}
                    className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-muted/20 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {request.employee.user.name}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {request.leaveType.name} ·{" "}
                        {Number(request.days).toFixed(1)}{" "}
                        {Number(request.days) === 1 ? "day" : "days"} ·{" "}
                        {formatRange(request.startDate, request.endDate)}
                      </p>
                    </div>
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="shrink-0 self-start sm:self-auto"
                    >
                      <Link href="/leaves/approvals">Review</Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Users className="size-4 text-primary" aria-hidden="true" />
                Team attendance
              </CardTitle>
              <CardDescription className="text-xs">
                Today&apos;s team status
              </CardDescription>
            </div>
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
            >
              <Link href="/attendance">View all</Link>
            </Button>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
              <span className="text-xs text-muted-foreground">
                Attendance rate
              </span>
              <span className="text-sm font-semibold text-foreground tabular-nums">
                {stats.attendanceRate}%
              </span>
            </div>

            <ul className="flex flex-col gap-2">
              {statusRows.map((row) => (
                <li
                  key={row.label}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                    <span
                      className={`size-2 shrink-0 rounded-full ${row.tone}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{row.label}</span>
                  </span>
                  <span className="font-medium text-foreground tabular-nums">
                    {row.value}
                  </span>
                </li>
              ))}
            </ul>

            {exceptions.length > 0 ? (
              <div className="border-t border-border/60 pt-3">
                <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Exceptions
                </p>
                <ul className="flex flex-col gap-1.5">
                  {exceptions.slice(0, 3).map((record) => (
                    <li
                      key={record.employeeId}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-xs font-medium text-foreground">
                        {record.name}
                      </span>
                      {record.status === "MISSING_CHECKOUT" ? (
                        <Badge variant="destructive" className="shrink-0">
                          Missing checkout
                        </Badge>
                      ) : (
                        <Badge variant="warning" className="shrink-0">
                          Late arrival
                        </Badge>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="flex items-center gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                <CheckCircle2
                  className="size-3.5 text-emerald-500"
                  aria-hidden="true"
                />
                No attendance exceptions today
              </div>
            )}

            {onLeaveRecords.length > 0 ? (
              <div className="border-t border-border/60 pt-3">
                <p className="mb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  On leave today
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {onLeaveRecords
                    .map((record) => record.name)
                    .slice(0, 4)
                    .join(", ")}
                  {onLeaveRecords.length > 4
                    ? ` +${onLeaveRecords.length - 4} more`
                    : ""}
                </p>
              </div>
            ) : null}

            {notCheckedInRecords.length > 0 && stats.presentTotal === 0 ? (
              <div className="flex items-center gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                <UserX className="size-3.5" aria-hidden="true" />
                No team members have checked in yet.
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <AnnouncementsCard
          announcements={announcements}
          limit={3}
          className="lg:col-span-2"
        />

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Sparkles className="size-4 text-primary" aria-hidden="true" />
              Team shortcuts
            </CardTitle>
            <CardDescription className="text-xs">
              Common team tasks
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            {TEAM_SHORTCUTS.map((shortcut) => (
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

      <TeamCalendarCard
        events={calEvents}
        month={calMonth}
        year={calYear}
        monthParam="calMonth"
        yearParam="calYear"
        heading="Team leave calendar"
        description="Approved and pending leave for you and your team"
        todayIso={todayIso}
      />

      <div className="flex justify-end border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2
            className="size-3 text-emerald-500"
            aria-hidden="true"
          />
          Attendance as of {attendanceOverview.date.slice(0, 10)}
        </span>
      </div>
    </div>
  )
}
