"use client"

import { useState, useEffect } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { HalfDay, LeaveRequestStatus, Role } from "@prisma/client"
import { toast } from "sonner"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { DatePicker } from "@/components/ui/date-picker"
import { LeaveStatusBadge } from "@/components/ui/status-badge"
import { StatCard } from "@/components/dashboard/stat-card"
import {
  Empty,
  EmptyContent,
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
import { PageHeader } from "@/components/layout/page-header"
import {
  CalendarDays,
  Plus,
  Clock,
  Calendar,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import {
  createLeaveAction,
  cancelLeaveAction,
  previewLeaveDaysAction,
} from "./actions"

function toDateString(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function parseDateString(value: string): Date {
  const [year, month, day] = value.split("-").map(Number)
  return new Date(year, month - 1, day)
}

interface LeaveBalanceItem {
  id: string
  leaveTypeName: string
  entitledDays: number
  usedDays: number
  remainingDays: number
  halfDaySupported: boolean
}

interface LeaveRequestItem {
  id: string
  startDate: Date
  endDate: Date
  halfDay: HalfDay
  days: any
  reason: string | null
  status: LeaveRequestStatus
  createdAt: Date
  employee?: {
    employeeCode: string
    department: { name: string } | null
    user: { name: string; email: string }
  }
  leaveType: {
    name: string
  }
  reviewedBy: {
    name: string
  } | null
  reviewComment: string | null
}

interface LeaveTypeOption {
  id: string
  name: string
  halfDaySupported: boolean
  requiresNote: boolean
}

interface LeaveFilters {
  status: LeaveRequestStatus | ""
  q: string
}

interface LeavePagination {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export function LeaveClient({
  role,
  hasEmployeeProfile,
  balances,
  requests,
  totalPendingDays,
  leaveTypes,
  filters,
  pagination,
}: {
  role: Role
  hasEmployeeProfile: boolean
  balances: LeaveBalanceItem[]
  requests: LeaveRequestItem[]
  totalPendingDays: number
  leaveTypes: LeaveTypeOption[]
  filters: LeaveFilters
  pagination: LeavePagination
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const isAdmin = role === Role.SYSTEM_ADMIN
  const formatDays = (value: number) =>
    `${value.toFixed(1)} ${value === 1 ? "day" : "days"}`
  const hasActiveFilters = Boolean(filters.status || filters.q)

  const updateQuery = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString())
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === "") {
        next.delete(key)
      } else {
        next.set(key, value)
      }
    }
    const qs = next.toString()
    router.push(qs ? `${pathname}?${qs}` : pathname)
  }

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const q = String(formData.get("q") ?? "").trim()
    updateQuery({ q: q || null, page: null })
  }

  const [applyOpen, setApplyOpen] = useState(false)
  const [selectedType, setSelectedType] = useState<string>(
    leaveTypes[0]?.id || ""
  )
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [halfDay, setHalfDay] = useState<HalfDay>(HalfDay.NONE)
  const [reason, setReason] = useState("")
  const [previewDays, setPreviewDays] = useState<number | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [cancelTarget, setCancelTarget] = useState<LeaveRequestItem | null>(
    null
  )

  const selectedTypeObj = leaveTypes.find((lt) => lt.id === selectedType)

  // Live day preview calculation
  useEffect(() => {
    let active = true
    if (startDate && endDate) {
      previewLeaveDaysAction(startDate, endDate, halfDay).then((res) => {
        if (active) setPreviewDays(res.days)
      })
    }
    return () => {
      active = false
    }
  }, [startDate, endDate, halfDay])

  const activePreviewDays = startDate && endDate ? previewDays : null

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    const formData = new FormData()
    formData.set("leaveTypeId", selectedType)
    formData.set("startDate", startDate)
    formData.set("endDate", endDate)
    formData.set("halfDay", halfDay)
    formData.set("reason", reason)

    const res = await createLeaveAction(undefined, formData)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Leave request submitted")
      setApplyOpen(false)
      setStartDate("")
      setEndDate("")
      setHalfDay(HalfDay.NONE)
      setReason("")
      setPreviewDays(null)
      router.refresh()
    }
  }

  const handleCancel = async () => {
    if (!cancelTarget) return
    setIsSubmitting(true)
    const formData = new FormData()
    formData.set("id", cancelTarget.id)

    const res = await cancelLeaveAction(formData)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Leave request cancelled")
      setCancelTarget(null)
      router.refresh()
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={isAdmin ? "Leave management" : "My leave"}
        description={
          isAdmin
            ? "Review leave requests across the organization."
            : "View leave balances, submit requests, and track approvals."
        }
        pageKey="leave"
      >
        {hasEmployeeProfile && (
          <Button onClick={() => setApplyOpen(true)}>
            <Plus data-icon="inline-start" />
            Request leave
          </Button>
        )}
      </PageHeader>

      {/* Balance Cards */}
      {hasEmployeeProfile && balances.length > 0 && (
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
            title="Pending days"
            value={totalPendingDays.toFixed(1)}
            hint="Days awaiting approval"
            icon={Clock}
            tone="warning"
            coloredValue
          />
        </div>
      )}

      {/* Requests History */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-semibold">
              {isAdmin ? "Organization leave requests" : "My leave requests"}
            </CardTitle>
            <CardDescription>
              {isAdmin
                ? "Requests submitted across the organization."
                : "Requests for the current period."}
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleSearchSubmit}>
              <InputGroup className="w-52">
                <InputGroupAddon>
                  <Search />
                </InputGroupAddon>
                <InputGroupInput
                  key={filters.q}
                  name="q"
                  placeholder={
                    isAdmin ? "Search employee..." : "Search requests..."
                  }
                  defaultValue={filters.q}
                />
              </InputGroup>
            </form>

            <Select
              value={filters.status || "ALL"}
              onValueChange={(value) =>
                updateQuery({
                  status: value === "ALL" ? null : value,
                  page: null,
                })
              }
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All statuses</SelectItem>
                <SelectItem value={LeaveRequestStatus.PENDING}>
                  Pending
                </SelectItem>
                <SelectItem value={LeaveRequestStatus.APPROVED}>
                  Approved
                </SelectItem>
                <SelectItem value={LeaveRequestStatus.REJECTED}>
                  Rejected
                </SelectItem>
                <SelectItem value={LeaveRequestStatus.CANCELLED}>
                  Cancelled
                </SelectItem>
              </SelectContent>
            </Select>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  updateQuery({ q: null, status: null, page: null })
                }
              >
                Clear
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarDays />
                </EmptyMedia>
                <EmptyTitle>
                  {hasActiveFilters
                    ? "No matching leave requests"
                    : "No leave requests yet"}
                </EmptyTitle>
                <EmptyDescription>
                  {hasActiveFilters
                    ? "Try a different search term or status."
                    : isAdmin
                      ? "Employee leave requests will appear here."
                      : "Submit a request for vacation, sick leave, or time off."}
                </EmptyDescription>
              </EmptyHeader>
              {!hasActiveFilters && hasEmployeeProfile && (
                <EmptyContent>
                  <Button size="sm" onClick={() => setApplyOpen(true)}>
                    <Plus data-icon="inline-start" />
                    Request leave
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    {isAdmin && <TableHead>Employee</TableHead>}
                    <TableHead>Type</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Reviewed by</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((req) => {
                    const startStr = new Date(
                      req.startDate
                    ).toLocaleDateString()
                    const endStr = new Date(req.endDate).toLocaleDateString()
                    const canCancel =
                      req.status === LeaveRequestStatus.PENDING ||
                      req.status === LeaveRequestStatus.APPROVED

                    return (
                      <TableRow key={req.id}>
                        {isAdmin && (
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="text-xs font-semibold text-foreground">
                                {req.employee?.user.name ?? "—"}
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                {req.employee?.employeeCode ?? ""}
                                {req.employee?.department
                                  ? ` · ${req.employee.department.name}`
                                  : ""}
                              </span>
                            </div>
                          </TableCell>
                        )}
                        <TableCell className="font-medium text-foreground">
                          {req.leaveType.name}
                          {req.halfDay !== HalfDay.NONE && (
                            <span className="block text-[10px] text-muted-foreground">
                              Half day (
                              {req.halfDay === HalfDay.AM
                                ? "morning"
                                : "afternoon"}
                              )
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          {startStr === endStr
                            ? startStr
                            : `${startStr} – ${endStr}`}
                        </TableCell>
                        <TableCell className="text-xs font-semibold">
                          {Number(req.days).toFixed(1)}
                        </TableCell>
                        <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                          {req.reason || "—"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(req.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <LeaveStatusBadge status={req.status} />
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {req.reviewedBy ? (
                            <div>
                              <span>{req.reviewedBy.name}</span>
                              {req.reviewComment && (
                                <p className="text-[11px] text-muted-foreground italic">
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
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {pagination.total > 0 && (
            <div className="mt-4 flex flex-col items-center justify-between gap-2 sm:flex-row">
              <span className="text-xs text-muted-foreground">
                Showing {(pagination.page - 1) * pagination.pageSize + 1}–
                {Math.min(
                  pagination.page * pagination.pageSize,
                  pagination.total
                )}{" "}
                of {pagination.total}{" "}
                {pagination.total === 1 ? "request" : "requests"}
              </span>
              {pagination.totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pagination.page <= 1}
                    onClick={() =>
                      updateQuery({
                        page: String(Math.max(1, pagination.page - 1)),
                      })
                    }
                  >
                    <ChevronLeft data-icon="inline-start" />
                    Previous
                  </Button>
                  <span className="text-xs font-medium text-muted-foreground">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() =>
                      updateQuery({
                        page: String(
                          Math.min(pagination.totalPages, pagination.page + 1)
                        ),
                      })
                    }
                  >
                    Next
                    <ChevronRight data-icon="inline-end" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Apply Leave Dialog */}
      <Dialog open={applyOpen} onOpenChange={setApplyOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleApply}>
            <DialogHeader>
              <DialogTitle>Request leave</DialogTitle>
              <DialogDescription>
                Choose your dates and leave type. Working days and holidays are
                calculated automatically.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4 py-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="leaveTypeId">Leave type</Label>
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
                  <Label htmlFor="startDate">Start date</Label>
                  <DatePicker
                    id="startDate"
                    value={startDate ? parseDateString(startDate) : null}
                    onChange={(date) => {
                      const value = date ? toDateString(date) : ""
                      setStartDate(value)
                      if (value && (!endDate || endDate < value)) {
                        setEndDate(value)
                      }
                    }}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="endDate">End date</Label>
                  <DatePicker
                    id="endDate"
                    value={endDate ? parseDateString(endDate) : null}
                    onChange={(date) =>
                      setEndDate(date ? toDateString(date) : "")
                    }
                  />
                </div>
              </div>

              {selectedTypeObj?.halfDaySupported && (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="halfDay">Half-day option</Label>
                  <Select
                    value={halfDay}
                    onValueChange={(val) => {
                      const typed = val as HalfDay
                      setHalfDay(typed)
                      if (typed !== HalfDay.NONE && startDate) {
                        setEndDate(startDate) // Force single day
                      }
                    }}
                  >
                    <SelectTrigger id="halfDay" className="w-full">
                      <SelectValue placeholder="Full day" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={HalfDay.NONE}>Full day</SelectItem>
                      <SelectItem value={HalfDay.AM}>Morning (AM)</SelectItem>
                      <SelectItem value={HalfDay.PM}>Afternoon (PM)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Live Preview Box */}
              {activePreviewDays !== null && (
                <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 p-3 text-xs">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Calendar className="size-3.5" />
                    Calculated working days
                  </span>
                  <span className="text-sm font-bold text-foreground">
                    {formatDays(activePreviewDays)}
                  </span>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <Label htmlFor="reason">
                  Reason{" "}
                  {selectedTypeObj?.requiresNote && (
                    <span className="text-destructive">*</span>
                  )}
                </Label>
                <Textarea
                  id="reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Add a note for your manager..."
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
              <Button
                type="submit"
                disabled={isSubmitting || activePreviewDays === 0}
              >
                {isSubmitting ? "Submitting..." : "Submit request"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Cancel Confirmation Dialog */}
      <Dialog
        open={!!cancelTarget}
        onOpenChange={(open) => !open && setCancelTarget(null)}
      >
        <DialogContent>
          {cancelTarget && (
            <div>
              <DialogHeader>
                <DialogTitle>Cancel leave request</DialogTitle>
                <DialogDescription>
                  Cancel this {cancelTarget.leaveType.name} request?
                </DialogDescription>
              </DialogHeader>
              <div className="py-4 text-sm text-muted-foreground">
                If the request was already approved,{" "}
                {formatDays(Number(cancelTarget.days))} will be restored to your
                leave balance.
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setCancelTarget(null)}
                  disabled={isSubmitting}
                >
                  Keep request
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleCancel}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Cancelling..." : "Cancel request"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
