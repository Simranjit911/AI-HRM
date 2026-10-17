"use client";

import { useState, useEffect } from "react";
import { HalfDay, LeaveRequestStatus } from "@prisma/client";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { LeaveStatusBadge } from "@/components/ui/status-badge";
import { StatCard } from "@/components/dashboard/stat-card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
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
import { PageHeader } from "@/components/layout/page-header";
import { CalendarDays, Plus, Clock, Calendar } from "lucide-react";
import {
  createLeaveAction,
  cancelLeaveAction,
  previewLeaveDaysAction,
} from "./actions";

function toDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateString(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

interface LeaveBalanceItem {
  id: string;
  leaveTypeName: string;
  entitledDays: number;
  usedDays: number;
  remainingDays: number;
  halfDaySupported: boolean;
}

interface LeaveRequestItem {
  id: string;
  startDate: Date;
  endDate: Date;
  halfDay: HalfDay;
  days: any;
  reason: string | null;
  status: LeaveRequestStatus;
  createdAt: Date;
  leaveType: {
    name: string;
  };
  reviewedBy: {
    name: string;
  } | null;
  reviewComment: string | null;
}

interface LeaveTypeOption {
  id: string;
  name: string;
  halfDaySupported: boolean;
  requiresNote: boolean;
}

export function LeaveClient({
  balances,
  requests,
  totalPendingDays,
  leaveTypes,
}: {
  balances: LeaveBalanceItem[];
  requests: LeaveRequestItem[];
  totalPendingDays: number;
  leaveTypes: LeaveTypeOption[];
}) {
  const [applyOpen, setApplyOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<string>(leaveTypes[0]?.id || "");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [halfDay, setHalfDay] = useState<HalfDay>(HalfDay.NONE);
  const [reason, setReason] = useState("");
  const [previewDays, setPreviewDays] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<LeaveRequestItem | null>(null);

  const selectedTypeObj = leaveTypes.find((lt) => lt.id === selectedType);

  // Live day preview calculation
  useEffect(() => {
    let active = true;
    if (startDate && endDate) {
      previewLeaveDaysAction(startDate, endDate, halfDay).then((res) => {
        if (active) setPreviewDays(res.days);
      });
    }
    return () => {
      active = false;
    };
  }, [startDate, endDate, halfDay]);

  const activePreviewDays = startDate && endDate ? previewDays : null;

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData();
    formData.set("leaveTypeId", selectedType);
    formData.set("startDate", startDate);
    formData.set("endDate", endDate);
    formData.set("halfDay", halfDay);
    formData.set("reason", reason);

    const res = await createLeaveAction(undefined, formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Leave request submitted");
      setApplyOpen(false);
      setStartDate("");
      setEndDate("");
      setHalfDay(HalfDay.NONE);
      setReason("");
      setPreviewDays(null);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setIsSubmitting(true);
    const formData = new FormData();
    formData.set("id", cancelTarget.id);

    const res = await cancelLeaveAction(formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Leave request cancelled");
      setCancelTarget(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Leave & PTO Management"
        description="Track your leave entitlements, view request statuses, and submit time-off applications."
        badge="Leave & PTO"
        pageKey="leave"
      >
        <Button onClick={() => setApplyOpen(true)}>
          <Plus data-icon="inline-start" />
          Apply for Leave
        </Button>
      </PageHeader>

      {/* Balance Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {balances.map((b) => (
          <StatCard
            key={b.id}
            title={b.leaveTypeName}
            value={b.remainingDays.toFixed(1)}
            hint={`${b.usedDays.toFixed(1)} used of ${b.entitledDays.toFixed(1)}`}
            icon={CalendarDays}
          />
        ))}

        <StatCard
          title="Pending Approvals"
          value={totalPendingDays.toFixed(1)}
          hint="Days currently awaiting review"
          icon={Clock}
          tone="warning"
          coloredValue
        />
      </div>

      {/* Requests History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">My Leave Requests</CardTitle>
          <CardDescription>All applications submitted for the current period</CardDescription>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarDays />
                </EmptyMedia>
                <EmptyTitle>No leave applications yet</EmptyTitle>
                <EmptyDescription>
                  Submit an application to request vacation, sick days, or time off.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button size="sm" onClick={() => setApplyOpen(true)}>
                  <Plus data-icon="inline-start" />
                  Apply for Leave
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Review</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((req) => {
                    const startStr = new Date(req.startDate).toLocaleDateString();
                    const endStr = new Date(req.endDate).toLocaleDateString();
                    const canCancel =
                      req.status === LeaveRequestStatus.PENDING ||
                      req.status === LeaveRequestStatus.APPROVED;

                    return (
                      <TableRow key={req.id}>
                        <TableCell className="font-medium text-foreground">
                          {req.leaveType.name}
                          {req.halfDay !== HalfDay.NONE && (
                            <span className="text-[10px] text-muted-foreground block">
                              Half day ({req.halfDay})
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          {startStr === endStr ? startStr : `${startStr} – ${endStr}`}
                        </TableCell>
                        <TableCell className="font-semibold text-xs">
                          {Number(req.days).toFixed(1)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                          {req.reason || "—"}
                        </TableCell>
                        <TableCell>
                          <LeaveStatusBadge status={req.status} />
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {req.reviewedBy ? (
                            <div>
                              <span>{req.reviewedBy.name}</span>
                              {req.reviewComment && (
                                <p className="text-[11px] italic text-muted-foreground">
                                  &quot;{req.reviewComment}&quot;
                                </p>
                              )}
                            </div>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {canCancel && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => setCancelTarget(req)}
                            >
                              Cancel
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

      {/* Apply Leave Dialog */}
      <Dialog open={applyOpen} onOpenChange={setApplyOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleApply}>
            <DialogHeader>
              <DialogTitle>Apply for Leave</DialogTitle>
              <DialogDescription>
                Submit a leave request. Working days and holidays will be calculated automatically.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4 py-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="leaveTypeId">Leave Type</Label>
                <Select value={selectedType} onValueChange={setSelectedType}>
                  <SelectTrigger id="leaveTypeId" className="w-full">
                    <SelectValue placeholder="Select leave type" />
                  </SelectTrigger>
                  <SelectContent>
                    {leaveTypes.map((lt) => (
                      <SelectItem key={lt.id} value={lt.id}>
                        {lt.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="startDate">Start Date</Label>
                  <DatePicker
                    id="startDate"
                    value={startDate ? parseDateString(startDate) : null}
                    onChange={(date) => {
                      const value = date ? toDateString(date) : "";
                      setStartDate(value);
                      if (value && (!endDate || endDate < value)) {
                        setEndDate(value);
                      }
                    }}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="endDate">End Date</Label>
                  <DatePicker
                    id="endDate"
                    value={endDate ? parseDateString(endDate) : null}
                    onChange={(date) => setEndDate(date ? toDateString(date) : "")}
                  />
                </div>
              </div>

              {selectedTypeObj?.halfDaySupported && (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="halfDay">Half Day Option</Label>
                  <Select
                    value={halfDay}
                    onValueChange={(val) => {
                      const typed = val as HalfDay;
                      setHalfDay(typed);
                      if (typed !== HalfDay.NONE && startDate) {
                        setEndDate(startDate); // Force single day
                      }
                    }}
                  >
                    <SelectTrigger id="halfDay" className="w-full">
                      <SelectValue placeholder="Full Day" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={HalfDay.NONE}>Full Day</SelectItem>
                      <SelectItem value={HalfDay.AM}>Half Day — Morning (AM)</SelectItem>
                      <SelectItem value={HalfDay.PM}>Half Day — Afternoon (PM)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Live Preview Box */}
              {activePreviewDays !== null && (
                <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 p-3 text-xs">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Calendar className="size-3.5" />
                    Calculated Working Days:
                  </span>
                  <span className="text-sm font-bold text-foreground">
                    {activePreviewDays.toFixed(1)} day(s)
                  </span>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <Label htmlFor="reason">
                  Reason / Note {selectedTypeObj?.requiresNote && <span className="text-destructive">*</span>}
                </Label>
                <Textarea
                  id="reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason for time off request..."
                  required={selectedTypeObj?.requiresNote}
                  rows={3}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setApplyOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || activePreviewDays === 0}>
                {isSubmitting ? "Submitting..." : "Submit Application"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Cancel Confirmation Dialog */}
      <Dialog open={!!cancelTarget} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent>
          {cancelTarget && (
            <div>
              <DialogHeader>
                <DialogTitle>Cancel Leave Request</DialogTitle>
                <DialogDescription>
                  Are you sure you want to cancel this {cancelTarget.leaveType.name} request?
                </DialogDescription>
              </DialogHeader>
              <div className="py-4 text-sm text-muted-foreground">
                If this request was already approved, the {Number(cancelTarget.days).toFixed(1)} day(s)
                will be restored to your leave balance automatically.
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setCancelTarget(null)}
                  disabled={isSubmitting}
                >
                  Keep Request
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleCancel}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Cancelling..." : "Cancel Request"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
