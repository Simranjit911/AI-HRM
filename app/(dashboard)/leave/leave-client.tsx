"use client";

import { useState, useEffect } from "react";
import { HalfDay, LeaveRequestStatus } from "@prisma/client";
import { toast } from "sonner";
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
import { PageHeader } from "@/components/layout/page-header";
import {
  CalendarDays,
  Plus,
  Clock,
  Calendar,
} from "lucide-react";
import {
  createLeaveAction,
  cancelLeaveAction,
  previewLeaveDaysAction,
} from "./actions";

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

  const getStatusBadge = (status: LeaveRequestStatus) => {
    switch (status) {
      case LeaveRequestStatus.APPROVED:
        return (
          <Badge variant="outline" className="border-emerald-500/30 text-emerald-600 bg-emerald-500/10">
            Approved
          </Badge>
        );
      case LeaveRequestStatus.PENDING:
        return (
          <Badge variant="secondary" className="gap-1">
            <Clock className="h-3 w-3" />
            Pending
          </Badge>
        );
      case LeaveRequestStatus.REJECTED:
        return <Badge variant="destructive">Rejected</Badge>;
      case LeaveRequestStatus.CANCELLED:
        return <Badge variant="outline" className="text-muted-foreground">Cancelled</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave & PTO Management"
        description="Track your leave entitlements, view request statuses, and submit time-off applications."
        badge="Leave & PTO"
        pageKey="leave"
      >
        <Button onClick={() => setApplyOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          Apply for Leave
        </Button>
      </PageHeader>

      {/* Balance Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {balances.map((b) => (
          <Card key={b.id}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{b.leaveTypeName}</CardTitle>
              <CalendarDays className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{b.remainingDays.toFixed(1)}</div>
              <p className="text-xs text-muted-foreground mt-1">
                Days remaining • {b.usedDays.toFixed(1)} used of {b.entitledDays.toFixed(1)}
              </p>
            </CardContent>
          </Card>
        ))}

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Approvals</CardTitle>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">{totalPendingDays.toFixed(1)}</div>
            <p className="text-xs text-muted-foreground mt-1">Days currently awaiting review</p>
          </CardContent>
        </Card>
      </div>

      {/* Requests History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">My Leave Requests</CardTitle>
          <CardDescription>All applications submitted for the current period</CardDescription>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center border rounded-lg border-dashed">
              <CalendarDays className="h-10 w-10 text-muted-foreground/40 mb-3" />
              <h3 className="text-sm font-semibold text-foreground">No leave applications yet</h3>
              <p className="text-xs text-muted-foreground max-w-sm mt-1 mb-4">
                Submit an application to request vacation, sick days, or time off.
              </p>
              <Button size="sm" onClick={() => setApplyOpen(true)}>
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Apply for Leave
              </Button>
            </div>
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
                        <TableCell>{getStatusBadge(req.status)}</TableCell>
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
                              className="text-destructive hover:bg-destructive/10 text-xs h-7"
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

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="leaveTypeId">Leave Type</Label>
                <select
                  id="leaveTypeId"
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                  required
                >
                  {leaveTypes.map((lt) => (
                    <option key={lt.id} value={lt.id}>
                      {lt.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="startDate">Start Date</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (!endDate || endDate < e.target.value) {
                        setEndDate(e.target.value);
                      }
                    }}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endDate">End Date</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              {selectedTypeObj?.halfDaySupported && (
                <div className="space-y-2">
                  <Label htmlFor="halfDay">Half Day Option</Label>
                  <select
                    id="halfDay"
                    value={halfDay}
                    onChange={(e) => {
                      const val = e.target.value as HalfDay;
                      setHalfDay(val);
                      if (val !== HalfDay.NONE && startDate) {
                        setEndDate(startDate); // Force single day
                      }
                    }}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value={HalfDay.NONE}>Full Day</option>
                    <option value={HalfDay.AM}>Half Day — Morning (AM)</option>
                    <option value={HalfDay.PM}>Half Day — Afternoon (PM)</option>
                  </select>
                </div>
              )}

              {/* Live Preview Box */}
              {activePreviewDays !== null && (
                <div className="rounded-lg bg-muted/50 p-3 text-xs flex items-center justify-between border">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    Calculated Working Days:
                  </span>
                  <span className="font-bold text-foreground text-sm">
                    {activePreviewDays.toFixed(1)} day(s)
                  </span>
                </div>
              )}

              <div className="space-y-2">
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
