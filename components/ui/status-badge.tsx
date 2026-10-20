import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export type StatusTone =
  "success" | "warning" | "info" | "destructive" | "neutral"

const VARIANT_BY_TONE = {
  success: "success",
  warning: "warning",
  info: "info",
  destructive: "destructive",
  neutral: "secondary",
} as const

export function StatusBadge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: StatusTone
  className?: string
  children: React.ReactNode
}) {
  return (
    <Badge
      variant={VARIANT_BY_TONE[tone]}
      className={cn("font-medium", className)}
    >
      {children}
    </Badge>
  )
}

export const LEAVE_STATUS_META: Record<
  string,
  { label: string; tone: StatusTone }
> = {
  PENDING: { label: "Pending", tone: "warning" },
  APPROVED: { label: "Approved", tone: "success" },
  REJECTED: { label: "Rejected", tone: "destructive" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
}

export function LeaveStatusBadge({ status }: { status: string }) {
  const meta = LEAVE_STATUS_META[status] ?? {
    label: status,
    tone: "neutral" as StatusTone,
  }
  return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
}

export const ATTENDANCE_STATUS_META: Record<
  string,
  { label: string; tone: StatusTone }
> = {
  PRESENT: { label: "On time", tone: "success" },
  LATE: { label: "Late arrival", tone: "warning" },
  CHECKED_OUT: { label: "Checked out", tone: "info" },
  MISSING_CHECKOUT: { label: "Missing checkout", tone: "destructive" },
  ON_LEAVE: { label: "On leave", tone: "info" },
  NOT_CHECKED_IN: { label: "Not checked in", tone: "neutral" },
}

export function AttendanceStatusBadge({ status }: { status: string }) {
  const meta = ATTENDANCE_STATUS_META[status] ?? {
    label: status,
    tone: "neutral" as StatusTone,
  }
  return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
}

export const EMPLOYMENT_STATUS_META: Record<
  string,
  { label: string; tone: StatusTone }
> = {
  ACTIVE: { label: "Active", tone: "success" },
  INACTIVE: { label: "Inactive", tone: "neutral" },
  TERMINATED: { label: "Terminated", tone: "destructive" },
}

export function EmploymentStatusBadge({ status }: { status: string }) {
  const meta = EMPLOYMENT_STATUS_META[status] ?? {
    label: status,
    tone: "neutral" as StatusTone,
  }
  return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
}
