"use client"

import Link from "next/link"
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar as CalendarIcon,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  Megaphone,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users,
  type LucideIcon,
} from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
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
import type {
  AdminAttendanceData,
  AdminHRAnalyticsData,
  RecentAuditActivityItem,
} from "@/lib/services/dashboard-service"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

const attendanceChartConfig = {
  onTime: {
    label: "On time",
    color: "var(--chart-2)",
  },
  late: {
    label: "Late arrival",
    color: "var(--chart-4)",
  },
} satisfies ChartConfig

const leaveTrendsChartConfig = {
  approved: {
    label: "Approved",
    color: "var(--chart-2)",
  },
  pending: {
    label: "Pending",
    color: "var(--chart-1)",
  },
  rejected: {
    label: "Rejected / cancelled",
    color: "var(--chart-5)",
  },
} satisfies ChartConfig

const ADMIN_SHORTCUTS: Array<{
  href: string
  label: string
  icon: LucideIcon
}> = [
  { href: "/employees", label: "Employees", icon: Users },
  { href: "/departments", label: "Departments", icon: Building2 },
  { href: "/leaves/approvals", label: "Approval queue", icon: CalendarClock },
  { href: "/attendance", label: "Attendance", icon: Clock },
  { href: "/announcement", label: "Announcements", icon: Megaphone },
  { href: "/documents", label: "Documents", icon: FileText },
]

interface AdminHRAnalyticsDashboardProps {
  analytics: AdminHRAnalyticsData
  attendanceOverview: AdminAttendanceData
  announcements: DashboardAnnouncement[]
  auditActivity: RecentAuditActivityItem[]
  calMonth: number
  calYear: number
  calEvents: TeamLeaveEvent[]
  todayIso: string
}

function formatDateOnly(
  value: string,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }
): string {
  return new Date(`${value}T00:00:00Z`).toLocaleDateString(undefined, {
    ...options,
    timeZone: "UTC",
  })
}

function formatRange(startDate: string, endDate: string): string {
  if (startDate === endDate) return formatDateOnly(startDate)
  return `${formatDateOnly(startDate)} – ${formatDateOnly(endDate)}`
}

function formatAction(action: string): string {
  return action
    .replace(/[._]/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

export function AdminHRAnalyticsDashboard({
  analytics,
  attendanceOverview,
  announcements,
  auditActivity,
  calMonth,
  calYear,
  calEvents,
  todayIso,
}: AdminHRAnalyticsDashboardProps) {
  const {
    kpis,
    timeContext,
    attendance7Days,
    leaveTrends30Days,
    pendingApprovals,
    upcomingHolidays,
  } = analytics
  const { stats, records } = attendanceOverview

  const lateExceptionCount = records.filter((record) => record.isLate).length
  const missingCheckoutCount = records.filter(
    (record) => record.status === "MISSING_CHECKOUT"
  ).length
  const exceptions = records.filter(
    (record) => record.isLate || record.status === "MISSING_CHECKOUT"
  )

  const attendance7DayTotal = attendance7Days.reduce(
    (total, day) => total + day.totalPresent,
    0
  )
  const leave30DayTotal = leaveTrends30Days.reduce(
    (total, bucket) => total + bucket.total,
    0
  )
  const approved30DayTotal = leaveTrends30Days.reduce(
    (total, bucket) => total + bucket.approved,
    0
  )

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Administrator dashboard"
        description={
          <>
            Organization overview for{" "}
            <span className="font-medium text-foreground">
              {timeContext.formattedDate}
            </span>
            .
          </>
        }
        pageKey="dashboard"
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          title="Total workforce"
          value={kpis.totalEmployees.active}
          hint={`${kpis.totalEmployees.current} employees on record`}
          icon={Users}
          tone="primary"
          href="/employees"
          trend={{
            value:
              kpis.totalEmployees.growthPercent === null ? (
                "Baseline month"
              ) : (
                <>
                  {kpis.totalEmployees.monthDelta >= 0 ? (
                    <TrendingUp
                      className="mr-1 inline size-3"
                      aria-hidden="true"
                    />
                  ) : (
                    <TrendingDown
                      className="mr-1 inline size-3"
                      aria-hidden="true"
                    />
                  )}
                  {kpis.totalEmployees.monthDelta >= 0 ? "+" : ""}
                  {kpis.totalEmployees.monthDelta} this month
                </>
              ),
            tone:
              kpis.totalEmployees.monthDelta > 0
                ? "positive"
                : kpis.totalEmployees.monthDelta < 0
                  ? "negative"
                  : "neutral",
          }}
        />

        <StatCard
          title="Attendance rate"
          value={`${stats.attendanceRate}%`}
          hint={`${stats.presentTotal} of ${stats.totalEmployees} active employees checked in`}
          icon={UserCheck}
          tone="success"
          href="/attendance"
          trend={{
            value: `${stats.onTimeRate}% on time`,
            tone: stats.onTimeRate >= 80 ? "positive" : "neutral",
          }}
        />

        <StatCard
          title="Present today"
          value={stats.presentTotal}
          hint={`${stats.onLeaveCount} on approved leave · ${stats.notCheckedInCount} not checked in`}
          icon={CheckCircle2}
          tone="info"
          href="/attendance"
        />

        <StatCard
          title="Pending leave approvals"
          value={kpis.pendingApprovals.count}
          hint={
            kpis.pendingApprovals.byType.length > 0
              ? kpis.pendingApprovals.byType
                  .slice(0, 2)
                  .map((item) => `${item.name}: ${item.count}`)
                  .join(" · ")
              : "No pending requests"
          }
          icon={CalendarClock}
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <Clock className="size-4 text-primary" aria-hidden="true" />
                  Attendance trend
                </CardTitle>
                <CardDescription className="text-xs">
                  On-time versus late check-ins over the last 7 days
                </CardDescription>
              </div>
              <Badge variant="secondary" className="tabular-nums">
                {attendance7DayTotal}{" "}
                {attendance7DayTotal === 1 ? "check-in" : "check-ins"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            {attendance7DayTotal === 0 ? (
              <div className="flex h-[260px] flex-col items-center justify-center rounded-lg border border-dashed p-6 text-center">
                <AlertTriangle className="mb-2 size-8 text-muted-foreground/60" />
                <p className="text-sm font-medium text-foreground">
                  No attendance records yet
                </p>
                <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                  Check-ins will appear here as employees record their
                  attendance.
                </p>
                <Button asChild variant="outline" size="sm" className="mt-3">
                  <Link href="/attendance">Open attendance</Link>
                </Button>
              </div>
            ) : (
              <ChartContainer
                config={attendanceChartConfig}
                className="aspect-auto h-[260px] w-full"
              >
                <BarChart
                  data={attendance7Days}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    className="stroke-border/50"
                  />
                  <XAxis
                    dataKey="shortDate"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    className="text-[11px] text-muted-foreground"
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    allowDecimals={false}
                    className="text-[11px] text-muted-foreground"
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar
                    dataKey="onTime"
                    fill="var(--color-onTime)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                  />
                  <Bar
                    dataKey="late"
                    fill="var(--color-late)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <CalendarDays
                    className="size-4 text-primary"
                    aria-hidden="true"
                  />
                  Leave outcomes
                </CardTitle>
                <CardDescription className="text-xs">
                  Leave submissions by outcome over the last 30 days
                </CardDescription>
              </div>
              <Badge variant="secondary" className="tabular-nums">
                {leave30DayTotal}{" "}
                {leave30DayTotal === 1 ? "request" : "requests"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            {leave30DayTotal === 0 ? (
              <div className="flex h-[260px] flex-col items-center justify-center rounded-lg border border-dashed p-6 text-center">
                <CalendarIcon className="mb-2 size-8 text-muted-foreground/60" />
                <p className="text-sm font-medium text-foreground">
                  No leave requests in this period
                </p>
                <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                  New leave submissions will be grouped into five-day intervals.
                </p>
                <Button asChild variant="outline" size="sm" className="mt-3">
                  <Link href="/leaves">Open leave management</Link>
                </Button>
              </div>
            ) : (
              <>
                <ChartContainer
                  config={leaveTrendsChartConfig}
                  className="aspect-auto h-[260px] w-full"
                >
                  <BarChart
                    data={leaveTrends30Days}
                    margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      className="stroke-border/50"
                    />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      className="text-[10px] text-muted-foreground"
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      allowDecimals={false}
                      className="text-[11px] text-muted-foreground"
                    />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <ChartLegend content={<ChartLegendContent />} />
                    <Bar
                      dataKey="approved"
                      stackId="outcomes"
                      fill="var(--color-approved)"
                      maxBarSize={36}
                    />
                    <Bar
                      dataKey="pending"
                      stackId="outcomes"
                      fill="var(--color-pending)"
                      maxBarSize={36}
                    />
                    <Bar
                      dataKey="rejected"
                      stackId="outcomes"
                      fill="var(--color-rejected)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ChartContainer>
                <p className="mt-1 text-xs text-muted-foreground">
                  {approved30DayTotal} approved of {leave30DayTotal} requests.
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <CalendarClock
                  className="size-4 text-primary"
                  aria-hidden="true"
                />
                Approval queue
              </CardTitle>
              <CardDescription className="text-xs">
                Leave requests awaiting review.
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="shrink-0">
              <Link href="/leaves/approvals">
                View all <ArrowRight data-icon="inline-end" />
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
                    <EmptyTitle>No pending requests</EmptyTitle>
                    <EmptyDescription>
                      Leave requests will appear here when they need review.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {pendingApprovals.map((request) => (
                  <div
                    key={request.id}
                    className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-muted/20 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {request.employeeName}
                        <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                          · {request.departmentName}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {request.leaveTypeName} ·{" "}
                        {formatRange(request.startDate, request.endDate)} ·{" "}
                        {request.days} {request.days === 1 ? "day" : "days"}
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
          <CardFooter className="border-t border-border/60 bg-muted/10 px-4 py-2.5">
            <span className="text-[11px] text-muted-foreground">
              Showing {pendingApprovals.length} of {kpis.pendingApprovals.count}{" "}
              pending requests
            </span>
          </CardFooter>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <AlertTriangle
                    className="size-4 text-primary"
                    aria-hidden="true"
                  />
                  Today&apos;s exceptions
                </CardTitle>
                <CardDescription className="text-xs">
                  Late arrivals and missing checkouts
                </CardDescription>
              </div>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
              >
                <Link href="/attendance">Open</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {exceptions.length === 0 ? (
                <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
                  <CheckCircle2
                    className="size-3.5 text-emerald-500"
                    aria-hidden="true"
                  />
                  No attendance exceptions today.
                </div>
              ) : (
                <ul className="flex flex-col gap-2">
                  {exceptions.slice(0, 4).map((record) => (
                    <li
                      key={record.employeeId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/20 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-foreground">
                          {record.name}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {record.department}
                        </p>
                      </div>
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
                  {exceptions.length > 4 ? (
                    <li className="text-[11px] text-muted-foreground">
                      +{exceptions.length - 4} more exceptions
                    </li>
                  ) : null}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <CalendarDays
                    className="size-4 text-primary"
                    aria-hidden="true"
                  />
                  Upcoming holidays
                </CardTitle>
                <CardDescription className="text-xs">
                  Configured non-working days
                </CardDescription>
              </div>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
              >
                <Link href="/leaves/holidays">Manage</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {upcomingHolidays.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No upcoming holidays scheduled.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {upcomingHolidays.map((holiday) => (
                    <div
                      key={holiday.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-muted/20 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-foreground">
                          {holiday.name}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {holiday.dayOfWeek}, {holiday.formattedDate}
                        </p>
                      </div>
                      {holiday.isRecurring ? (
                        <Badge
                          variant="secondary"
                          className="shrink-0 text-[10px] font-normal"
                        >
                          Annual
                        </Badge>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Sparkles className="size-4 text-primary" aria-hidden="true" />
                Quick actions
              </CardTitle>
              <CardDescription className="text-xs">
                Common administrative tasks
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2 sm:grid-cols-2">
              {ADMIN_SHORTCUTS.map((shortcut) => (
                <Link
                  key={shortcut.href}
                  href={shortcut.href}
                  className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/20 px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
                >
                  <shortcut.icon
                    className="size-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span className="truncate">{shortcut.label}</span>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <AnnouncementsCard
          announcements={announcements}
          className="lg:col-span-2"
        />

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Activity className="size-4 text-primary" aria-hidden="true" />
              Recent activity
            </CardTitle>
            <CardDescription className="text-xs">
              Recent administrative actions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {auditActivity.length === 0 ? (
              <Empty className="border border-dashed border-border/60 py-8">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Activity />
                  </EmptyMedia>
                  <EmptyTitle>No activity yet</EmptyTitle>
                  <EmptyDescription>
                    Administrative actions will be recorded here.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <ol className="flex flex-col gap-3">
                {auditActivity.map((item) => (
                  <li key={item.id} className="flex gap-2.5">
                    <span
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary/70"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {formatAction(item.action)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {item.actorName ?? "System"} · {item.resourceType}
                      </p>
                      <p className="text-[11px] text-muted-foreground/80">
                        {new Date(item.createdAt).toLocaleString(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      <TeamCalendarCard
        events={calEvents}
        month={calMonth}
        year={calYear}
        monthParam="calMonth"
        yearParam="calYear"
        heading="Organization leave calendar"
        description="Approved and pending leave across all departments"
        todayIso={todayIso}
      />
    </div>
  )
}
