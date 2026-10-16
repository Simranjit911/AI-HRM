"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AttendanceSource, CorrectionStatus, Role } from "@prisma/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  Calendar,
  AlertTriangle,
  CheckCircle2,
  FileEdit,
  History,
  Timer,
} from "lucide-react";
import { AttendanceWidget } from "@/components/dashboard/attendance-widget";
import { PageHeader } from "@/components/layout/page-header";
import { AdminAttendanceMonitor } from "@/components/dashboard/admin-attendance-monitor";
import { createCorrectionAction } from "./actions";

interface AttendanceRecordItem {
  id: string;
  date: Date;
  checkInAt: Date | null;
  checkOutAt: Date | null;
  workedMinutes: number;
  breakMinutes: number;
  isLate: boolean;
  isEarlyDeparture: boolean;
  missingCheckout: boolean;
  source: AttendanceSource;
  corrections: Array<{
    id: string;
    status: CorrectionStatus;
    reason: string;
    resolutionComment: string | null;
  }>;
}

interface MonthlySummaryData {
  month: number;
  year: number;
  totalDays: number;
  lateCount: number;
  earlyDepartureCount: number;
  missingCheckoutCount: number;
  totalWorkedMinutes: number;
  totalWorkedHours: string;
}

export function AttendanceClient({
  role,
  todayRecord,
  records,
  summary,
}: {
  role?: Role;
  todayRecord: any;
  records: AttendanceRecordItem[];
  summary: MonthlySummaryData;
}) {
  const [correctionTarget, setCorrectionTarget] = useState<AttendanceRecordItem | null>(null);
  const [requestedIn, setRequestedIn] = useState("");
  const [requestedOut, setRequestedOut] = useState("");
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleOpenCorrection = (rec: AttendanceRecordItem) => {
    setCorrectionTarget(rec);
    setRequestedIn(
      rec.checkInAt ? new Date(rec.checkInAt).toISOString().slice(0, 16) : ""
    );
    setRequestedOut(
      rec.checkOutAt ? new Date(rec.checkOutAt).toISOString().slice(0, 16) : ""
    );
    setReason("");
  };

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionTarget) return;

    setIsSubmitting(true);
    const formData = new FormData();
    formData.set("attendanceRecordId", correctionTarget.id);
    if (requestedIn) formData.set("requestedCheckIn", requestedIn);
    if (requestedOut) formData.set("requestedCheckOut", requestedOut);
    formData.set("reason", reason);

    const res = await createCorrectionAction(undefined, formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Correction request submitted");
      setCorrectionTarget(null);
    }
  };

  const isSuperAdmin = role === Role.SYSTEM_ADMIN;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance & Time Tracking"
        description="View daily check-in logs, track cumulative work hours, and manage organization or personal attendance."
        badge={isSuperAdmin ? "Organization Live Ledger" : "My Attendance"}
        pageKey="attendance"
      />

      {isSuperAdmin && (
        <div className="space-y-2">
          <AdminAttendanceMonitor />
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        {/* Today's Widget */}
        <div className="md:col-span-1">
          <AttendanceWidget todayRecord={todayRecord} />
        </div>

        {/* Monthly Summary */}
        <div className="md:col-span-2">
          <Card className="h-full flex flex-col justify-between">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Timer className="h-4 w-4 text-primary" />
                Monthly Summary Metrics
              </CardTitle>
              <CardDescription className="text-xs">
                Performance indicators for current billing cycle
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="rounded-lg bg-muted/30 p-3 border">
                  <span className="text-[11px] text-muted-foreground block">Hours Worked</span>
                  <span className="text-xl font-bold text-foreground">
                    {summary.totalWorkedHours} hrs
                  </span>
                </div>
                <div className="rounded-lg bg-muted/30 p-3 border">
                  <span className="text-[11px] text-muted-foreground block">Days Present</span>
                  <span className="text-xl font-bold text-foreground">{summary.totalDays}</span>
                </div>
                <div className="rounded-lg bg-muted/30 p-3 border">
                  <span className="text-[11px] text-muted-foreground block">Late Arrivals</span>
                  <span className={`text-xl font-bold ${summary.lateCount > 0 ? "text-amber-500" : "text-foreground"}`}>
                    {summary.lateCount}
                  </span>
                </div>
                <div className="rounded-lg bg-muted/30 p-3 border">
                  <span className="text-[11px] text-muted-foreground block">Missing Checkouts</span>
                  <span className={`text-xl font-bold ${summary.missingCheckoutCount > 0 ? "text-destructive" : "text-foreground"}`}>
                    {summary.missingCheckoutCount}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Attendance History Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            Attendance History Log
          </CardTitle>
          <CardDescription>Comprehensive record of all recorded shifts and verified corrections</CardDescription>
        </CardHeader>
        <CardContent>
          {records.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center border rounded-lg border-dashed">
              <Clock className="h-10 w-10 text-muted-foreground/40 mb-3" />
              <h3 className="text-sm font-semibold text-foreground">No attendance records found</h3>
              <p className="text-xs text-muted-foreground max-w-sm mt-1">
                Use the Check In button above to log your first work shift for today.
              </p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Check-in</TableHead>
                    <TableHead>Check-out</TableHead>
                    <TableHead>Worked Hours</TableHead>
                    <TableHead>Shift Flags</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead className="text-right">Correction</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((rec) => {
                    const dateStr = new Date(rec.date).toLocaleDateString([], {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    });
                    const hasPendingCorrection = rec.corrections.some(
                      (c) => c.status === CorrectionStatus.PENDING
                    );

                    return (
                      <TableRow key={rec.id}>
                        <TableCell className="font-medium text-xs text-foreground">
                          {dateStr}
                        </TableCell>
                        <TableCell className="text-xs">
                          {rec.checkInAt ? (
                            new Date(rec.checkInAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          {rec.checkOutAt ? (
                            new Date(rec.checkOutAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          ) : rec.missingCheckout ? (
                            <span className="text-destructive font-medium">Missing</span>
                          ) : (
                            <span className="text-muted-foreground italic">Open shift</span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs font-semibold">
                          {(rec.workedMinutes / 60).toFixed(1)} hrs
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 flex-wrap">
                            {rec.isLate && (
                              <Badge variant="outline" className="border-amber-500/30 text-amber-500 bg-amber-500/10 text-[10px]">
                                Late
                              </Badge>
                            )}
                            {rec.isEarlyDeparture && (
                              <Badge variant="outline" className="border-amber-500/30 text-amber-500 bg-amber-500/10 text-[10px]">
                                Early Exit
                              </Badge>
                            )}
                            {rec.missingCheckout && (
                              <Badge variant="destructive" className="text-[10px]">
                                No Checkout
                              </Badge>
                            )}
                            {!rec.isLate && !rec.isEarlyDeparture && !rec.missingCheckout && (
                              <span className="text-[11px] text-muted-foreground">Standard</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={rec.source === AttendanceSource.CORRECTED ? "secondary" : "outline"}
                            className="text-[10px] font-normal"
                          >
                            {rec.source}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {hasPendingCorrection ? (
                            <Badge variant="secondary" className="text-[10px]">
                              Reviewing
                            </Badge>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-xs gap-1"
                              onClick={() => handleOpenCorrection(rec)}
                            >
                              <FileEdit className="h-3 w-3" />
                              Correct
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Request Correction Dialog */}
      <Dialog open={!!correctionTarget} onOpenChange={(open) => !open && setCorrectionTarget(null)}>
        <DialogContent>
          {correctionTarget && (
            <form onSubmit={handleCorrectionSubmit}>
              <DialogHeader>
                <DialogTitle>Request Attendance Correction</DialogTitle>
                <DialogDescription>
                  Submit adjusted timestamp corrections for{" "}
                  <strong>{new Date(correctionTarget.date).toLocaleDateString()}</strong>.
                  The original audit record is preserved upon approval.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="requestedIn">Requested Check-in Time</Label>
                  <Input
                    id="requestedIn"
                    type="datetime-local"
                    value={requestedIn}
                    onChange={(e) => setRequestedIn(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="requestedOut">Requested Check-out Time</Label>
                  <Input
                    id="requestedOut"
                    type="datetime-local"
                    value={requestedOut}
                    onChange={(e) => setRequestedOut(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="corr-reason">Reason for Correction</Label>
                  <Textarea
                    id="corr-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Forgot to punch out due to client emergency meeting..."
                    rows={3}
                    required
                  />
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCorrectionTarget(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Submitting..." : "Submit Correction Request"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
