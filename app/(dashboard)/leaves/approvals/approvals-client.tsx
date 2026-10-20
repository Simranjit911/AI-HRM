"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { LeaveRequestStatus } from "@prisma/client"
import { toast } from "sonner"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { CheckCircle2, XCircle, Clock, CheckCheck } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { decideLeaveAction, decideManyLeaveAction } from "../actions"

interface PendingRequestItem {
  id: string
  startDate: Date
  endDate: Date
  days: any
  reason: string | null
  createdAt: Date
  employee: {
    user: {
      name: string
      email: string
    }
    department: {
      name: string
    } | null
  }
  leaveType: {
    name: string
  }
}

export function ApprovalsClient({
  requests,
}: {
  requests: PendingRequestItem[]
}) {
  const router = useRouter()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [decidedIds, setDecidedIds] = useState<Set<string>>(new Set())
  const [decisionModal, setDecisionModal] = useState<{
    request: PendingRequestItem
    decision: "APPROVED" | "REJECTED"
  } | null>(null)
  const [comment, setComment] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const visibleRequests = requests.filter((r) => !decidedIds.has(r.id))

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAll = () => {
    if (selectedIds.size === visibleRequests.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(visibleRequests.map((r) => r.id)))
    }
  }

  const handleDecisionSubmit = async () => {
    if (!decisionModal) return
    setIsSubmitting(true)
    const decidedId = decisionModal.request.id
    const formData = new FormData()
    formData.set("id", decidedId)
    formData.set("decision", decisionModal.decision)
    formData.set("comment", comment)

    const res = await decideLeaveAction(undefined, formData)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Request updated")
      // Optimistically remove the decided row and clear its selection state
      setDecidedIds((prev) => new Set(prev).add(decidedId))
      setSelectedIds((prev) => {
        const next = new Set(prev)
        next.delete(decidedId)
        return next
      })
      setDecisionModal(null)
      setComment("")
      router.refresh()
    }
  }

  const handleBulkDecision = async (decision: "APPROVED" | "REJECTED") => {
    if (selectedIds.size === 0) return
    setIsSubmitting(true)
    const decided = Array.from(selectedIds)
    const res = await decideManyLeaveAction(decided, decision)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message)
      // Optimistically remove all decided rows and reset selection
      setDecidedIds((prev) => {
        const next = new Set(prev)
        for (const id of decided) next.add(id)
        return next
      })
      setSelectedIds(new Set())
      router.refresh()
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Approval queue"
        description="Review pending leave requests and record approvals or rejections."
        pageKey="approvals"
      >
        {selectedIds.size > 0 && (
          <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/20 p-1.5">
            <span className="px-2 text-xs font-semibold">
              {selectedIds.size} selected
            </span>
            <Button
              size="sm"
              variant="success"
              disabled={isSubmitting}
              onClick={() => handleBulkDecision(LeaveRequestStatus.APPROVED)}
            >
              <CheckCircle2 data-icon="inline-start" />
              Approve selected
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={isSubmitting}
              onClick={() => handleBulkDecision(LeaveRequestStatus.REJECTED)}
            >
              <XCircle data-icon="inline-start" />
              Reject selected
            </Button>
          </div>
        )}
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Clock className="size-4 text-amber-500" />
            Pending requests ({visibleRequests.length})
          </CardTitle>
          <CardDescription>Requests awaiting your review.</CardDescription>
        </CardHeader>
        <CardContent>
          {visibleRequests.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia
                  variant="icon"
                  className="text-emerald-600 dark:text-emerald-400"
                >
                  <CheckCheck />
                </EmptyMedia>
                <EmptyTitle>No pending requests</EmptyTitle>
                <EmptyDescription>
                  New leave requests will appear here when they need your
                  review.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <Checkbox
                        checked={
                          selectedIds.size === visibleRequests.length &&
                          visibleRequests.length > 0
                            ? true
                            : selectedIds.size > 0
                              ? "indeterminate"
                              : false
                        }
                        onCheckedChange={toggleAll}
                        aria-label="Select all requests"
                      />
                    </TableHead>
                    <TableHead>Employee</TableHead>
                    <TableHead>Leave type</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleRequests.map((req) => {
                    const startStr = new Date(
                      req.startDate
                    ).toLocaleDateString()
                    const endStr = new Date(req.endDate).toLocaleDateString()
                    const isSelected = selectedIds.has(req.id)

                    return (
                      <TableRow
                        key={req.id}
                        className={isSelected ? "bg-muted/40" : ""}
                      >
                        <TableCell>
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleSelect(req.id)}
                            aria-label={`Select request for ${req.employee.user.name}`}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium text-foreground">
                              {req.employee.user.name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {req.employee.department?.name ||
                                req.employee.user.email}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs font-medium">
                          {req.leaveType.name}
                        </TableCell>
                        <TableCell className="text-xs">
                          {startStr === endStr
                            ? startStr
                            : `${startStr} – ${endStr}`}
                        </TableCell>
                        <TableCell className="text-xs font-bold">
                          {Number(req.days).toFixed(1)}
                        </TableCell>
                        <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                          {req.reason || "—"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(req.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="success"
                              onClick={() =>
                                setDecisionModal({
                                  request: req,
                                  decision: LeaveRequestStatus.APPROVED,
                                })
                              }
                            >
                              <CheckCircle2 data-icon="inline-start" />
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-destructive hover:text-destructive"
                              onClick={() =>
                                setDecisionModal({
                                  request: req,
                                  decision: LeaveRequestStatus.REJECTED,
                                })
                              }
                            >
                              <XCircle data-icon="inline-start" />
                              Reject
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Decision Review Dialog */}
      <Dialog
        open={!!decisionModal}
        onOpenChange={(open) => !open && setDecisionModal(null)}
      >
        <DialogContent>
          {decisionModal && (
            <div>
              <DialogHeader>
                <DialogTitle>
                  {decisionModal.decision === LeaveRequestStatus.APPROVED
                    ? "Approve"
                    : "Reject"}{" "}
                  leave request
                </DialogTitle>
                <DialogDescription>
                  Reviewing {Number(decisionModal.request.days).toFixed(1)}{" "}
                  {Number(decisionModal.request.days) === 1 ? "day" : "days"} of{" "}
                  {decisionModal.request.leaveType.name} for{" "}
                  <strong>{decisionModal.request.employee.user.name}</strong>.
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-4 py-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="review-comment">
                    Reviewer comment (optional)
                  </Label>
                  <Textarea
                    id="review-comment"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Add a note for the employee..."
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
                  variant={
                    decisionModal.decision === LeaveRequestStatus.APPROVED
                      ? "success"
                      : "destructive"
                  }
                  onClick={handleDecisionSubmit}
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? "Processing..."
                    : decisionModal.decision === LeaveRequestStatus.APPROVED
                      ? "Approve request"
                      : "Reject request"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
