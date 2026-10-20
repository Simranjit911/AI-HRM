import "server-only"
import {
  Role,
  EmploymentStatus,
  LeaveRequestStatus,
  AttendanceSource,
  Prisma,
} from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { env } from "@/lib/env"
import { getOrgDateTime } from "@/lib/services/attendance-service"

export type AdminAttendanceStatus =
  | "PRESENT"
  | "LATE"
  | "CHECKED_OUT"
  | "MISSING_CHECKOUT"
  | "ON_LEAVE"
  | "NOT_CHECKED_IN"

export interface AdminAttendanceRecord {
  id: string
  employeeId: string
  userId: string
  name: string
  email: string
  employeeCode: string
  department: string
  designation: string
  checkInAt: string | null
  checkOutAt: string | null
  workedMinutes: number
  workedHours: string
  isLate: boolean
  isEarlyDeparture: boolean
  missingCheckout: boolean
  leaveType: string | null
  status: AdminAttendanceStatus
}

export interface AdminAttendanceStats {
  totalEmployees: number
  presentTotal: number
  onTimeCount: number
  lateCount: number
  checkedOutCount: number
  onLeaveCount: number
  notCheckedInCount: number
  attendanceRate: number
  onTimeRate: number
}

export interface AdminAttendanceChartItem {
  name: string
  count: number
  percentage: number
  color: string
}

export interface AdminAttendanceData {
  date: string
  records: AdminAttendanceRecord[]
  stats: AdminAttendanceStats
  chartData: AdminAttendanceChartItem[]
}

/**
 * Builds a role-scoped attendance overview for a given day
 * (defaults to today in the organization timezone).
 * The `employeeScope` filter is applied to employees, attendance records,
 * and approved leaves so callers cannot widen their own visibility.
 * When an approved correction exists, the CORRECTED record wins over ORIGINAL.
 */
async function buildAttendanceOverview(
  actor: { id: string; role: Role },
  targetDateOnly: Date | undefined,
  employeeScope: Prisma.EmployeeWhereInput
): Promise<AdminAttendanceData> {
  const dateOnly = targetDateOnly ?? getOrgDateTime().dateOnly

  const [activeEmployees, dayRecords, dayLeaves] = await Promise.all([
    prisma.employee.findMany({
      where: { status: EmploymentStatus.ACTIVE, ...employeeScope },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
        department: {
          select: { id: true, name: true },
        },
      },
      orderBy: {
        user: { name: "asc" },
      },
    }),
    prisma.attendanceRecord.findMany({
      where: {
        date: dateOnly,
        employee: employeeScope,
      },
      include: {
        events: {
          orderBy: { occurredAt: "asc" },
        },
      },
    }),
    prisma.leaveRequest.findMany({
      where: {
        status: LeaveRequestStatus.APPROVED,
        startDate: { lte: dateOnly },
        endDate: { gte: dateOnly },
        employee: employeeScope,
      },
      select: {
        employeeId: true,
        leaveType: { select: { name: true } },
      },
    }),
  ])

  const recordsByEmpId = new Map<string, (typeof dayRecords)[number]>()
  for (const record of dayRecords) {
    const existing = recordsByEmpId.get(record.employeeId)
    if (
      !existing ||
      (record.source === AttendanceSource.CORRECTED &&
        (existing.source !== AttendanceSource.CORRECTED ||
          record.createdAt > existing.createdAt))
    ) {
      recordsByEmpId.set(record.employeeId, record)
    }
  }
  const leavesByEmpId = new Map(
    dayLeaves.map((l) => [l.employeeId, l.leaveType.name])
  )

  let onTimeCount = 0
  let lateCount = 0
  let onLeaveCount = 0
  let notCheckedInCount = 0
  let checkedOutCount = 0

  const formattedRecords: AdminAttendanceRecord[] = activeEmployees.map(
    (emp) => {
      const record = recordsByEmpId.get(emp.id)
      const leaveTypeName = leavesByEmpId.get(emp.id)

      let status: AdminAttendanceStatus = "NOT_CHECKED_IN"

      if (record && record.checkInAt) {
        if (record.checkOutAt) {
          status = "CHECKED_OUT"
          checkedOutCount++
        } else if (record.missingCheckout) {
          status = "MISSING_CHECKOUT"
        } else if (record.isLate) {
          status = "LATE"
          lateCount++
        } else {
          status = "PRESENT"
          onTimeCount++
        }
      } else if (leaveTypeName) {
        status = "ON_LEAVE"
        onLeaveCount++
      } else {
        status = "NOT_CHECKED_IN"
        notCheckedInCount++
      }

      return {
        id: record?.id ?? `missing-${emp.id}`,
        employeeId: emp.id,
        userId: emp.userId,
        name: emp.user.name,
        email: emp.user.email,
        employeeCode: emp.employeeCode,
        department: emp.department?.name ?? "General",
        designation: emp.designation ?? "Employee",
        checkInAt: record?.checkInAt ? record.checkInAt.toISOString() : null,
        checkOutAt: record?.checkOutAt ? record.checkOutAt.toISOString() : null,
        workedMinutes: record?.workedMinutes ?? 0,
        workedHours: ((record?.workedMinutes ?? 0) / 60).toFixed(1),
        isLate: record?.isLate ?? false,
        isEarlyDeparture: record?.isEarlyDeparture ?? false,
        missingCheckout: record?.missingCheckout ?? false,
        leaveType: leaveTypeName ?? null,
        status,
      }
    }
  )

  const totalActive = activeEmployees.length
  const presentTotal = onTimeCount + lateCount + checkedOutCount
  const attendanceRate =
    totalActive > 0 ? Math.round((presentTotal / totalActive) * 100) : 0
  const onTimeRate =
    presentTotal > 0 ? Math.round((onTimeCount / presentTotal) * 100) : 0

  const stats: AdminAttendanceStats = {
    totalEmployees: totalActive,
    presentTotal,
    onTimeCount,
    lateCount,
    checkedOutCount,
    onLeaveCount,
    notCheckedInCount,
    attendanceRate,
    onTimeRate,
  }

  const chartData: AdminAttendanceChartItem[] = [
    {
      name: "On time",
      count: onTimeCount,
      percentage:
        totalActive > 0 ? Math.round((onTimeCount / totalActive) * 100) : 0,
      color: "chart-2",
    },
    {
      name: "Late arrival",
      count: lateCount,
      percentage:
        totalActive > 0 ? Math.round((lateCount / totalActive) * 100) : 0,
      color: "chart-4",
    },
    {
      name: "Checked out",
      count: checkedOutCount,
      percentage:
        totalActive > 0 ? Math.round((checkedOutCount / totalActive) * 100) : 0,
      color: "chart-3",
    },
    {
      name: "On approved leave",
      count: onLeaveCount,
      percentage:
        totalActive > 0 ? Math.round((onLeaveCount / totalActive) * 100) : 0,
      color: "chart-1",
    },
    {
      name: "Not checked in",
      count: notCheckedInCount,
      percentage:
        totalActive > 0
          ? Math.round((notCheckedInCount / totalActive) * 100)
          : 0,
      color: "muted",
    },
  ]

  return {
    date: dateOnly.toISOString(),
    records: formattedRecords,
    stats,
    chartData,
  }
}

/**
 * Organization-wide attendance overview. Restricted to SYSTEM_ADMIN.
 */
export async function getAdminAttendanceOverview(
  actor: { id: string; role: Role },
  targetDateOnly?: Date
): Promise<AdminAttendanceData> {
  if (actor.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Forbidden: Super Administrator access required")
  }

  return buildAttendanceOverview(actor, targetDateOnly, {})
}

/**
 * Team attendance overview. Restricted to MANAGER and limited to direct
 * reports (employees whose manager is the actor).
 */
export async function getManagerAttendanceOverview(
  actor: { id: string; role: Role },
  targetDateOnly?: Date
): Promise<AdminAttendanceData> {
  if (actor.role !== Role.MANAGER) {
    throw new Error("Forbidden: Manager access required")
  }

  return buildAttendanceOverview(actor, targetDateOnly, {
    manager: { userId: actor.id },
  })
}

export interface DailyAttendanceChartPoint {
  date: string
  formattedDate: string
  shortDate: string
  onTime: number
  late: number
  totalPresent: number
}

export interface LeaveTrendChartPoint {
  date: string
  label: string
  approved: number
  pending: number
  rejected: number
  total: number
}

export interface PendingApprovalItem {
  id: string
  employeeName: string
  employeeEmail: string
  employeeCode: string
  departmentName: string
  leaveTypeName: string
  startDate: string
  endDate: string
  days: number
  status: string
  reason: string | null
  createdAt: string
}

export interface RecentAuditActivityItem {
  id: string
  action: string
  resourceType: string
  actorName: string | null
  createdAt: string
}

export interface UpcomingHolidayItem {
  id: string
  name: string
  date: string
  formattedDate: string
  dayOfWeek: string
  isRecurring: boolean
}

export interface LeaveTypePendingCount {
  name: string
  count: number
}

export interface AdminHRAnalyticsData {
  timeContext: {
    formattedDate: string
    timeZone: string
    lastUpdated: string
  }
  kpis: {
    totalEmployees: {
      current: number
      active: number
      previousMonthActive: number
      monthDelta: number
      growthPercent: number | null
    }
    attendanceToday: {
      presentCount: number
      totalActive: number
      attendanceRate: number
      onTimeCount: number
      lateCount: number
      formattedDate: string
    }
    pendingApprovals: {
      count: number
      byType: LeaveTypePendingCount[]
    }
  }
  attendance7Days: DailyAttendanceChartPoint[]
  leaveTrends30Days: LeaveTrendChartPoint[]
  pendingApprovals: PendingApprovalItem[]
  upcomingHolidays: UpcomingHolidayItem[]
}

/**
 * Builds comprehensive HR analytics and metrics for the Administrator dashboard:
 * - 3 Primary KPIs: Total Employees, Attendance Today, Pending Leave Approvals
 * - 7-day attendance trend (on-time vs late arrival)
 * - 30-day leave request trends (approved, pending, rejected)
 * - Pending approvals queue
 * - Upcoming organization holidays
 */
export async function getAdminHRAnalytics(actor: {
  id: string
  role: Role
}): Promise<AdminHRAnalyticsData> {
  if (actor.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Forbidden: Super Administrator access required")
  }

  const timeZone = env.ORG_TIMEZONE || "UTC"
  const orgTime = getOrgDateTime(new Date(), timeZone)
  const todayDateOnly = orgTime.dateOnly

  // Start of current month in UTC
  const startOfCurrentMonth = new Date(
    Date.UTC(orgTime.year, orgTime.month - 1, 1)
  )
  const thirtyDaysAgo = new Date(todayDateOnly)
  thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 30)

  // 7-day window: 6 days ago up to and including today
  const days7: Date[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(todayDateOnly)
    d.setUTCDate(d.getUTCDate() - i)
    days7.push(d)
  }
  const startDate7 = days7[0]

  const [
    totalEmployeesCount,
    activeEmployeesCount,
    prevMonthActiveCount,
    todayAttendanceRecords,
    pendingLeavesCount,
    pendingByTypeGroups,
    attendanceRecords7Days,
    leaveRequests30Days,
    pendingApprovalRequests,
    upcomingHolidaysRecords,
  ] = await Promise.all([
    prisma.employee.count(),
    prisma.employee.count({ where: { status: EmploymentStatus.ACTIVE } }),
    prisma.employee.count({
      where: {
        status: EmploymentStatus.ACTIVE,
        createdAt: { lt: startOfCurrentMonth },
      },
    }),
    prisma.attendanceRecord.findMany({
      where: {
        date: todayDateOnly,
        source: AttendanceSource.ORIGINAL,
      },
      select: {
        checkInAt: true,
        isLate: true,
      },
    }),
    prisma.leaveRequest.count({
      where: { status: LeaveRequestStatus.PENDING },
    }),
    prisma.leaveRequest.groupBy({
      by: ["leaveTypeId"],
      where: { status: LeaveRequestStatus.PENDING },
      _count: { _all: true },
    }),
    prisma.attendanceRecord.findMany({
      where: {
        date: { gte: startDate7, lte: todayDateOnly },
        source: AttendanceSource.ORIGINAL,
      },
      select: {
        date: true,
        checkInAt: true,
        isLate: true,
      },
    }),
    prisma.leaveRequest.findMany({
      where: {
        createdAt: { gte: thirtyDaysAgo },
      },
      select: {
        createdAt: true,
        status: true,
      },
    }),
    prisma.leaveRequest.findMany({
      where: { status: LeaveRequestStatus.PENDING },
      include: {
        employee: {
          include: {
            user: { select: { name: true, email: true } },
            department: { select: { name: true } },
          },
        },
        leaveType: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.holiday.findMany({
      where: { date: { gte: todayDateOnly } },
      orderBy: { date: "asc" },
      take: 5,
    }),
  ])

  // Resolve leave type names for pending breakdown
  const pendingTypeIds = pendingByTypeGroups.map((g) => g.leaveTypeId)
  const leaveTypes = await prisma.leaveType.findMany({
    where: { id: { in: pendingTypeIds } },
    select: { id: true, name: true },
  })
  const typeMap = new Map(leaveTypes.map((t) => [t.id, t.name]))
  const byType: LeaveTypePendingCount[] = pendingByTypeGroups.map((g) => ({
    name: typeMap.get(g.leaveTypeId) || "Other",
    count: g._count._all,
  }))

  // KPI 1: Total Employees
  const monthDelta = activeEmployeesCount - prevMonthActiveCount
  const growthPercent =
    prevMonthActiveCount > 0
      ? Math.round((monthDelta / prevMonthActiveCount) * 1000) / 10
      : null

  // KPI 2: Attendance Today
  const presentCount = todayAttendanceRecords.filter(
    (r) => r.checkInAt !== null
  ).length
  const onTimeCount = todayAttendanceRecords.filter(
    (r) => r.checkInAt !== null && !r.isLate
  ).length
  const lateCount = todayAttendanceRecords.filter(
    (r) => r.checkInAt !== null && r.isLate
  ).length
  const attendanceRate =
    activeEmployeesCount > 0
      ? Math.round((presentCount / activeEmployeesCount) * 100)
      : 0

  // 7-day attendance chart formatting
  const dayNameFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  })
  const shortDateFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  })

  const attendance7Days: DailyAttendanceChartPoint[] = days7.map((day) => {
    const key = day.toISOString().split("T")[0]
    const matching = attendanceRecords7Days.filter(
      (r) => r.date.toISOString().split("T")[0] === key
    )
    const dayOnTime = matching.filter(
      (r) => r.checkInAt !== null && !r.isLate
    ).length
    const dayLate = matching.filter(
      (r) => r.checkInAt !== null && r.isLate
    ).length
    return {
      date: key,
      formattedDate: dayNameFormatter.format(day),
      shortDate: shortDateFormatter.format(day),
      onTime: dayOnTime,
      late: dayLate,
      totalPresent: dayOnTime + dayLate,
    }
  })

  // 30-day leave trends: create 6 consecutive 5-day intervals
  const leaveTrends30Days: LeaveTrendChartPoint[] = []
  for (let i = 5; i >= 0; i--) {
    const bucketEnd = new Date(todayDateOnly)
    bucketEnd.setUTCDate(bucketEnd.getUTCDate() - i * 5)
    const bucketStart = new Date(bucketEnd)
    bucketStart.setUTCDate(bucketStart.getUTCDate() - 4)

    const startLabel = shortDateFormatter.format(bucketStart)
    const endLabel = shortDateFormatter.format(bucketEnd)
    const label = `${startLabel} – ${endLabel}`

    const inBucket = leaveRequests30Days.filter((lr) => {
      const created = new Date(lr.createdAt)
      return (
        created >= bucketStart &&
        created <= new Date(bucketEnd.getTime() + 86399999)
      )
    })

    const approved = inBucket.filter(
      (lr) => lr.status === LeaveRequestStatus.APPROVED
    ).length
    const pending = inBucket.filter(
      (lr) => lr.status === LeaveRequestStatus.PENDING
    ).length
    const rejected = inBucket.filter(
      (lr) =>
        lr.status === LeaveRequestStatus.REJECTED ||
        lr.status === LeaveRequestStatus.CANCELLED
    ).length

    leaveTrends30Days.push({
      date: bucketStart.toISOString().split("T")[0],
      label,
      approved,
      pending,
      rejected,
      total: inBucket.length,
    })
  }

  // Pending Approvals table items
  const pendingApprovals: PendingApprovalItem[] = pendingApprovalRequests.map(
    (req) => ({
      id: req.id,
      employeeName: req.employee.user.name,
      employeeEmail: req.employee.user.email,
      employeeCode: req.employee.employeeCode,
      departmentName: req.employee.department?.name ?? "General",
      leaveTypeName: req.leaveType.name,
      startDate: req.startDate.toISOString().split("T")[0],
      endDate: req.endDate.toISOString().split("T")[0],
      days: req.days.toNumber(),
      status: req.status,
      reason: req.reason,
      createdAt: req.createdAt.toISOString(),
    })
  )

  // Upcoming Holidays
  const weekdayFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "long",
  })
  const upcomingHolidays: UpcomingHolidayItem[] = upcomingHolidaysRecords.map(
    (h) => ({
      id: h.id,
      name: h.name,
      date: h.date.toISOString().split("T")[0],
      formattedDate: dayNameFormatter.format(h.date),
      dayOfWeek: weekdayFormatter.format(h.date),
      isRecurring: h.isRecurringYearly,
    })
  )

  const fullDateFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  })

  return {
    timeContext: {
      formattedDate: fullDateFormatter.format(new Date()),
      timeZone,
      lastUpdated: "Live",
    },
    kpis: {
      totalEmployees: {
        current: totalEmployeesCount,
        active: activeEmployeesCount,
        previousMonthActive: prevMonthActiveCount,
        monthDelta,
        growthPercent,
      },
      attendanceToday: {
        presentCount,
        totalActive: activeEmployeesCount,
        attendanceRate,
        onTimeCount,
        lateCount,
        formattedDate: dayNameFormatter.format(todayDateOnly),
      },
      pendingApprovals: {
        count: pendingLeavesCount,
        byType,
      },
    },
    attendance7Days,
    leaveTrends30Days,
    pendingApprovals,
    upcomingHolidays,
  }
}

/**
 * Returns the most recent audit events for the administrator dashboard.
 * Read-only and restricted to SYSTEM_ADMIN.
 */
export async function getRecentAuditActivity(
  actor: { id: string; role: Role },
  limit = 6
): Promise<RecentAuditActivityItem[]> {
  if (actor.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Forbidden: Super Administrator access required")
  }

  const safeLimit = Math.min(20, Math.max(1, limit))
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: safeLimit,
    include: {
      actor: { select: { name: true } },
    },
  })

  return logs.map((log) => ({
    id: log.id,
    action: log.action,
    resourceType: log.resourceType,
    actorName: log.actor?.name ?? null,
    createdAt: log.createdAt.toISOString(),
  }))
}
