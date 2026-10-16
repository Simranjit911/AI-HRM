"use client";

import Link from "next/link";
import { HalfDay, LeaveRequestStatus, NotificationType } from "@prisma/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CalendarDays,
  Clock,
  Megaphone,
  Bell,
  ArrowRight,
  FileText,
  Calendar,
} from "lucide-react";
import { AttendanceWidget } from "./attendance-widget";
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
    <div className="space-y-6">
      {/* Welcome Bar */}
      <PageHeader
        title="Employee Dashboard"
        description={
          <>
            Welcome back, <span className="font-semibold text-foreground">{user.name}</span>. Here is your daily overview.
          </>
        }
        pageKey="dashboard"
      />

      <div className="grid gap-6 md:grid-cols-3">
        {/* Check-In / Check-Out Widget */}
        <div className="md:col-span-1">
          <AttendanceWidget todayRecord={todayRecord} />
        </div>

        {/* Leave Balances Cards */}
        <div className="md:col-span-2 grid gap-3 sm:grid-cols-3">
          {leaveSummary.balances.slice(0, 3).map((b) => (
            <Card key={b.id} className="flex flex-col justify-between">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xs font-medium truncate">{b.leaveTypeName}</CardTitle>
                <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{b.remainingDays.toFixed(1)}</div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Days remaining ({b.usedDays.toFixed(1)} used)
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Recent Leave Requests */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" />
                Recent Leave Requests
              </CardTitle>
              <CardDescription className="text-xs">Your latest applications</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="h-7 text-xs gap-1">
              <Link href="/leave">
                View All <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentLeaves.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                No recent leave requests.
              </p>
            ) : (
              <div className="space-y-2">
                {recentLeaves.slice(0, 4).map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between p-2.5 rounded-lg border text-xs"
                  >
                    <div>
                      <span className="font-semibold text-foreground">{l.leaveType.name}</span>
                      <span className="text-muted-foreground block text-[11px]">
                        {new Date(l.startDate).toLocaleDateString()} • {Number(l.days).toFixed(1)} day(s)
                      </span>
                    </div>
                    <Badge
                      variant={
                        l.status === LeaveRequestStatus.APPROVED
                          ? "outline"
                          : l.status === LeaveRequestStatus.PENDING
                          ? "secondary"
                          : "outline"
                      }
                      className={
                        l.status === LeaveRequestStatus.APPROVED
                          ? "border-emerald-500/30 text-emerald-600 bg-emerald-500/10 text-[10px]"
                          : "text-[10px]"
                      }
                    >
                      {l.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Latest Announcements */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-amber-500" />
                Organization Announcements
              </CardTitle>
              <CardDescription className="text-xs">Company updates and department bulletins</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {announcements.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                No active announcements right now.
              </p>
            ) : (
              <div className="space-y-3">
                {announcements.slice(0, 3).map((a) => {
                  const isRead = a.reads.length > 0;
                  return (
                    <div
                      key={a.id}
                      className={`p-3 rounded-lg border text-xs transition-colors ${
                        !isRead ? "bg-amber-500/5 border-amber-500/20" : "bg-card"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-foreground text-sm">{a.title}</span>
                        {!isRead && (
                          <Badge variant="secondary" className="text-[10px] bg-amber-500/15 text-amber-600">
                            New
                          </Badge>
                        )}
                      </div>
                      <p className="text-muted-foreground leading-relaxed">{a.body}</p>
                      <div className="flex items-center justify-between mt-2 pt-2 border-t text-[10px] text-muted-foreground">
                        <span>
                          By {a.createdBy.name} • {new Date(a.publishedAt).toLocaleDateString()}
                        </span>
                        {!isRead && (
                          <button
                            onClick={() => handleMarkAnnouncementRead(a.id)}
                            className="text-primary hover:underline font-medium"
                          >
                            Mark as read
                          </button>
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
