"use client";

import Link from "next/link";
import { LeaveRequestStatus } from "@prisma/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  Calendar,
  Clock,
  ArrowRight,
  UserPlus,
  CheckCircle2,
  CalendarDays,
  AlertCircle,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";

interface ManagerDashboardProps {
  user: {
    id: string;
    name: string;
  };
  teamHeadcount: number;
  activeHeadcount: number;
  pendingApprovals: Array<{
    id: string;
    startDate: Date;
    endDate: Date;
    days: any;
    employee: {
      user: { name: string; email: string };
    };
    leaveType: { name: string };
  }>;
  todayTeamAttendance: Array<{
    id: string;
    checkInAt: Date | null;
    checkOutAt: Date | null;
    isLate: boolean;
    employee: {
      user: { name: string; email: string };
    };
  }>;
}

export function ManagerDashboard({
  user,
  teamHeadcount,
  activeHeadcount,
  pendingApprovals,
  todayTeamAttendance,
}: ManagerDashboardProps) {
  const presentCount = todayTeamAttendance.filter((a) => a.checkInAt !== null).length;
  const lateCount = todayTeamAttendance.filter((a) => a.isLate).length;

  return (
    <div className="space-y-6">
      {/* Welcome Bar */}
      <PageHeader
        title="Manager Dashboard"
        description={
          <>
            Welcome back, <span className="font-semibold text-foreground">{user.name}</span>. Here is your team overview.
          </>
        }
        pageKey="dashboard"
      />

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Team Headcount</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamHeadcount}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {activeHeadcount} active members
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Approvals</CardTitle>
            <Calendar className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">{pendingApprovals.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Awaiting your approval</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Present Today</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">{presentCount}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Checked in for today&apos;s shift
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Lateness Today</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{lateCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Late arrivals tagged</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Pending Approvals Queue */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" />
                Pending Team Approvals ({pendingApprovals.length})
              </CardTitle>
              <CardDescription className="text-xs">Applications requiring your decision</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="h-7 text-xs gap-1">
              <Link href="/approvals">
                Open Queue <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {pendingApprovals.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                All team requests have been reviewed.
              </p>
            ) : (
              <div className="space-y-2">
                {pendingApprovals.slice(0, 4).map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between p-2.5 rounded-lg border text-xs"
                  >
                    <div>
                      <span className="font-semibold text-foreground">
                        {req.employee.user.name}
                      </span>
                      <span className="text-muted-foreground block text-[11px]">
                        {req.leaveType.name} • {Number(req.days).toFixed(1)} day(s)
                      </span>
                    </div>
                    <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                      <Link href="/approvals">Review</Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Team Shortcuts & Quick Navigation */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold">Team Management Actions</CardTitle>
            <CardDescription className="text-xs">Quick shortcuts to team workflows</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button asChild variant="outline" className="w-full justify-between">
              <Link href="/my-team">
                <span className="flex items-center gap-2 text-xs">
                  <Users className="h-4 w-4 text-primary" /> View Direct Reports Directory
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              </Link>
            </Button>

            <Button asChild variant="outline" className="w-full justify-between">
              <Link href="/leave/calendar">
                <span className="flex items-center gap-2 text-xs">
                  <CalendarDays className="h-4 w-4 text-primary" /> Monthly Team Leave Calendar
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              </Link>
            </Button>

            <Button asChild variant="outline" className="w-full justify-between">
              <Link href="/admin/invites">
                <span className="flex items-center gap-2 text-xs">
                  <UserPlus className="h-4 w-4 text-primary" /> Invite New Team Member
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
