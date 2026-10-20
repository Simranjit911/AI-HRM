import "server-only"
import { z } from "zod"
import { HalfDay, LeaveRequestStatus, Role } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { getEmployee } from "@/lib/services/employee-service"
import {
  getLeaveSummary,
  listLeaveRequests,
  createLeaveRequest,
  cancelLeaveRequest,
  calculateLeaveDays,
} from "@/lib/services/leave-service"
import {
  getMyAttendance,
  checkIn,
  checkOut,
  createCorrectionRequest,
  getOrgDateTime,
} from "@/lib/services/attendance-service"
import { env } from "@/lib/env"
import {
  createLeaveRequestInputSchema,
  cancelLeaveRequestInputSchema,
  requestAttendanceCorrectionInputSchema,
} from "@/lib/validations/chat"
import { resolveLeaveType } from "./resolve"
import type { ToolActor } from "./rag"

export const getCurrentDateTimeTool = {
  name: "getCurrentDateTime",
  description:
    "Get today's date, current time, and day of the week in the organization's timezone. Use this before resolving relative dates like 'today', 'tomorrow', 'next week', or 'this month' so leave and attendance dates are exact.",
  schema: z.object({}),
  requiresConfirmation: false,
  async execute() {
    const now = new Date()
    const org = getOrgDateTime(now)
    const timezone = env.ORG_TIMEZONE || "UTC"
    const pad = (value: number) => String(value).padStart(2, "0")
    const dayOfWeek = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      weekday: "long",
    }).format(now)

    return {
      date: `${org.year}-${pad(org.month)}-${pad(org.day)}`,
      time: `${pad(org.hour)}:${pad(org.minute)}`,
      dayOfWeek,
      timezone,
      isoUtc: now.toISOString(),
      guidance:
        "Compute relative dates from `date` (YYYY-MM-DD). All HR records use the organization timezone.",
    }
  },
}

export const getMyProfileTool = {
  name: "getMyProfile",
  description:
    "Retrieve your own employee profile details, designation, department, contact info, and reporting line.",
  schema: z.object({}),
  requiresConfirmation: false,
  async execute(actor: ToolActor) {
    const profile = await getEmployee(actor, actor.id)
    return {
      id: profile.id,
      name: profile.user.name,
      email: profile.user.email,
      employeeCode: profile.employeeCode,
      designation: profile.designation,
      department: profile.department?.name ?? "None",
      phone: profile.phone,
      dateOfBirth: profile.dateOfBirth?.toISOString().split("T")[0] ?? null,
      status: profile.status,
      manager: profile.manager
        ? `${profile.manager.user.name} (${profile.manager.user.email})`
        : "None",
    }
  },
}

export const getMyLeaveBalanceTool = {
  name: "getMyLeaveBalance",
  description:
    "Check your current leave balances, leaveTypeId, entitled days, used days, and remaining balances by category for this year.",
  schema: z.object({
    year: z.number().int().optional(),
  }),
  requiresConfirmation: false,
  async execute(actor: ToolActor, input: { year?: number }) {
    const summary = await getLeaveSummary(actor, undefined, input.year)
    return {
      year: summary.year,
      totalPendingDays: summary.totalPendingDays,
      balances: summary.balances,
    }
  },
}

export const getMyLeaveRequestsTool = {
  name: "getMyLeaveRequests",
  description:
    "View your personal leave requests, including dates, type, half-day spec, and current approval status.",
  schema: z.object({
    status: z.enum(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]).optional(),
    page: z.number().int().min(1).default(1),
    pageSize: z.number().int().min(1).max(50).default(10),
  }),
  requiresConfirmation: false,
  async execute(
    actor: ToolActor,
    input: { status?: any; page?: number; pageSize?: number }
  ) {
    const result = await listLeaveRequests(actor, {
      status: input.status,
      page: input.page,
      pageSize: input.pageSize,
    })
    return {
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
      items: result.items.map((item) => ({
        id: item.id,
        leaveType: item.leaveType.name,
        startDate: item.startDate.toISOString().split("T")[0],
        endDate: item.endDate.toISOString().split("T")[0],
        days: item.days.toNumber(),
        halfDay: item.halfDay,
        status: item.status,
        reason: item.reason,
        createdAt: item.createdAt.toISOString(),
      })),
    }
  },
}

export const createLeaveRequestTool = {
  name: "createLeaveRequest",
  description:
    "Submit a new leave application. Accepts leaveTypeId, balanceId, or category name (e.g. 'Casual Leave', 'casual', 'Sick Leave'). Requires explicit confirmation before committing.",
  schema: createLeaveRequestInputSchema,
  requiresConfirmation: true,
  async preflight(
    actor: ToolActor,
    input: z.infer<typeof createLeaveRequestInputSchema>
  ) {
    const start = new Date(input.startDate)
    const end = new Date(input.endDate)
    if (end < start) {
      throw new Error("End date cannot be earlier than start date")
    }

    const [leaveType, emp] = await Promise.all([
      resolveLeaveType(input.leaveTypeId),
      prisma.employee.findUnique({
        where: { userId: actor.id },
        select: {
          id: true,
          employeeCode: true,
          user: { select: { name: true } },
        },
      }),
    ])

    if (!leaveType || !leaveType.isActive) {
      throw new Error(
        "This leave type is not available. Choose one of your available leave types."
      )
    }

    // Normalize input to canonical leaveTypeId so confirmation card carries the real ID
    input.leaveTypeId = leaveType.id

    if (!emp) {
      throw new Error("Your employee profile could not be found")
    }

    if (input.halfDay !== HalfDay.NONE) {
      if (!leaveType.halfDaySupported) {
        throw new Error("Half-day leave is not supported for this leave type")
      }
      if (start.getTime() !== end.getTime()) {
        throw new Error("Half-day leave requests must be for a single date")
      }
    }

    if (leaveType.requiresNote && (!input.reason || !input.reason.trim())) {
      throw new Error(`A reason/note is required for ${leaveType.name}`)
    }

    const calculatedDays = await calculateLeaveDays(start, end, input.halfDay)
    if (calculatedDays <= 0) {
      throw new Error("The selected date range contains no working days")
    }

    const overlapping = await prisma.leaveRequest.findFirst({
      where: {
        employeeId: emp.id,
        status: {
          in: [LeaveRequestStatus.PENDING, LeaveRequestStatus.APPROVED],
        },
        startDate: { lte: end },
        endDate: { gte: start },
      },
    })

    if (overlapping) {
      throw new Error(
        "You already have a pending or approved leave request overlapping this date range"
      )
    }

    return {
      summary: `Apply for ${calculatedDays} day(s) of ${leaveType.name} from ${input.startDate} to ${input.endDate}`,
      details: {
        employeeName: emp.user.name,
        employeeCode: emp.employeeCode,
        leaveType: leaveType.name,
        startDate: input.startDate,
        endDate: input.endDate,
        halfDay: input.halfDay,
        estimatedDays: calculatedDays,
        reason: input.reason || "None",
      },
    }
  },
  async execute(
    actor: ToolActor,
    input: z.infer<typeof createLeaveRequestInputSchema>
  ) {
    const leaveType = await resolveLeaveType(input.leaveTypeId)
    const resolvedLeaveTypeId = leaveType?.id || input.leaveTypeId

    const res = await createLeaveRequest(actor, {
      leaveTypeId: resolvedLeaveTypeId,
      startDate: input.startDate,
      endDate: input.endDate,
      halfDay: input.halfDay,
      reason: input.reason,
    })
    return {
      id: res.id,
      status: res.status,
      days: res.days.toNumber(),
      startDate: res.startDate.toISOString().split("T")[0],
      endDate: res.endDate.toISOString().split("T")[0],
      message: "Leave request submitted successfully",
    }
  },
}

export const cancelLeaveRequestTool = {
  name: "cancelLeaveRequest",
  description:
    "Cancel an existing leave request you submitted. Requires explicit confirmation.",
  schema: cancelLeaveRequestInputSchema,
  requiresConfirmation: true,
  async preflight(
    actor: ToolActor,
    input: z.infer<typeof cancelLeaveRequestInputSchema>
  ) {
    const req = await prisma.leaveRequest.findUnique({
      where: { id: input.leaveRequestId },
      include: {
        leaveType: true,
        employee: { include: { user: { select: { name: true } } } },
      },
    })

    if (!req) {
      throw new Error(
        "Leave request not found. Use getMyLeaveRequests to find the correct leaveRequestId."
      )
    }

    if (req.status === LeaveRequestStatus.CANCELLED) {
      throw new Error("This leave request is already cancelled")
    }

    const isOwner = req.employee.userId === actor.id
    const isAdmin = actor.role === Role.SYSTEM_ADMIN
    if (!isOwner && !isAdmin) {
      throw new Error("You do not have permission to cancel this leave request")
    }

    const startDate = req.startDate.toISOString().split("T")[0]
    const endDate = req.endDate.toISOString().split("T")[0]

    return {
      summary: `Cancel ${req.leaveType.name} request for ${req.employee.user.name} (${startDate} to ${endDate}, ${req.days.toNumber()} day(s), currently ${req.status.toLowerCase()})`,
      details: {
        leaveRequestId: req.id,
        employeeName: req.employee.user.name,
        leaveType: req.leaveType.name,
        startDate,
        endDate,
        days: req.days.toNumber(),
        currentStatus: req.status,
      },
    }
  },
  async execute(
    actor: ToolActor,
    input: z.infer<typeof cancelLeaveRequestInputSchema>
  ) {
    const res = await cancelLeaveRequest(actor, input.leaveRequestId)
    return {
      id: res.id,
      status: res.status,
      message: "Leave request cancelled successfully",
    }
  },
}

export const getMyAttendanceTool = {
  name: "getMyAttendance",
  description:
    "View your attendance records, clock-in times, clock-out times, worked minutes, and lateness indicators.",
  schema: z.object({
    page: z.number().int().min(1).default(1),
    pageSize: z.number().int().min(1).max(50).default(15),
  }),
  requiresConfirmation: false,
  async execute(actor: ToolActor, input: { page?: number; pageSize?: number }) {
    const res = await getMyAttendance(actor, input)
    return {
      total: res.total,
      page: res.page,
      pageSize: res.pageSize,
      totalPages: res.totalPages,
      items: res.items.map((item) => ({
        id: item.id,
        date: item.date.toISOString().split("T")[0],
        checkInAt: item.checkInAt ? item.checkInAt.toISOString() : null,
        checkOutAt: item.checkOutAt ? item.checkOutAt.toISOString() : null,
        workedHours: (item.workedMinutes / 60).toFixed(1),
        isLate: item.isLate,
        isEarlyDeparture: item.isEarlyDeparture,
        missingCheckout: item.missingCheckout,
        source: item.source,
      })),
    }
  },
}

export const checkInTool = {
  name: "checkIn",
  description:
    "Record your daily attendance Check-In using server-authoritative timestamps.",
  schema: z.object({}),
  requiresConfirmation: false,
  async execute(actor: ToolActor) {
    const res = await checkIn(actor)
    return {
      recordId: res.id,
      checkInAt: res.checkInAt?.toISOString(),
      isLate: res.isLate,
      message: res.isLate
        ? "Checked in successfully (marked late based on work schedule)"
        : "Checked in successfully on time",
    }
  },
}

export const checkOutTool = {
  name: "checkOut",
  description:
    "Record your daily attendance Check-Out and calculate total worked duration.",
  schema: z.object({}),
  requiresConfirmation: false,
  async execute(actor: ToolActor) {
    const res = await checkOut(actor)
    return {
      recordId: res.id,
      checkOutAt: res.checkOutAt?.toISOString(),
      workedMinutes: res.workedMinutes,
      workedHours: (res.workedMinutes / 60).toFixed(1),
      isEarlyDeparture: res.isEarlyDeparture,
      message: res.isEarlyDeparture
        ? "Checked out successfully (early departure recorded)"
        : "Checked out successfully",
    }
  },
}

export const requestAttendanceCorrectionTool = {
  name: "requestAttendanceCorrection",
  description:
    "Request a correction for a past attendance record (e.g. missed check-out or incorrect timestamp). Requires explicit confirmation.",
  schema: requestAttendanceCorrectionInputSchema,
  requiresConfirmation: true,
  async preflight(
    actor: ToolActor,
    input: z.infer<typeof requestAttendanceCorrectionInputSchema>
  ) {
    const record = await prisma.attendanceRecord.findUnique({
      where: { id: input.attendanceRecordId },
      include: { employee: { include: { user: { select: { name: true } } } } },
    })

    if (!record) {
      throw new Error(
        "Attendance record not found. Use getMyAttendance to find the correct attendanceRecordId."
      )
    }

    if (
      record.employee.userId !== actor.id &&
      actor.role !== Role.SYSTEM_ADMIN
    ) {
      throw new Error(
        "You can only request corrections for your own attendance records"
      )
    }

    if (!input.reason || !input.reason.trim()) {
      throw new Error("Correction reason is required")
    }

    if (
      input.requestedCheckIn &&
      input.requestedCheckOut &&
      new Date(input.requestedCheckOut) < new Date(input.requestedCheckIn)
    ) {
      throw new Error(
        "Requested checkout cannot be earlier than requested checkin"
      )
    }

    const date = record.date.toISOString().split("T")[0]

    return {
      summary: `Request attendance correction for ${record.employee.user.name} on ${date}`,
      details: {
        attendanceRecordId: input.attendanceRecordId,
        employeeName: record.employee.user.name,
        date,
        currentCheckIn: record.checkInAt
          ? record.checkInAt.toISOString()
          : "None",
        currentCheckOut: record.checkOutAt
          ? record.checkOutAt.toISOString()
          : "None",
        requestedCheckIn: input.requestedCheckIn || "Unchanged",
        requestedCheckOut: input.requestedCheckOut || "Unchanged",
        reason: input.reason,
      },
    }
  },
  async execute(
    actor: ToolActor,
    input: z.infer<typeof requestAttendanceCorrectionInputSchema>
  ) {
    const res = await createCorrectionRequest(actor, input)
    return {
      correctionId: res.id,
      status: res.status,
      message:
        "Attendance correction request submitted to your manager for review",
    }
  },
}
