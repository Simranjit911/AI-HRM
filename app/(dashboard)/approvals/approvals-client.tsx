"use client";

import { useState } from "react";
import { LeaveRequestStatus } from "@prisma/client";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  CheckCheck,
  AlertCircle,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { decideLeaveAction, decideManyLeaveAction } from "@/app/(dashboard)/leave/actions";

interface PendingRequestItem {
  id: string;
  startDate: Date;
  endDate: Date;
  days: any;
  reason: string | null;
  createdAt: Date;
  employee: {
    user: {
      name: string;
      email: string;
    };
    department: {
      name: string;
    } | null;
  };
  leaveType: {
    name: string;
  };
}

export function ApprovalsClient({ requests }: { requests: PendingRequestItem[] }) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [decisionModal, setDecisionModal] = useState<{
    request: PendingRequestItem;
    decision: "APPROVED" | "REJECTED";
  } | null>(null);
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === requests.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(requests.map((r) => r.id)));
    }
  };

  const handleDecisionSubmit = async () => {
    if (!decisionModal) return;
    setIsSubmitting(true);
    const formData = new FormData();
    formData.set("id", decisionModal.request.id);
    formData.set("decision", decisionModal.decision);
    formData.set("comment", comment);

    const res = await decideLeaveAction(undefined, formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Request updated");
      setDecisionModal(null);
      setComment("");
    }
  };

  const handleBulkDecision = async (decision: "APPROVED" | "REJECTED") => {
    if (selectedIds.size === 0) return;
    setIsSubmitting(true);
    const res = await decideManyLeaveAction(Array.from(selectedIds), decision);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message);
      setSelectedIds(new Set());
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approval Queue"
        description="Review and resolve pending team leave applications with atomic balance enforcement."
        pageKey="approvals"
      >
        {selectedIds.size > 0 && (
          <div className="flex items-center gap-2 bg-muted/60 p-1.5 rounded-lg border">
            <span className="text-xs font-semibold px-2">
              {selectedIds.size} selected
            </span>
            <Button
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white h-7 gap-1 text-xs"
              disabled={isSubmitting}
              onClick={() => handleBulkDecision(LeaveRequestStatus.APPROVED)}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approve All
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className="h-7 gap-1 text-xs"
              disabled={isSubmitting}
              onClick={() => handleBulkDecision(LeaveRequestStatus.REJECTED)}
            >
              <XCircle className="h-3.5 w-3.5" />
              Reject All
            </Button>
          </div>
        )}
      </PageHeader>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-500" />
              Pending Leave Applications ({requests.length})
            </CardTitle>
            <Badge variant="outline" className="text-xs font-normal">
              Awaiting Action
            </Badge>
          </div>
          <CardDescription>
            Applications requiring managerial or administrative review
          </CardDescription>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center border rounded-lg border-dashed">
              <CheckCheck className="h-10 w-10 text-emerald-500 mb-3" />
              <h3 className="text-sm font-semibold text-foreground">All caught up!</h3>
              <p className="text-xs text-muted-foreground max-w-sm mt-1">
                There are no pending leave requests awaiting your review at this time.
              </p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <input
                        type="checkbox"
                        checked={selectedIds.size === requests.length && requests.length > 0}
                        onChange={toggleAll}
                        className="rounded border-input text-primary"
                      />
                    </TableHead>
                    <TableHead>Employee</TableHead>
                    <TableHead>Leave Type</TableHead>
                    <TableHead>Requested Period</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Applied Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((req) => {
                    const startStr = new Date(req.startDate).toLocaleDateString();
                    const endStr = new Date(req.endDate).toLocaleDateString();
                    const isSelected = selectedIds.has(req.id);

                    return (
                      <TableRow key={req.id} className={isSelected ? "bg-muted/40" : ""}>
                        <TableCell>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelect(req.id)}
                            className="rounded border-input text-primary"
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium text-foreground">{req.employee.user.name}</span>
                            <span className="text-xs text-muted-foreground">
                              {req.employee.department?.name || req.employee.user.email}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="font-medium text-xs">
                          {req.leaveType.name}
                        </TableCell>
                        <TableCell className="text-xs">
                          {startStr === endStr ? startStr : `${startStr} – ${endStr}`}
                        </TableCell>
                        <TableCell className="font-bold text-xs">
                          {Number(req.days).toFixed(1)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                          {req.reason || "—"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(req.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              className="bg-emerald-600 hover:bg-emerald-700 text-white h-7 text-xs px-2.5 gap-1"
                              onClick={() =>
                                setDecisionModal({
                                  request: req,
                                  decision: LeaveRequestStatus.APPROVED,
                                })
                              }
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-destructive border-destructive/30 hover:bg-destructive/10 h-7 text-xs px-2.5 gap-1"
                              onClick={() =>
                                setDecisionModal({
                                  request: req,
                                  decision: LeaveRequestStatus.REJECTED,
                                })
                              }
                            >
                              <XCircle className="h-3 w-3" />
                              Reject
                            </Button>
                          </div>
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

      {/* Decision Review Dialog */}
      <Dialog open={!!decisionModal} onOpenChange={(open) => !open && setDecisionModal(null)}>
        <DialogContent>
          {decisionModal && (
            <div>
              <DialogHeader>
                <DialogTitle>
                  {decisionModal.decision === LeaveRequestStatus.APPROVED ? "Approve" : "Reject"}{" "}
                  Leave Request
                </DialogTitle>
                <DialogDescription>
                  Reviewing {Number(decisionModal.request.days).toFixed(1)} day(s) of{" "}
                  {decisionModal.request.leaveType.name} for{" "}
                  <strong>{decisionModal.request.employee.user.name}</strong>.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="review-comment">Reviewer Comment (Optional)</Label>
                  <Textarea
                    id="review-comment"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Provide feedback or justification..."
                    rows={3}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setDecisionModal(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  className={
                    decisionModal.decision === LeaveRequestStatus.APPROVED
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                      : "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  }
                  onClick={handleDecisionSubmit}
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? "Processing..."
                    : `Confirm ${decisionModal.decision === LeaveRequestStatus.APPROVED ? "Approval" : "Rejection"}`}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
