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
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Users,
  Calendar,
  Clock,
  ArrowRight,
  UserPlus,
  CheckCircle2,
  CalendarDays,
  type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "./stat-card";
import {
  TeamCalendarCard,
  type TeamLeaveEvent,
} from "./team-leave-calendar";

const TEAM_SHORTCUTS: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: "/my-team", label: "View Direct Reports", icon: Users },
  { href: "/leaves/calendar", label: "Monthly Team Calendar", icon: CalendarDays },
  { href: "/employees/invite", label: "Invite Team Member", icon: UserPlus },
];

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
  calMonth: number;
  calYear: number;
  calEvents: TeamLeaveEvent[];
}

function formatRange(start: Date, end: Date): string {
  const options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  return `${new Date(start).toLocaleDateString(undefined, options)} – ${new Date(
    end
  ).toLocaleDateString(undefined, options)}`;
}

export function ManagerDashboard({
  user,
  teamHeadcount,
  activeHeadcount,
  pendingApprovals,
  todayTeamAttendance,
  calMonth,
  calYear,
  calEvents,
}: ManagerDashboardProps) {
  const presentCount = todayTeamAttendance.filter((a) => a.checkInAt !== null).length;
  const lateCount = todayTeamAttendance.filter((a) => a.isLate).length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Manager Dashboard"
        description={
          <>
            Welcome back,{" "}
            <span className="font-semibold text-foreground">{user.name}</span>.
            Here is your team overview.
          </>
        }
        pageKey="dashboard"
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Team Headcount"
          value={teamHeadcount}
          hint={`${activeHeadcount} active members`}
          icon={Users}
        />
        <StatCard
          title="Pending Approvals"
          value={pendingApprovals.length}
          hint="Awaiting your decision"
          icon={Calendar}
          tone="warning"
          coloredValue
        />
        <StatCard
          title="Present Today"
          value={presentCount}
          hint="Checked in for today's shift"
          icon={CheckCircle2}
          tone="success"
          coloredValue
        />
        <StatCard
          title="Lateness Today"
          value={lateCount}
          hint="Late arrivals tagged"
          icon={Clock}
          tone={lateCount > 0 ? "warning" : "default"}
          coloredValue={lateCount > 0}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Calendar className="size-4 text-primary" />
                Pending Team Approvals ({pendingApprovals.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Applications requiring your decision
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/leaves/approvals">
                Open Queue <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {pendingApprovals.length === 0 ? (
              <Empty className="border border-dashed border-border/60 py-8">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <CheckCircle2 />
                  </EmptyMedia>
                  <EmptyTitle>All caught up</EmptyTitle>
                  <EmptyDescription>
                    All team requests have been reviewed.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="flex flex-col gap-2">
                {pendingApprovals.slice(0, 4).map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/20 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {req.employee.user.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {req.leaveType.name} • {Number(req.days).toFixed(1)} day(s)
                        {" • "}
                        {formatRange(req.startDate, req.endDate)}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline">
                      <Link href="/leaves/approvals">Review</Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Users className="size-4 text-primary" />
              Team Shortcuts
            </CardTitle>
            <CardDescription className="text-xs">
              Quick access to team workflows
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            {TEAM_SHORTCUTS.map((shortcut) => (
              <Link
                key={shortcut.href}
                href={shortcut.href}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <shortcut.icon className="size-3.5 shrink-0 text-primary" />
                  <span className="truncate">{shortcut.label}</span>
                </span>
                <ArrowRight className="size-3 shrink-0" />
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
        description="Approved and pending (provisional) time-off for you and your direct reports"
      />
    </div>
  );
}
