"use client";

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { AdminAttendanceMonitor } from "./admin-attendance-monitor";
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
  totalDocuments: number;
}

export function AdminDashboard({
  user,
  totalEmployees,
  activeEmployees,
  departments,
  totalPendingLeaves,
  todayAttendance,
  totalDocuments,
}: AdminDashboardProps) {
  return (
    <div className="flex flex-col gap-6">
      {/* Welcome Bar */}
      <PageHeader
        title="System Administrator Dashboard"
        description="Organization-wide health, personnel oversight, and administration control center."
        pageKey="dashboard"
      />

      {/* Primary Metrics Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/70 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Employees</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalEmployees}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {activeEmployees} active accounts
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Departments</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{departments.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Functional operating units</p>
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Org Pending Leaves</CardTitle>
            <Calendar className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">{totalPendingLeaves}</div>
            <p className="text-xs text-muted-foreground mt-1">Awaiting decision</p>
          </CardContent>
        </Card>

        <Card className="border-border/70 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today&apos;s Check-ins</CardTitle>
            <Clock className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">{todayAttendance.present}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {todayAttendance.late} marked late
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Real-time Employee Attendance & Punctuality Analytics */}
      <AdminAttendanceMonitor />

      <div className="grid gap-6 md:grid-cols-3">
        {/* Department Breakdown */}
        <Card className="border-border/70 shadow-xs md:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                Department Distribution
              </CardTitle>
              <CardDescription className="text-xs">
                Personnel allocation by functional division
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="h-7 text-xs gap-1">
              <Link href="/admin/departments">
                Manage <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {departments.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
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

        {/* Administration Quick Shortcuts */}
        <Card className="border-border/70 shadow-xs">
          <CardHeader>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Admin Controls
            </CardTitle>
            <CardDescription className="text-xs">Direct access to administrative hub</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button asChild variant="outline" size="sm" className="w-full justify-between h-8 text-xs">
              <Link href="/admin/employees">
                <span className="flex items-center gap-2">
                  <Users className="h-3.5 w-3.5 text-primary" /> Employees Directory
                </span>
                <ArrowRight className="h-3 w-3 text-muted-foreground" />
              </Link>
            </Button>

            <Button asChild variant="outline" size="sm" className="w-full justify-between h-8 text-xs">
              <Link href="/admin/invites">
                <span className="flex items-center gap-2">
                  <UserPlus className="h-3.5 w-3.5 text-primary" /> Invite Access
                </span>
                <ArrowRight className="h-3 w-3 text-muted-foreground" />
              </Link>
            </Button>

            <Button asChild variant="outline" size="sm" className="w-full justify-between h-8 text-xs">
              <Link href="/approvals">
                <span className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-primary" /> Approval Queue
                </span>
                <ArrowRight className="h-3 w-3 text-muted-foreground" />
              </Link>
            </Button>

            <Button asChild variant="outline" size="sm" className="w-full justify-between h-8 text-xs">
              <Link href="/leave/calendar">
                <span className="flex items-center gap-2">
                  <CalendarDays className="h-3.5 w-3.5 text-primary" /> Team Leave Calendar
                </span>
                <ArrowRight className="h-3 w-3 text-muted-foreground" />
              </Link>
            </Button>

            <Button asChild variant="outline" size="sm" className="w-full justify-between h-8 text-xs">
              <Link href="/admin/leave-types">
                <span className="flex items-center gap-2">
                  <CalendarDays className="h-3.5 w-3.5 text-primary" /> Leave Entitlements
                </span>
                <ArrowRight className="h-3 w-3 text-muted-foreground" />
              </Link>
            </Button>

            <Button asChild variant="outline" size="sm" className="w-full justify-between h-8 text-xs">
              <Link href="/admin/schedule">
                <span className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-primary" /> Operating Hours
                </span>
                <ArrowRight className="h-3 w-3 text-muted-foreground" />
              </Link>
            </Button>

            <Button asChild variant="outline" size="sm" className="w-full justify-between h-8 text-xs">
              <Link href="/admin/holidays">
                <span className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-primary" /> Organization Holidays
                </span>
                <ArrowRight className="h-3 w-3 text-muted-foreground" />
              </Link>
            </Button>

            <Button asChild variant="outline" size="sm" className="w-full justify-between h-8 text-xs">
              <Link href="/documents">
                <span className="flex items-center gap-2">
                  <FileText className="h-3.5 w-3.5 text-primary" /> Document Repository
                </span>
                <ArrowRight className="h-3 w-3 text-muted-foreground" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
