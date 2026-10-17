import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getEmployee } from "@/lib/services/employee-service";
import {
  getLeaveSummary,
  listLeaveRequests,
  createLeaveRequest,
  cancelLeaveRequest,
  calculateLeaveDays,
} from "@/lib/services/leave-service";
import {
  getMyAttendance,
  checkIn,
  checkOut,
  createCorrectionRequest,
} from "@/lib/services/attendance-service";
import {
  createLeaveRequestInputSchema,
  cancelLeaveRequestInputSchema,
  requestAttendanceCorrectionInputSchema,
} from "@/lib/validations/chat";
import type { ToolActor } from "./rag";

export const getMyProfileTool = {
  name: "getMyProfile",
  description: "Retrieve your own employee profile details, designation, department, contact info, and reporting line.",
  schema: z.object({}),
  requiresConfirmation: false,
  async execute(actor: ToolActor) {
    const profile = await getEmployee(actor, actor.id);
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
      manager: profile.manager ? `${profile.manager.user.name} (${profile.manager.user.email})` : "None",
    };
  },
};

export const getMyLeaveBalanceTool = {
  name: "getMyLeaveBalance",
  description: "Check your current leave balances, entitled days, used days, and remaining balances by category for this year.",
  schema: z.object({
    year: z.number().int().optional(),
  }),
  requiresConfirmation: false,
  async execute(actor: ToolActor, input: { year?: number }) {
    const summary = await getLeaveSummary(actor, undefined, input.year);
    return {
      year: summary.year,
      totalPendingDays: summary.totalPendingDays,
      balances: summary.balances,
    };
  },
};

export const getMyLeaveRequestsTool = {
  name: "getMyLeaveRequests",
  description: "View your personal leave requests, including dates, type, half-day spec, and current approval status.",
  schema: z.object({
    status: z.enum(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]).optional(),
    page: z.number().int().min(1).default(1),
    pageSize: z.number().int().min(1).max(50).default(10),
  }),
  requiresConfirmation: false,
  async execute(actor: ToolActor, input: { status?: any; page?: number; pageSize?: number }) {
    const result = await listLeaveRequests(actor, {
      status: input.status,
      page: input.page,
      pageSize: input.pageSize,
    });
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
    };
  },
};

export const createLeaveRequestTool = {
  name: "createLeaveRequest",
  description: "Submit a new leave application. Requires explicit confirmation before committing.",
  schema: createLeaveRequestInputSchema,
  requiresConfirmation: true,
  async summarizeForConfirmation(actor: ToolActor, input: z.infer<typeof createLeaveRequestInputSchema>) {
    const leaveType = await prisma.leaveType.findUnique({ where: { id: input.leaveTypeId } });
    const emp = await prisma.employee.findUnique({ where: { userId: actor.id } });
    let calculatedDays = 0;
    if (emp) {
      try {
        calculatedDays = await calculateLeaveDays(
          new Date(input.startDate),
          new Date(input.endDate),
          input.halfDay
        );
      } catch {}
    }
    return {
      summary: `Apply for ${calculatedDays || "several"} day(s) of ${leaveType?.name || "Leave"} from ${input.startDate} to ${input.endDate}`,
      details: {
        leaveType: leaveType?.name || input.leaveTypeId,
        startDate: input.startDate,
        endDate: input.endDate,
        halfDay: input.halfDay,
        estimatedDays: calculatedDays,
        reason: input.reason || "None",
      },
    };
  },
  async execute(actor: ToolActor, input: z.infer<typeof createLeaveRequestInputSchema>) {
    const res = await createLeaveRequest(actor, {
      leaveTypeId: input.leaveTypeId,
      startDate: input.startDate,
      endDate: input.endDate,
      halfDay: input.halfDay,
      reason: input.reason,
    });
    return {
      id: res.id,
      status: res.status,
      days: res.days.toNumber(),
      startDate: res.startDate.toISOString().split("T")[0],
      endDate: res.endDate.toISOString().split("T")[0],
      message: "Leave request submitted successfully",
    };
  },
};

export const cancelLeaveRequestTool = {
  name: "cancelLeaveRequest",
  description: "Cancel an existing leave request you submitted. Requires explicit confirmation.",
  schema: cancelLeaveRequestInputSchema,
  requiresConfirmation: true,
  async summarizeForConfirmation(actor: ToolActor, input: z.infer<typeof cancelLeaveRequestInputSchema>) {
    const req = await prisma.leaveRequest.findUnique({
      where: { id: input.leaveRequestId },
      include: { leaveType: true },
    });
    return {
      summary: `Cancel ${req?.leaveType.name || "leave"} request from ${req?.startDate.toISOString().split("T")[0] || ""} to ${req?.endDate.toISOString().split("T")[0] || ""}`,
      details: {
        leaveRequestId: input.leaveRequestId,
        currentStatus: req?.status,
        days: req?.days.toNumber(),
      },
    };
  },
  async execute(actor: ToolActor, input: z.infer<typeof cancelLeaveRequestInputSchema>) {
    const res = await cancelLeaveRequest(actor, input.leaveRequestId);
    return {
      id: res.id,
      status: res.status,
      message: "Leave request cancelled successfully",
    };
  },
};

export const getMyAttendanceTool = {
  name: "getMyAttendance",
  description: "View your attendance records, clock-in times, clock-out times, worked minutes, and lateness indicators.",
  schema: z.object({
    page: z.number().int().min(1).default(1),
    pageSize: z.number().int().min(1).max(50).default(15),
  }),
  requiresConfirmation: false,
  async execute(actor: ToolActor, input: { page?: number; pageSize?: number }) {
    const res = await getMyAttendance(actor, input);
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
    };
  },
};

export const checkInTool = {
  name: "checkIn",
  description: "Record your daily attendance Check-In using server-authoritative timestamps.",
  schema: z.object({}),
  requiresConfirmation: false,
  async execute(actor: ToolActor) {
    const res = await checkIn(actor);
    return {
      recordId: res.id,
      checkInAt: res.checkInAt?.toISOString(),
      isLate: res.isLate,
      message: res.isLate
        ? "Checked in successfully (marked late based on work schedule)"
        : "Checked in successfully on time",
    };
  },
};

export const checkOutTool = {
  name: "checkOut",
  description: "Record your daily attendance Check-Out and calculate total worked duration.",
  schema: z.object({}),
  requiresConfirmation: false,
  async execute(actor: ToolActor) {
    const res = await checkOut(actor);
    return {
      recordId: res.id,
      checkOutAt: res.checkOutAt?.toISOString(),
      workedMinutes: res.workedMinutes,
      workedHours: (res.workedMinutes / 60).toFixed(1),
      isEarlyDeparture: res.isEarlyDeparture,
      message: res.isEarlyDeparture
        ? "Checked out successfully (early departure recorded)"
        : "Checked out successfully",
    };
  },
};

export const requestAttendanceCorrectionTool = {
  name: "requestAttendanceCorrection",
  description: "Request a correction for a past attendance record (e.g. missed check-out or incorrect timestamp). Requires explicit confirmation.",
  schema: requestAttendanceCorrectionInputSchema,
  requiresConfirmation: true,
  async summarizeForConfirmation(actor: ToolActor, input: z.infer<typeof requestAttendanceCorrectionInputSchema>) {
    const record = await prisma.attendanceRecord.findUnique({
      where: { id: input.attendanceRecordId },
    });
    return {
      summary: `Request attendance correction for ${record?.date.toISOString().split("T")[0] || input.attendanceRecordId}`,
      details: {
        attendanceRecordId: input.attendanceRecordId,
        date: record?.date.toISOString().split("T")[0],
        requestedCheckIn: input.requestedCheckIn || "Unchanged",
        requestedCheckOut: input.requestedCheckOut || "Unchanged",
        reason: input.reason,
      },
    };
  },
  async execute(actor: ToolActor, input: z.infer<typeof requestAttendanceCorrectionInputSchema>) {
    const res = await createCorrectionRequest(actor, input);
    return {
      correctionId: res.id,
      status: res.status,
      message: "Attendance correction request submitted to your manager for review",
    };
  },
};
