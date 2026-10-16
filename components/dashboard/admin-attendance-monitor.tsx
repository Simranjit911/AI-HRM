"use client";

import React, { useEffect, useState } from "react";
import { useApp } from "@/context/app-context";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Clock,
  Search,
  CheckCircle2,
  AlertTriangle,
  UserX,
  Calendar,
  LogOut,
  RefreshCw,
} from "lucide-react";
import { SectionLoading, SectionErrorBox } from "@/components/ui/status-wrapper";

export function AdminAttendanceMonitor() {
  const {
    adminAttendance,
    adminAttendanceLoading,
    adminAttendanceError,
    fetchAdminAttendance,
  } = useApp();

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("ALL");

  useEffect(() => {
    if (!adminAttendance) {
      fetchAdminAttendance();
    }
  }, [adminAttendance, fetchAdminAttendance]);

  if (adminAttendanceLoading && !adminAttendance) {
    return <SectionLoading message="Loading live organization attendance records..." />;
  }

  if (adminAttendanceError && !adminAttendance) {
    return (
      <SectionErrorBox
        message={adminAttendanceError}
        onRetry={() => fetchAdminAttendance()}
      />
    );
  }

  const records = adminAttendance?.records || [];
  const stats = adminAttendance?.stats || {
    totalEmployees: 0,
    presentTotal: 0,
    onTimeCount: 0,
    lateCount: 0,
    checkedOutCount: 0,
    onLeaveCount: 0,
    notCheckedInCount: 0,
    attendanceRate: 0,
    onTimeRate: 0,
  };
  const chartData = adminAttendance?.chartData || [];

  const filteredRecords = records.filter((r) => {
    const matchesSearch =
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.email.toLowerCase().includes(search.toLowerCase()) ||
      r.department.toLowerCase().includes(search.toLowerCase()) ||
      r.employeeCode.toLowerCase().includes(search.toLowerCase());

    if (!matchesSearch) return false;
    if (filterStatus === "ALL") return true;
    return r.status === filterStatus;
  });

  const formatTime = (isoString: string | null) => {
    if (!isoString) return "—";
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PRESENT":
        return (
          <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[11px] gap-1">
            <CheckCircle2 className="h-3 w-3" />
            Present (On Time)
          </Badge>
        );
      case "LATE":
        return (
          <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20 text-[11px] gap-1">
            <AlertTriangle className="h-3 w-3" />
            Late Arrival
          </Badge>
        );
      case "CHECKED_OUT":
        return (
          <Badge variant="outline" className="bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20 text-[11px] gap-1">
            <LogOut className="h-3 w-3" />
            Checked Out
          </Badge>
        );
      case "MISSING_CHECKOUT":
        return (
          <Badge className="bg-destructive/15 text-destructive border-destructive/20 text-[11px] gap-1">
            <AlertTriangle className="h-3 w-3" />
            Missing Checkout
          </Badge>
        );
      case "ON_LEAVE":
        return (
          <Badge className="bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20 text-[11px] gap-1">
            <Calendar className="h-3 w-3" />
            On Leave
          </Badge>
        );
      case "NOT_CHECKED_IN":
      default:
        return (
          <Badge variant="outline" className="text-muted-foreground border-border/80 text-[11px] gap-1">
            <UserX className="h-3 w-3" />
            Not Checked In
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Attendance Analytics & Charts Card */}
      <Card className="border shadow-xs">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 gap-2">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Real-Time Attendance Analytics & Punctuality
            </CardTitle>
            <CardDescription>
              Organization-wide attendance distribution, punctuality breakdown, and daily rates.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={adminAttendanceLoading}
            onClick={() => fetchAdminAttendance()}
            className="h-8 gap-1.5 text-xs self-start sm:self-auto"
          >
            <RefreshCw className={`h-3 w-3 ${adminAttendanceLoading ? "animate-spin text-primary" : ""}`} />
            <span>Update Live</span>
          </Button>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Key Metric Numbers */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-border/50 bg-muted/20 p-3">
              <span className="text-xs text-muted-foreground font-medium">Attendance Rate</span>
              <div className="text-xl font-bold text-foreground mt-1">{stats.attendanceRate}%</div>
              <span className="text-[11px] text-muted-foreground">
                {stats.presentTotal} / {stats.totalEmployees} employees active
              </span>
            </div>

            <div className="rounded-xl border border-border/50 bg-muted/20 p-3">
              <span className="text-xs text-muted-foreground font-medium">On-Time Rate</span>
              <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{stats.onTimeRate}%</div>
              <span className="text-[11px] text-muted-foreground">
                {stats.onTimeCount} on-time arrivals
              </span>
            </div>

            <div className="rounded-xl border border-border/50 bg-muted/20 p-3">
              <span className="text-xs text-muted-foreground font-medium">Late Arrivals</span>
              <div className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-1">{stats.lateCount}</div>
              <span className="text-[11px] text-muted-foreground">
                Exceeded grace period
              </span>
            </div>

            <div className="rounded-xl border border-border/50 bg-muted/20 p-3">
              <span className="text-xs text-muted-foreground font-medium">On Approved Leave</span>
              <div className="text-xl font-bold text-blue-600 dark:text-blue-400 mt-1">{stats.onLeaveCount}</div>
              <span className="text-[11px] text-muted-foreground">
                Official absence
              </span>
            </div>
          </div>

          {/* Visual Distribution Chart Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Attendance Distribution Breakdown</span>
              <span>Total: {stats.totalEmployees} Active Personnel</span>
            </div>

            {/* Segmented Progress Chart */}
            <div className="h-4 w-full flex rounded-full overflow-hidden bg-muted/40 p-0.5 border border-border/40">
              {chartData.map((item) => {
                if (item.count === 0) return null;
                const widthPercent = (item.count / (stats.totalEmployees || 1)) * 100;
                const bgClasses = {
                  emerald: "bg-emerald-500",
                  amber: "bg-amber-500",
                  teal: "bg-teal-500",
                  blue: "bg-blue-500",
                  muted: "bg-slate-400 dark:bg-slate-600",
                }[item.color] || "bg-primary";

                return (
                  <div
                    key={item.name}
                    style={{ width: `${Math.max(widthPercent, 3)}%` }}
                    className={`${bgClasses} transition-all duration-300 relative group cursor-pointer`}
                    title={`${item.name}: ${item.count} (${item.percentage}%)`}
                  />
                );
              })}
            </div>

            {/* Chart Legend */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              {chartData.map((item) => {
                const dotClasses = {
                  emerald: "bg-emerald-500",
                  amber: "bg-amber-500",
                  teal: "bg-teal-500",
                  blue: "bg-blue-500",
                  muted: "bg-slate-400 dark:bg-slate-600",
                }[item.color] || "bg-primary";

                return (
                  <div key={item.name} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className={`h-2.5 w-2.5 rounded-full ${dotClasses}`} />
                    <span className="font-medium text-foreground">{item.name}:</span>
                    <span>
                      {item.count} ({item.percentage}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Employee Checking Times & Attendance Table */}
      <Card className="border shadow-xs">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 gap-3">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Employee Check-In Times & Attendance Ledger
            </CardTitle>
            <CardDescription>
              Real-time server check-in stamps, check-out timestamps, worked duration, and current status.
            </CardDescription>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative w-56">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search employee..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 h-8 text-xs bg-muted/20"
              />
            </div>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="ALL">All Statuses ({records.length})</option>
              <option value="PRESENT">Present (On Time)</option>
              <option value="LATE">Late Arrival</option>
              <option value="CHECKED_OUT">Checked Out</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="NOT_CHECKED_IN">Not Checked In</option>
            </select>
          </div>
        </CardHeader>

        <CardContent>
          <div className="rounded-lg border border-border/60 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="text-xs font-semibold">Employee</TableHead>
                  <TableHead className="text-xs font-semibold">Department</TableHead>
                  <TableHead className="text-xs font-semibold">Check-In Time</TableHead>
                  <TableHead className="text-xs font-semibold">Check-Out Time</TableHead>
                  <TableHead className="text-xs font-semibold">Worked Duration</TableHead>
                  <TableHead className="text-xs font-semibold">Status</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {filteredRecords.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-28 text-center text-xs text-muted-foreground">
                      No employee attendance records found matching filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredRecords.map((r) => (
                    <TableRow key={r.employeeId} className="hover:bg-muted/20 transition-colors">
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-semibold text-xs text-foreground">{r.name}</span>
                          <span className="text-[11px] text-muted-foreground">
                            {r.employeeCode} · {r.email}
                          </span>
                        </div>
                      </TableCell>

                      <TableCell className="text-xs text-foreground/90 font-medium">
                        {r.department}
                      </TableCell>

                      <TableCell className="text-xs font-mono">
                        {r.checkInAt ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-foreground">{formatTime(r.checkInAt)}</span>
                            {r.isLate && (
                              <span className="text-[10px] text-amber-600 dark:text-amber-400 font-sans font-medium">
                                (Late)
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-[11px]">Not checked in</span>
                        )}
                      </TableCell>

                      <TableCell className="text-xs font-mono">
                        {r.checkOutAt ? (
                          <span className="font-medium text-foreground">{formatTime(r.checkOutAt)}</span>
                        ) : r.checkInAt ? (
                          <span className="text-emerald-600 dark:text-emerald-400 text-[11px] font-sans font-medium">
                            Active session
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>

                      <TableCell className="text-xs">
                        {r.workedMinutes > 0 ? (
                          <span className="font-medium text-foreground">
                            {r.workedHours} hrs ({r.workedMinutes}m)
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>

                      <TableCell>
                        {getStatusBadge(r.status)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
