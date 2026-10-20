"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { AttendanceSource, CorrectionStatus, Role } from "@prisma/client"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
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
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Clock, FileEdit, History, Timer } from "lucide-react"
import { AttendanceWidget } from "@/components/dashboard/attendance-widget"
import { PageHeader } from "@/components/layout/page-header"
import { AdminAttendanceMonitor } from "@/components/dashboard/admin-attendance-monitor"
import type { AdminAttendanceData } from "@/lib/services/dashboard-service"
import { createCorrectionAction } from "./actions"

interface AttendanceRecordItem {
  id: string
  date: Date
  checkInAt: Date | null
  checkOutAt: Date | null
  workedMinutes: number
  breakMinutes: number
  isLate: boolean
  isEarlyDeparture: boolean
  missingCheckout: boolean
  source: AttendanceSource
  corrections: Array<{
    id: string
    status: CorrectionStatus
    reason: string
    resolutionComment: string | null
  }>
}

interface MonthlySummaryData {
  month: number
  year: number
  totalDays: number
  lateCount: number
  earlyDepartureCount: number
  missingCheckoutCount: number
  totalWorkedMinutes: number
  totalWorkedHours: string
}

export function AttendanceClient({
  role,
  todayRecord,
  records,
  summary,
  attendanceOverview = null,
  overviewScope,
  selectedDate,
}: {
  role?: Role
  todayRecord: any
  records: AttendanceRecordItem[]
  summary: MonthlySummaryData
  attendanceOverview?: AdminAttendanceData | null
  overviewScope?: "organization" | "team"
  selectedDate?: string
}) {
  const router = useRouter()
  const [correctionTarget, setCorrectionTarget] =
    useState<AttendanceRecordItem | null>(null)
  const [requestedIn, setRequestedIn] = useState("")
  const [requestedOut, setRequestedOut] = useState("")
  const [reason, setReason] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleOpenCorrection = (rec: AttendanceRecordItem) => {
    setCorrectionTarget(rec)
    setRequestedIn(
      rec.checkInAt ? new Date(rec.checkInAt).toISOString().slice(0, 16) : ""
    )
    setRequestedOut(
      rec.checkOutAt ? new Date(rec.checkOutAt).toISOString().slice(0, 16) : ""
    )
    setReason("")
  }

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!correctionTarget) return

    setIsSubmitting(true)
    const formData = new FormData()
    formData.set("attendanceRecordId", correctionTarget.id)
    if (requestedIn) formData.set("requestedCheckIn", requestedIn)
    if (requestedOut) formData.set("requestedCheckOut", requestedOut)
    formData.set("reason", reason)

    const res = await createCorrectionAction(undefined, formData)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Correction request submitted")
      setCorrectionTarget(null)
    }
  }

  const isSuperAdmin = role === Role.SYSTEM_ADMIN
  const isManager = role === Role.MANAGER
  const canViewTeamAttendance = isSuperAdmin || isManager

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Attendance"
        description={
          isSuperAdmin
            ? "Monitor organization attendance, work hours, and exceptions."
            : isManager
              ? "Monitor your team's attendance, work hours, and exceptions."
              : "Review your attendance history and record corrections."
        }
        pageKey="attendance"
      />

      {canViewTeamAttendance && (
        <AdminAttendanceMonitor
          initialData={attendanceOverview}
          scope={overviewScope ?? (isSuperAdmin ? "organization" : "team")}
          selectedDate={selectedDate}
          onDateChange={(date) => router.push(`/attendance?date=${date}`)}
        />
      )}

      {!isSuperAdmin && (
        <div className="grid gap-6 md:grid-cols-3">
          {/* Today's Widget */}

          <div className="md:col-span-1">
            <AttendanceWidget todayRecord={todayRecord} />
          </div>

          {/* Monthly Summary */}
          <div className="md:col-span-2">
            <Card className="flex h-full flex-col justify-between">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                  <Timer className="size-4 text-primary" />
                  This month
                </CardTitle>
                <CardDescription className="text-xs">
                  Attendance summary for the current month
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
                  <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
                    <span className="block text-xs text-muted-foreground">
                      Hours worked
                    </span>
                    <span className="text-xl font-bold text-foreground">
                      {summary.totalWorkedHours} hrs
                    </span>
                  </div>
                  <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
                    <span className="block text-xs text-muted-foreground">
                      Days present
                    </span>
                    <span className="text-xl font-bold text-foreground">
                      {summary.totalDays}
                    </span>
                  </div>
                  <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
                    <span className="block text-xs text-muted-foreground">
                      Late arrivals
                    </span>
                    <span
                      className={`text-xl font-bold ${summary.lateCount > 0 ? "text-amber-600 dark:text-amber-400" : "text-foreground"}`}
                    >
                      {summary.lateCount}
                    </span>
                  </div>
                  <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
                    <span className="block text-xs text-muted-foreground">
                      Missing checkouts
                    </span>
                    <span
                      className={`text-xl font-bold ${summary.missingCheckoutCount > 0 ? "text-destructive" : "text-foreground"}`}
                    >
                      {summary.missingCheckoutCount}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Attendance History Table */}
      {!isSuperAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <History className="size-4 text-primary" />
              Attendance history
            </CardTitle>
            <CardDescription>
              Daily records and correction status
            </CardDescription>
          </CardHeader>
          <CardContent>
            {records.length === 0 ? (
              <Empty className="border border-dashed">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Clock />
                  </EmptyMedia>
                  <EmptyTitle>No attendance records</EmptyTitle>
                  <EmptyDescription>
                    Check in to start recording your attendance.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Check-in</TableHead>
                      <TableHead>Check-out</TableHead>
                      <TableHead>Hours</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Record type</TableHead>
                      <TableHead className="text-right">Correction</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {records.map((rec) => {
                      const dateStr = new Date(rec.date).toLocaleDateString(
                        [],
                        {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        }
                      )
                      const hasPendingCorrection = rec.corrections.some(
                        (c) => c.status === CorrectionStatus.PENDING
                      )

                      return (
                        <TableRow key={rec.id}>
                          <TableCell className="text-xs font-medium text-foreground">
                            {dateStr}
                          </TableCell>
                          <TableCell className="text-xs">
                            {rec.checkInAt
                              ? new Date(rec.checkInAt).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : "—"}
                          </TableCell>
                          <TableCell className="text-xs">
                            {rec.checkOutAt ? (
                              new Date(rec.checkOutAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            ) : rec.missingCheckout ? (
                              <span className="font-medium text-destructive">
                                Missing
                              </span>
                            ) : (
                              <span className="text-muted-foreground italic">
                                Not checked out
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs font-semibold">
                            {(rec.workedMinutes / 60).toFixed(1)} hrs
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1">
                              {rec.isLate && (
                                <Badge variant="warning">Late arrival</Badge>
                              )}
                              {rec.isEarlyDeparture && (
                                <Badge variant="warning">Early departure</Badge>
                              )}
                              {rec.missingCheckout && (
                                <Badge variant="destructive">
                                  Missing checkout
                                </Badge>
                              )}
                              {!rec.isLate &&
                                !rec.isEarlyDeparture &&
                                !rec.missingCheckout && (
                                  <span className="text-xs text-muted-foreground">
                                    On time
                                  </span>
                                )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                rec.source === AttendanceSource.CORRECTED
                                  ? "secondary"
                                  : "outline"
                              }
                              className="font-normal"
                            >
                              {rec.source === AttendanceSource.CORRECTED
                                ? "Corrected"
                                : "Original"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {hasPendingCorrection ? (
                              <Badge variant="secondary">
                                Correction pending
                              </Badge>
                            ) : (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenCorrection(rec)}
                              >
                                <FileEdit data-icon="inline-start" />
                                Request correction
                              </Button>
                            )}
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
      )}

      {/* Request Correction Dialog */}
      <Dialog
        open={!!correctionTarget}
        onOpenChange={(open) => !open && setCorrectionTarget(null)}
      >
        <DialogContent>
          {correctionTarget && (
            <form onSubmit={handleCorrectionSubmit}>
              <DialogHeader>
                <DialogTitle>Request attendance correction</DialogTitle>
                <DialogDescription>
                  Request a change to your recorded times for{" "}
                  <strong>
                    {new Date(correctionTarget.date).toLocaleDateString()}
                  </strong>
                  . The original record is kept for audit.
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-4 py-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="requestedIn">Requested check-in time</Label>
                  <Input
                    id="requestedIn"
                    type="datetime-local"
                    value={requestedIn}
                    onChange={(e) => setRequestedIn(e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="requestedOut">Requested check-out time</Label>
                  <Input
                    id="requestedOut"
                    type="datetime-local"
                    value={requestedOut}
                    onChange={(e) => setRequestedOut(e.target.value)}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="corr-reason">Reason for correction</Label>
                  <Textarea
                    id="corr-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Forgot to check out after a client meeting..."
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
                  {isSubmitting ? "Submitting..." : "Submit request"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
