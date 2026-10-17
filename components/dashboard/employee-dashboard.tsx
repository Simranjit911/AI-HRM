"use client";

import Link from "next/link";
import { LeaveRequestStatus, NotificationType } from "@prisma/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge, LeaveStatusBadge } from "@/components/ui/status-badge";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  CalendarDays,
  Megaphone,
  Bell,
  ArrowRight,
  Calendar,
  CalendarCheck2,
} from "lucide-react";
import { AttendanceWidget } from "./attendance-widget";
import { StatCard } from "./stat-card";
import { PageHeader } from "@/components/layout/page-header";
import { markAnnouncementReadAction } from "@/app/(dashboard)/notifications/actions";

interface EmployeeDashboardProps {
  user: {
    id: string;
    name: string;
    email: string;
  };
  todayRecord: any;
  leaveSummary: {
    balances: Array<{
      id: string;
      leaveTypeName: string;
      remainingDays: number;
      usedDays: number;
      entitledDays: number;
    }>;
    totalPendingDays: number;
  };
  recentLeaves: Array<{
    id: string;
    startDate: Date;
    endDate: Date;
    days: any;
    status: LeaveRequestStatus;
    leaveType: { name: string };
  }>;
  announcements: Array<{
    id: string;
    title: string;
    body: string;
    publishedAt: Date;
    createdBy: { name: string };
    department: { name: string } | null;
    reads: Array<{ id: string }>;
  }>;
  recentNotifications: Array<{
    id: string;
    title: string;
    body: string;
    type: NotificationType;
    isRead: boolean;
    createdAt: Date;
    linkUrl: string | null;
  }>;
}

function formatRange(start: Date, end: Date): string {
  const options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  return `${new Date(start).toLocaleDateString(undefined, options)} – ${new Date(
    end
  ).toLocaleDateString(undefined, options)}`;
}

export function EmployeeDashboard({
  user,
  todayRecord,
  leaveSummary,
  recentLeaves,
  announcements,
  recentNotifications,
}: EmployeeDashboardProps) {
  const handleMarkAnnouncementRead = async (id: string) => {
    await markAnnouncementReadAction(id);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Employee Dashboard"
        description={
          <>
            Welcome back,{" "}
            <span className="font-semibold text-foreground">{user.name}</span>.
            Here is your daily overview.
          </>
        }
        pageKey="dashboard"
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <AttendanceWidget todayRecord={todayRecord} />

        <div className="grid gap-4 sm:grid-cols-3 lg:col-span-2">
          {leaveSummary.balances.slice(0, 3).map((balance) => (
            <StatCard
              key={balance.id}
              title={balance.leaveTypeName}
              value={balance.remainingDays.toFixed(1)}
              hint={`${balance.usedDays.toFixed(1)} used of ${balance.entitledDays.toFixed(1)}`}
              icon={CalendarCheck2}
              className="h-full"
            />
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Calendar className="size-4 text-primary" />
                Recent Leave Requests
              </CardTitle>
              <CardDescription className="text-xs">
                Your latest applications
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/leaves">
                View All <ArrowRight data-icon="inline-end" />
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
                    Your leave applications will appear here.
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
                      <p className="truncate text-sm font-medium">
                        {leave.leaveType.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatRange(leave.startDate, leave.endDate)} •{" "}
                        {Number(leave.days).toFixed(1)} day(s)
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
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Bell className="size-4 text-primary" />
                Recent Notifications
              </CardTitle>
              <CardDescription className="text-xs">
                Latest updates for you
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/notifications">
                View All <ArrowRight data-icon="inline-end" />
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
                    You are all caught up for now.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="flex flex-col gap-2">
                {recentNotifications.slice(0, 4).map((notification) => (
                  <div
                    key={notification.id}
                    className="flex items-start gap-2.5 rounded-lg border border-border/60 bg-muted/20 p-3"
                  >
                    {!notification.isRead ? (
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                    ) : (
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-transparent" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {notification.title}
                      </p>
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {notification.body}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {new Date(notification.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Megaphone className="size-4 text-amber-500" />
              Announcements
            </CardTitle>
            <CardDescription className="text-xs">
              Company updates and department bulletins
            </CardDescription>
          </CardHeader>
          <CardContent>
            {announcements.length === 0 ? (
              <Empty className="border border-dashed border-border/60 py-8">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Megaphone />
                  </EmptyMedia>
                  <EmptyTitle>No announcements</EmptyTitle>
                  <EmptyDescription>
                    Organization updates will appear here.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="flex flex-col gap-2">
                {announcements.slice(0, 3).map((announcement) => {
                  const isRead = announcement.reads.length > 0;
                  return (
                    <div
                      key={announcement.id}
                      className="rounded-lg border border-border/60 bg-muted/20 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium">
                          {announcement.title}
                        </span>
                        {!isRead ? (
                          <Badge variant="warning">New</Badge>
                        ) : null}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {announcement.body}
                      </p>
                      <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-2 text-[11px] text-muted-foreground">
                        <span className="truncate">
                          {announcement.createdBy.name} •{" "}
                          {new Date(announcement.publishedAt).toLocaleDateString()}
                        </span>
                        {!isRead ? (
                          <Button
                            type="button"
                            variant="link"
                            size="sm"
                            className="h-auto shrink-0 p-0 text-xs"
                            onClick={() => handleMarkAnnouncementRead(announcement.id)}
                          >
                            Mark as read
                          </Button>
                        ) : (
                          <StatusBadge tone="neutral">Read</StatusBadge>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
