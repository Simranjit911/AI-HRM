"use client";

import Link from "next/link";
import {
  Users,
  Clock,
  CalendarClock,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Building2,
  CalendarDays,
  CheckCircle2,
  AlertCircle,
  FileText,
  Calendar as CalendarIcon,
  Sparkles,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart";
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";
import { TeamCalendarCard, type TeamLeaveEvent } from "./team-leave-calendar";
import type { AdminHRAnalyticsData } from "@/lib/services/dashboard-service";
import { cn } from "@/lib/utils";

const attendanceChartConfig = {
  onTime: {
    label: "On Time",
    color: "var(--chart-2)",
  },
  late: {
    label: "Late Arrival",
    color: "var(--chart-4)",
  },
} satisfies ChartConfig;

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
    label: "Rejected / Cancelled",
    color: "var(--chart-5)",
  },
} satisfies ChartConfig;

interface AdminHRAnalyticsDashboardProps {
  user: {
    id: string;
    name: string;
  };
  analytics: AdminHRAnalyticsData;
  calMonth: number;
  calYear: number;
  calEvents: TeamLeaveEvent[];
}

export function AdminHRAnalyticsDashboard({
  user,
  analytics,
  calMonth,
  calYear,
  calEvents,
}: AdminHRAnalyticsDashboardProps) {
  const { kpis, timeContext, attendance7Days, leaveTrends30Days, pendingApprovals, upcomingHolidays } =
    analytics;

  return (
    <div className="flex flex-col gap-6">
      {/* Page Heading & Time Context */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              HR Analytics & Workforce Overview
            </h1>
            <Badge variant="outline" className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-normal border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/5">
              <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live System
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Welcome back, <span className="font-semibold text-foreground">{user.name}</span>. Real-time workforce metrics, attendance, and leave management.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto rounded-lg border border-border/60 bg-muted/30 px-3 py-1.5 text-xs text-muted-foreground shadow-2xs">
          <Clock className="size-3.5 text-primary shrink-0" />
          <span className="font-medium text-foreground">{timeContext.formattedDate}</span>
          <span className="text-[10px] text-muted-foreground/70 uppercase tracking-wider">({timeContext.timeZone})</span>
        </div>
      </div>

      {/* Exactly Three Primary Metric KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* KPI Card 1: Total Employees */}
        <Card className="relative overflow-hidden border shadow-xs hover:shadow-sm transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Total Workforce
            </span>
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Users className="size-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight text-foreground">
                {kpis.totalEmployees.active}
              </span>
              <span className="text-xs text-muted-foreground">active employees</span>
            </div>
            <div className="flex items-center gap-2 pt-1 text-xs">
              {kpis.totalEmployees.growthPercent !== null ? (
                <div
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium",
                    kpis.totalEmployees.monthDelta >= 0
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                  )}
                >
                  {kpis.totalEmployees.monthDelta >= 0 ? (
                    <TrendingUp className="size-3" />
                  ) : (
                    <TrendingDown className="size-3" />
                  )}
                  {kpis.totalEmployees.monthDelta >= 0 ? "+" : ""}
                  {kpis.totalEmployees.monthDelta} ({kpis.totalEmployees.growthPercent}%)
                </div>
              ) : (
                <span className="text-[11px] text-muted-foreground">Baseline month</span>
              )}
              <span className="text-muted-foreground/80 text-[11px]">
                {kpis.totalEmployees.current} total enrolled
              </span>
            </div>
          </CardContent>
          <CardFooter className="pt-2 border-t border-border/40 text-[11px] text-muted-foreground flex justify-between items-center">
            <span>Organizational Headcount</span>
            <Link
              href="/employees"
              className="text-primary hover:underline font-medium inline-flex items-center gap-1"
            >
              Directory <ArrowRight className="size-3" />
            </Link>
          </CardFooter>
        </Card>

        {/* KPI Card 2: Attendance Today */}
        <Card className="relative overflow-hidden border shadow-xs hover:shadow-sm transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Attendance Today
            </span>
            <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight text-foreground">
                {kpis.attendanceToday.presentCount}
              </span>
              <span className="text-xs text-muted-foreground">
                of {kpis.attendanceToday.totalActive} checked in
              </span>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Badge
                variant="secondary"
                className="font-medium text-[11px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-none"
              >
                {kpis.attendanceToday.attendanceRate}% Attendance Rate
              </Badge>
              <span className="text-[11px] text-muted-foreground truncate">
                {kpis.attendanceToday.onTimeCount} on time, {kpis.attendanceToday.lateCount} late
              </span>
            </div>
          </CardContent>
          <CardFooter className="pt-2 border-t border-border/40 text-[11px] text-muted-foreground flex justify-between items-center">
            <span className="truncate">{kpis.attendanceToday.formattedDate}</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">Verified Active</span>
          </CardFooter>
        </Card>

        {/* KPI Card 3: Pending Leave Approvals */}
        <Card className="relative overflow-hidden border shadow-xs hover:shadow-sm transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Pending Approvals
            </span>
            <div className="flex size-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <CalendarClock className="size-4" />
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight text-foreground">
                {kpis.pendingApprovals.count}
              </span>
              <span className="text-xs text-muted-foreground">requests awaiting action</span>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {kpis.pendingApprovals.byType.length > 0 ? (
                kpis.pendingApprovals.byType.slice(0, 3).map((item) => (
                  <Badge
                    key={item.name}
                    variant="outline"
                    className="text-[10px] font-normal px-1.5 py-0 border-amber-500/30 text-amber-700 dark:text-amber-300 bg-amber-500/5"
                  >
                    {item.name}: {item.count}
                  </Badge>
                ))
              ) : (
                <span className="text-[11px] text-muted-foreground">All leave queues cleared</span>
              )}
            </div>
          </CardContent>
          <CardFooter className="pt-2 border-t border-border/40 text-[11px] text-muted-foreground flex justify-between items-center">
            <span>Decision Queue</span>
            <Link
              href="/leaves/approvals"
              className="text-primary hover:underline font-medium inline-flex items-center gap-1"
            >
              Open Approvals <ArrowRight className="size-3" />
            </Link>
          </CardFooter>
        </Card>
      </div>

      {/* Row 2: Two Charts Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* First Chart: Employee Attendance (Last 7 Days) */}
        <Card className="border shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Clock className="size-4 text-primary" />
                  Employee Attendance (Last 7 Days)
                </CardTitle>
                <CardDescription className="text-xs">
                  Daily on-time arrivals versus late check-ins across the active workforce
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {attendance7Days.every((d) => d.totalPresent === 0) ? (
              <div className="flex h-[260px] flex-col items-center justify-center text-center p-6 border border-dashed rounded-lg">
                <AlertCircle className="size-8 text-muted-foreground/60 mb-2" />
                <p className="text-xs font-medium text-foreground">No Attendance Records Logged</p>
                <p className="text-[11px] text-muted-foreground max-w-xs mt-0.5">
                  Check-ins will appear here as employees log their daily attendance via self-service.
                </p>
              </div>
            ) : (
              <ChartContainer config={attendanceChartConfig} className="aspect-auto h-[260px] w-full">
                <BarChart data={attendance7Days} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border/50" />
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
                  <Bar dataKey="onTime" fill="var(--color-onTime)" radius={[4, 4, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="late" fill="var(--color-late)" radius={[4, 4, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        {/* Second Chart: HR Analytics (Leave Request Trends - Last 30 Days) */}
        <Card className="border shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <CalendarDays className="size-4 text-primary" />
                  Leave Request Trends (Last 30 Days)
                </CardTitle>
                <CardDescription className="text-xs">
                  Volume of leave applications by outcome over 5-day consecutive intervals
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {leaveTrends30Days.every((d) => d.total === 0) ? (
              <div className="flex h-[260px] flex-col items-center justify-center text-center p-6 border border-dashed rounded-lg">
                <CalendarIcon className="size-8 text-muted-foreground/60 mb-2" />
                <p className="text-xs font-medium text-foreground">No Leave Requests In Period</p>
                <p className="text-[11px] text-muted-foreground max-w-xs mt-0.5">
                  Recent leave submissions and approval workflows will be visualized here.
                </p>
              </div>
            ) : (
              <ChartContainer config={leaveTrendsChartConfig} className="aspect-auto h-[260px] w-full">
                <BarChart data={leaveTrends30Days} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border/50" />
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
                  <Bar dataKey="approved" stackId="a" fill="var(--color-approved)" radius={[0, 0, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="pending" stackId="a" fill="var(--color-pending)" radius={[0, 0, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="rejected" stackId="a" fill="var(--color-rejected)" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Pending Approvals Queue (2 Cols) & Upcoming Holidays (1 Col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pending Approvals Table */}
        <Card className="lg:col-span-2 border shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <CalendarClock className="size-4 text-primary" />
                Pending Leave Approvals
              </CardTitle>
              <CardDescription className="text-xs">
                Submissions awaiting supervisor or administrative review
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="h-8 gap-1 text-xs">
              <Link href="/leaves/approvals">
                View All Queue <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {pendingApprovals.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
                <CheckCircle2 className="size-8 text-emerald-500 mb-2 opacity-80" />
                <p className="text-xs font-semibold text-foreground">All Clear</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  There are no pending leave requests awaiting approval at this time.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead className="text-xs font-medium">Employee</TableHead>
                      <TableHead className="text-xs font-medium">Category</TableHead>
                      <TableHead className="text-xs font-medium">Requested Dates</TableHead>
                      <TableHead className="text-xs font-medium">Days</TableHead>
                      <TableHead className="text-xs font-medium text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingApprovals.map((req) => (
                      <TableRow key={req.id} className="hover:bg-muted/40 transition-colors">
                        <TableCell className="py-2.5">
                          <div className="flex flex-col">
                            <span className="font-medium text-xs text-foreground">
                              {req.employeeName}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              {req.departmentName} • {req.employeeCode}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="py-2.5">
                          <Badge variant="outline" className="text-[10px] font-normal px-2 py-0.5">
                            {req.leaveTypeName}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                          {req.startDate} to {req.endDate}
                        </TableCell>
                        <TableCell className="py-2.5 text-xs font-medium text-foreground">
                          {req.days} {req.days === 1 ? "day" : "days"}
                        </TableCell>
                        <TableCell className="py-2.5 text-right">
                          <Button asChild size="sm" variant="outline" className="h-7 text-xs px-2.5">
                            <Link href="/leaves/approvals">Review</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
          <CardFooter className="py-3 px-6 border-t border-border/40 bg-muted/10 flex items-center justify-between">
            <span className="text-[11px] text-muted-foreground">
              Showing top {pendingApprovals.length} pending items
            </span>
            <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs text-primary font-medium">
              <Link href="/leaves/approvals">
                Go to Approvals Page →
              </Link>
            </Button>
          </CardFooter>
        </Card>

        {/* Upcoming Holidays & Quick Hub */}
        <div className="flex flex-col gap-6">
          <Card className="border shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <CalendarDays className="size-4 text-primary" />
                  Upcoming Holidays
                </CardTitle>
                <CardDescription className="text-xs">
                  Configured non-working company holidays
                </CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm" className="h-7 text-xs px-2">
                <Link href="/leaves/holidays">Manage</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {upcomingHolidays.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-foreground">
                  No upcoming holidays scheduled.
                </div>
              ) : (
                upcomingHolidays.map((holiday) => (
                  <div
                    key={holiday.id}
                    className="flex items-center justify-between p-2.5 rounded-lg border border-border/50 bg-muted/20 hover:bg-muted/40 transition-colors"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-medium text-foreground truncate">
                        {holiday.name}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {holiday.dayOfWeek}, {holiday.formattedDate}
                      </span>
                    </div>
                    {holiday.isRecurring && (
                      <Badge variant="secondary" className="text-[10px] shrink-0 font-normal">
                        Annual
                      </Badge>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Quick Hub for Administration */}
          <Card className="border shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Sparkles className="size-4 text-primary" />
                Administrative Shortcuts
              </CardTitle>
              <CardDescription className="text-xs">
                Direct access to core administrative modules
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2">
              <Link
                href="/employees"
                className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/20 p-2 text-xs font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
              >
                <Users className="size-3.5 text-primary shrink-0" />
                <span className="truncate">Employees</span>
              </Link>
              <Link
                href="/departments"
                className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/20 p-2 text-xs font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
              >
                <Building2 className="size-3.5 text-primary shrink-0" />
                <span className="truncate">Departments</span>
              </Link>
              <Link
                href="/leaves/types"
                className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/20 p-2 text-xs font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
              >
                <FileText className="size-3.5 text-primary shrink-0" />
                <span className="truncate">Leave Types</span>
              </Link>
              <Link
                href="/leaves/schedules"
                className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/20 p-2 text-xs font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
              >
                <Clock className="size-3.5 text-primary shrink-0" />
                <span className="truncate">Work Schedules</span>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Team Leave Calendar */}
      <TeamCalendarCard
        events={calEvents}
        month={calMonth}
        year={calYear}
        monthParam="calMonth"
        yearParam="calYear"
        heading="Organization Leave Calendar"
        description="Approved and pending (provisional) time-off across all departments"
      />
    </div>
  );
}
