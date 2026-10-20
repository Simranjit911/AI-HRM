import {
  AttendanceEventType,
  AttendanceSource,
  CorrectionStatus,
  NotificationType,
  Prisma,
  Role,
} from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { env } from "@/lib/env"
import { recordAudit } from "./audit-service"
import { notify } from "./notification-service"

export interface AttendanceActor {
  id: string
  role: Role
  name?: string
  email?: string
}

/**
 * Resolves current time into an ORG_TIMEZONE date and time.
 */
export function getOrgDateTime(
  date: Date = new Date(),
  timeZone: string = env.ORG_TIMEZONE || "UTC"
) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })

  const parts = formatter.formatToParts(date)
  const getPart = (type: string) =>
    parts.find((p) => p.type === type)?.value || "00"

  const year = parseInt(getPart("year"), 10)
  const month = parseInt(getPart("month"), 10) - 1
  const day = parseInt(getPart("day"), 10)
  const hour = parseInt(getPart("hour"), 10)
  const minute = parseInt(getPart("minute"), 10)

  const dateOnly = new Date(Date.UTC(year, month, day))
  const timeMinutes = hour * 60 + minute

  return {
    dateOnly,
    year,
    month: month + 1,
    day,
    hour,
    minute,
    timeMinutes,
  }
}

/**
 * Parses a YYYY-MM-DD calendar date into the canonical UTC-midnight
 * representation used by @db.Date attendance records.
 */
export function parseOrgDateOnly(value: string): Date {
  const [year, month, day] = value.split("-").map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

/**
 * Helper to parse "HH:MM" schedule strings into minutes from midnight.
 */
function parseTimeString(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number)
  return (h || 0) * 60 + (m || 0)
}

/**
 * Executes server-side Check-In.
 * - Server clock only.
 * - Rejects duplicate ORIGINAL check-ins on same date for employee.
 * - Appends AttendanceEvent.
 * - Evaluates lateness against active schedule and grace period.
 */
export async function checkIn(actor: AttendanceActor) {
  const employee = await prisma.employee.findUnique({
    where: { userId: actor.id },
  })

  if (!employee) {
    throw new Error("Active employee record not found")
  }

  const now = new Date()
  const orgTime = getOrgDateTime(now)

  // Check for duplicate original record on same date
  const existingRecord = await prisma.attendanceRecord.findFirst({
    where: {
      employeeId: employee.id,
      date: orgTime.dateOnly,
      source: AttendanceSource.ORIGINAL,
    },
  })

  if (existingRecord) {
    throw new Error("You have already checked in for today")
  }

  // Active work schedule for lateness check
  const schedule = await prisma.workSchedule.findFirst({
    where: { isActive: true },
  })

  let isLate = false
  if (schedule?.startTime) {
    const scheduledStartMinutes = parseTimeString(schedule.startTime)
    const graceMinutes = schedule.graceMinutes ?? 10
    if (orgTime.timeMinutes > scheduledStartMinutes + graceMinutes) {
      isLate = true
    }
  }

  return prisma.$transaction(async (tx) => {
    // 1. Create original attendance record
    const record = await tx.attendanceRecord.create({
      data: {
        employeeId: employee.id,
        date: orgTime.dateOnly,
        checkInAt: now,
        isLate,
        source: AttendanceSource.ORIGINAL,
      },
    })

    // 2. Append immutable AttendanceEvent
    await tx.attendanceEvent.create({
      data: {
        employeeId: employee.id,
        type: AttendanceEventType.CHECK_IN,
        occurredAt: now,
        recordId: record.id,
      },
    })

    await recordAudit(
      {
        actorUserId: actor.id,
        action: "attendance.check_in",
        resourceType: "AttendanceRecord",
        resourceId: record.id,
        changes: { checkInAt: now, isLate },
      },
      tx
    )

    return record
  })
}

/**
 * Executes server-side Check-Out.
 * - Server clock only.
 * - Rejects check-out if no open attendance record exists.
 * - Calculates worked minutes (checkOut - checkIn - breakMinutes).
 * - Evaluates early departure against active schedule.
 * - Appends AttendanceEvent.
 */
export async function checkOut(actor: AttendanceActor) {
  const employee = await prisma.employee.findUnique({
    where: { userId: actor.id },
  })

  if (!employee) {
    throw new Error("Active employee record not found")
  }

  const now = new Date()
  const orgTime = getOrgDateTime(now)

  // Find open attendance record for today (or most recent unclosed)
  const openRecord = await prisma.attendanceRecord.findFirst({
    where: {
      employeeId: employee.id,
      checkInAt: { not: null },
      checkOutAt: null,
      source: AttendanceSource.ORIGINAL,
    },
    orderBy: { createdAt: "desc" },
  })

  if (!openRecord || !openRecord.checkInAt) {
    throw new Error("You do not have an active check-in to check out from")
  }

  const schedule = await prisma.workSchedule.findFirst({
    where: { isActive: true },
  })

  // Calculate worked minutes
  const totalElapsedMs = now.getTime() - openRecord.checkInAt.getTime()
  const totalElapsedMinutes = Math.max(0, Math.floor(totalElapsedMs / 60000))
  const workedMinutes = Math.max(
    0,
    totalElapsedMinutes - openRecord.breakMinutes
  )

  let isEarlyDeparture = false
  if (schedule?.endTime) {
    const scheduledEndMinutes = parseTimeString(schedule.endTime)
    if (orgTime.timeMinutes < scheduledEndMinutes) {
      isEarlyDeparture = true
    }
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.attendanceRecord.update({
      where: { id: openRecord.id },
      data: {
        checkOutAt: now,
        workedMinutes,
        isEarlyDeparture,
      },
    })

    await tx.attendanceEvent.create({
      data: {
        employeeId: employee.id,
        type: AttendanceEventType.CHECK_OUT,
        occurredAt: now,
        recordId: openRecord.id,
      },
    })

    await recordAudit(
      {
        actorUserId: actor.id,
        action: "attendance.check_out",
        resourceType: "AttendanceRecord",
        resourceId: openRecord.id,
        changes: { checkOutAt: now, workedMinutes, isEarlyDeparture },
      },
      tx
    )

    return updated
  })
}

/**
 * Returns today's attendance status for an employee.
 */
export async function getTodayAttendance(actor: AttendanceActor) {
  const orgTime = getOrgDateTime()

  return prisma.attendanceRecord.findFirst({
    where: {
      employee: { userId: actor.id },
      date: orgTime.dateOnly,
      source: { in: [AttendanceSource.ORIGINAL, AttendanceSource.CORRECTED] },
    },
    orderBy: { createdAt: "desc" },
    include: {
      events: {
        orderBy: { occurredAt: "asc" },
      },
    },
  })
}

/**
 * Retrieves attendance history for the actor, lazily marking missing checkouts.
 */
export async function getMyAttendance(
  actor: AttendanceActor,
  options: { page?: number; pageSize?: number } = {}
) {
  const employee = await prisma.employee.findUnique({
    where: { userId: actor.id },
  })

  if (!employee) {
    return { items: [], total: 0, page: 1, pageSize: 20, totalPages: 0 }
  }

  const page = Math.max(1, options.page ?? 1)
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 30))
  const skip = (page - 1) * pageSize

  const todayOrg = getOrgDateTime()

  // Lazy missing checkout detection: any record older than today with checkIn and no checkOut
  const pastUnclosedRecords = await prisma.attendanceRecord.findMany({
    where: {
      employeeId: employee.id,
      checkInAt: { not: null },
      checkOutAt: null,
      missingCheckout: false,
      date: { lt: todayOrg.dateOnly },
    },
    select: { id: true },
  })

  if (pastUnclosedRecords.length > 0) {
    await prisma.attendanceRecord.updateMany({
      where: {
        id: { in: pastUnclosedRecords.map((r) => r.id) },
      },
      data: {
        missingCheckout: true,
      },
    })
  }

  const [items, total] = await Promise.all([
    prisma.attendanceRecord.findMany({
      where: { employeeId: employee.id },
      include: {
        events: { orderBy: { occurredAt: "asc" } },
        corrections: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { date: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.attendanceRecord.count({ where: { employeeId: employee.id } }),
  ])

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  }
}

/**
 * Retrieves monthly summary metrics for an employee.
 */
export async function getMonthlySummary(
  employeeId: string,
  month: number,
  year: number
) {
  const startDate = new Date(Date.UTC(year, month - 1, 1))
  const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59))

  const records = await prisma.attendanceRecord.findMany({
    where: {
      employeeId,
      date: { gte: startDate, lte: endDate },
    },
  })

  const totalDays = records.length
  const lateCount = records.filter((r) => r.isLate).length
  const earlyDepartureCount = records.filter((r) => r.isEarlyDeparture).length
  const missingCheckoutCount = records.filter((r) => r.missingCheckout).length
  const totalWorkedMinutes = records.reduce(
    (acc, r) => acc + r.workedMinutes,
    0
  )

  return {
    month,
    year,
    totalDays,
    lateCount,
    earlyDepartureCount,
    missingCheckoutCount,
    totalWorkedMinutes,
    totalWorkedHours: (totalWorkedMinutes / 60).toFixed(1),
  }
}

/**
 * Returns today's team attendance for a manager.
 * `targetDateOnly` must be a UTC-midnight date-only value (see parseOrgDateOnly);
 * defaults to today's date in the organization timezone.
 */
export async function getTeamAttendance(
  managerActor: AttendanceActor,
  targetDateOnly?: Date
) {
  const dateOnly = targetDateOnly ?? getOrgDateTime().dateOnly

  const whereEmployee: Prisma.EmployeeWhereInput =
    managerActor.role === Role.SYSTEM_ADMIN
      ? {}
      : { manager: { userId: managerActor.id } }

  const records = await prisma.attendanceRecord.findMany({
    where: {
      date: dateOnly,
      employee: whereEmployee,
    },
    include: {
      employee: {
        include: {
          user: { select: { id: true, name: true, email: true } },
          department: { select: { name: true } },
        },
      },
      events: { orderBy: { occurredAt: "asc" } },
    },
    orderBy: { checkInAt: "asc" },
  })

  // Prefer the latest CORRECTED record over the ORIGINAL for each employee
  const byEmployee = new Map<string, (typeof records)[number]>()
  for (const record of records) {
    const existing = byEmployee.get(record.employeeId)
    if (
      !existing ||
      (record.source === AttendanceSource.CORRECTED &&
        (existing.source !== AttendanceSource.CORRECTED ||
          record.createdAt > existing.createdAt))
    ) {
      byEmployee.set(record.employeeId, record)
    }
  }

  return Array.from(byEmployee.values()).sort((a, b) => {
    if (!a.checkInAt) return 1
    if (!b.checkInAt) return -1
    return a.checkInAt.getTime() - b.checkInAt.getTime()
  })
}

/**
 * Creates an attendance correction request.
 */
export async function createCorrectionRequest(
  actor: AttendanceActor,
  input: {
    attendanceRecordId: string
    requestedCheckIn?: Date | string | null
    requestedCheckOut?: Date | string | null
    reason: string
  }
) {
  const record = await prisma.attendanceRecord.findUnique({
    where: { id: input.attendanceRecordId },
    include: {
      employee: {
        include: {
          user: { select: { name: true } },
          manager: { select: { userId: true } },
        },
      },
    },
  })

  if (!record) {
    throw new Error("Attendance record not found")
  }

  if (record.employee.userId !== actor.id && actor.role !== Role.SYSTEM_ADMIN) {
    throw new Error(
      "You can only request corrections for your own attendance records"
    )
  }

  if (!input.reason || !input.reason.trim()) {
    throw new Error("Correction reason is required")
  }

  const requestedCheckIn = input.requestedCheckIn
    ? new Date(input.requestedCheckIn)
    : null
  const requestedCheckOut = input.requestedCheckOut
    ? new Date(input.requestedCheckOut)
    : null

  if (
    requestedCheckIn &&
    requestedCheckOut &&
    requestedCheckOut < requestedCheckIn
  ) {
    throw new Error(
      "Requested checkout cannot be earlier than requested checkin"
    )
  }

  return prisma.$transaction(async (tx) => {
    const correction = await tx.attendanceCorrectionRequest.create({
      data: {
        attendanceRecordId: input.attendanceRecordId,
        requestedById: actor.id,
        requestedCheckIn,
        requestedCheckOut,
        reason: input.reason.trim(),
        status: CorrectionStatus.PENDING,
      },
    })

    const managerUserId = record.employee.manager?.userId
    if (managerUserId && managerUserId !== actor.id) {
      await notify(
        {
          recipientUserId: managerUserId,
          type: NotificationType.CORRECTION_DECISION,
          title: "Attendance Correction Requested",
          body: `${record.employee.user.name} requested an attendance correction for ${record.date.toISOString().split("T")[0]}.`,
          linkUrl: "/attendance",
          actorUserId: actor.id,
          resourceType: "AttendanceCorrectionRequest",
          resourceId: correction.id,
          dedupeKey: `correction_request_${correction.id}`,
        },
        tx
      )
    }

    return correction
  })
}

/**
 * Decides a correction request (APPROVED or REJECTED).
 * On approval:
 * - Preserves original record.
 * - Creates a linked CORRECTED AttendanceRecord.
 * - Recalculates worked minutes and lateness against schedule.
 * - Updates correction request status.
 * - Audits and notifies employee.
 */
export async function decideCorrectionRequest(
  actor: AttendanceActor,
  correctionId: string,
  decision: "APPROVED" | "REJECTED",
  resolutionComment?: string | null
) {
  return prisma.$transaction(async (tx) => {
    const correction = await tx.attendanceCorrectionRequest.findUnique({
      where: { id: correctionId },
      include: {
        attendanceRecord: {
          include: {
            employee: {
              include: {
                manager: true,
              },
            },
          },
        },
        requestedBy: true,
      },
    })

    if (!correction) {
      throw new Error("Correction request not found")
    }

    if (correction.status !== CorrectionStatus.PENDING) {
      throw new Error("This correction request has already been reviewed")
    }

    // Authorization
    const isAdmin = actor.role === Role.SYSTEM_ADMIN
    let isManager = false
    if (actor.role === Role.MANAGER) {
      const managerEmp = await tx.employee.findUnique({
        where: { userId: actor.id },
      })
      isManager = !!(
        managerEmp &&
        correction.attendanceRecord.employee.managerId === managerEmp.id
      )
    }

    if (!isAdmin && !isManager) {
      throw new Error(
        "You do not have permission to review this correction request"
      )
    }

    const original = correction.attendanceRecord

    if (decision === "APPROVED") {
      const finalCheckIn = correction.requestedCheckIn || original.checkInAt
      const finalCheckOut = correction.requestedCheckOut || original.checkOutAt

      let workedMinutes = 0
      if (finalCheckIn && finalCheckOut) {
        const ms = finalCheckOut.getTime() - finalCheckIn.getTime()
        workedMinutes = Math.max(
          0,
          Math.floor(ms / 60000) - original.breakMinutes
        )
      }

      // Check lateness and early departure
      const schedule = await tx.workSchedule.findFirst({
        where: { isActive: true },
      })

      let isLate = false
      let isEarlyDeparture = false

      if (finalCheckIn && schedule?.startTime) {
        const orgIn = getOrgDateTime(finalCheckIn)
        const scheduledStartMinutes = parseTimeString(schedule.startTime)
        const graceMinutes = schedule.graceMinutes ?? 10
        if (orgIn.timeMinutes > scheduledStartMinutes + graceMinutes) {
          isLate = true
        }
      }

      if (finalCheckOut && schedule?.endTime) {
        const orgOut = getOrgDateTime(finalCheckOut)
        const scheduledEndMinutes = parseTimeString(schedule.endTime)
        if (orgOut.timeMinutes < scheduledEndMinutes) {
          isEarlyDeparture = true
        }
      }

      // Create linked CORRECTED record, preserving original
      await tx.attendanceRecord.create({
        data: {
          employeeId: original.employeeId,
          date: original.date,
          checkInAt: finalCheckIn,
          checkOutAt: finalCheckOut,
          workedMinutes,
          breakMinutes: original.breakMinutes,
          isLate,
          isEarlyDeparture,
          missingCheckout: !finalCheckOut,
          source: AttendanceSource.CORRECTED,
          correctedFromRecordId: original.id,
        },
      })
    }

    // Update correction request
    const updated = await tx.attendanceCorrectionRequest.update({
      where: { id: correctionId },
      data: {
        status: decision,
        resolvedById: actor.id,
        resolvedAt: new Date(),
        resolutionComment: resolutionComment?.trim() || null,
      },
    })

    await recordAudit(
      {
        actorUserId: actor.id,
        action:
          decision === "APPROVED"
            ? "attendance.correction_approved"
            : "attendance.correction_rejected",
        resourceType: "AttendanceCorrectionRequest",
        resourceId: correctionId,
        changes: { status: decision, comment: resolutionComment },
      },
      tx
    )

    await notify(
      {
        recipientUserId: correction.requestedById,
        type: NotificationType.CORRECTION_DECISION,
        title: `Attendance Correction ${decision === "APPROVED" ? "Approved" : "Rejected"}`,
        body: `Your attendance correction request for ${original.date.toISOString().split("T")[0]} was ${decision.toLowerCase()}.`,
        linkUrl: "/attendance",
        actorUserId: actor.id,
        resourceType: "AttendanceCorrectionRequest",
        resourceId: correctionId,
        dedupeKey: `correction_decide_${correctionId}_${decision}`,
      },
      tx
    )

    return updated
  })
}
