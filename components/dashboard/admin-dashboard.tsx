"use client";

import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Users,
  Building2,
  Calendar,
  Clock,
  ArrowRight,
  UserPlus,
  ShieldCheck,
  FileText,
  CalendarDays,
  CalendarClock,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "./stat-card";
import { AdminAttendanceMonitor } from "./admin-attendance-monitor";
import type { AdminAttendanceData } from "@/lib/services/dashboard-service";
import {
  TeamCalendarCard,
  type TeamLeaveEvent,
} from "./team-leave-calendar";
import { Bar, BarChart, XAxis, YAxis } from "recharts";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

const departmentChartConfig = {
  employees: {
    label: "Employees",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

const ADMIN_SHORTCUTS: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: "/admin/employees", label: "Employees", icon: Users },
  { href: "/admin/departments", label: "Departments", icon: Building2 },
  { href: "/admin/invites", label: "Invites & Access", icon: UserPlus },
  { href: "/approvals", label: "Approvals", icon: Calendar },
  { href: "/leave/calendar", label: "Team Calendar", icon: CalendarDays },
  { href: "/admin/leave-types", label: "Leave Types", icon: FileText },
  { href: "/admin/schedule", label: "Work Schedule", icon: CalendarClock },
  { href: "/admin/holidays", label: "Holidays", icon: Calendar },
  { href: "/documents", label: "Documents", icon: FileText },
];

interface AdminDashboardProps {
  user: {
    id: string;
    name: string;
  };
  totalEmployees: number;
  activeEmployees: number;
  departments: Array<{
    id: string;
    name: string;
    _count: { employees: number };
  }>;
  totalPendingLeaves: number;
  todayAttendance: {
    present: number;
    late: number;
  };
  calMonth: number;
  calYear: number;
  calEvents: TeamLeaveEvent[];
  attendanceData: AdminAttendanceData | null;
}

export function AdminDashboard({
  user,
  totalEmployees,
  activeEmployees,
  departments,
  totalPendingLeaves,
  todayAttendance,
  calMonth,
  calYear,
  calEvents,
  attendanceData,
}: AdminDashboardProps) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="System Administrator Dashboard"
        description={
          <>
            Welcome back,{" "}
            <span className="font-semibold text-foreground">{user.name}</span>.
            Organization-wide health, personnel oversight, and administration.
          </>
        }
        pageKey="dashboard"
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Employees"
          value={totalEmployees}
          hint={`${activeEmployees} active accounts`}
          icon={Users}
        />
        <StatCard
          title="Departments"
          value={departments.length}
          hint="Functional operating units"
          icon={Building2}
        />
        <StatCard
          title="Pending Leaves"
          value={totalPendingLeaves}
          hint="Awaiting a decision"
          icon={Calendar}
          tone="warning"
          coloredValue
        />
        <StatCard
          title="Check-ins Today"
          value={todayAttendance.present}
          hint={`${todayAttendance.late} marked late`}
          icon={Clock}
          tone="success"
          coloredValue
        />
      </div>

      <AdminAttendanceMonitor initialData={attendanceData} />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Building2 className="size-4 text-primary" />
                Department Distribution
              </CardTitle>
              <CardDescription className="text-xs">
                Personnel allocation by functional division
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/departments">
                Manage <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {departments.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No departments defined yet.
              </p>
            ) : (
              <ChartContainer
                config={departmentChartConfig}
                className="aspect-auto h-[260px] w-full"
              >
                <BarChart
                  data={departments.map((dept) => ({
                    name: dept.name,
                    employees: dept._count.employees,
                  }))}
                  layout="vertical"
                  margin={{ left: 0, right: 16 }}
                >
                  <XAxis type="number" dataKey="employees" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                  />
                  <ChartTooltip
                    cursor={{ fill: "var(--muted)", fillOpacity: 0.5 }}
                    content={<ChartTooltipContent hideLabel />}
                  />
                  <Bar
                    dataKey="employees"
                    fill="var(--color-employees)"
                    radius={4}
                    barSize={22}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <ShieldCheck className="size-4 text-primary" />
              Admin Shortcuts
            </CardTitle>
            <CardDescription className="text-xs">
              Direct access to the administrative hub
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {ADMIN_SHORTCUTS.map((shortcut) => (
              <Link
                key={shortcut.href + shortcut.label}
                href={shortcut.href}
                className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/20 px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
              >
                <shortcut.icon className="size-3.5 shrink-0 text-primary" />
                <span className="truncate">{shortcut.label}</span>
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
        heading="Team Leave Calendar"
        description="Approved and pending (provisional) time-off across the organization"
      />
    </div>
  );
}
