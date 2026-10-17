import "server-only";
import { z } from "zod";
import { LeaveRequestStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { listEmployees } from "@/lib/services/employee-service";
import {
  getTeamAttendance,
} from "@/lib/services/attendance-service";
import {
  listLeaveRequests,
  decideLeaveRequest,
  getTeamLeaveCalendar,
} from "@/lib/services/leave-service";
import { managerDecideLeaveInputSchema } from "@/lib/validations/chat";
import type { ToolActor } from "./rag";

export const getMyTeamTool = {
  name: "getMyTeam",
  description: "View the list of employees in your direct reporting line, including names, emails, employee codes, and designations.",
  schema: z.object({}),
  requiresConfirmation: false,
  async execute(actor: ToolActor) {
    const res = await listEmployees(actor, { pageSize: 50 });
    return {
      headcount: res.total,
      members: res.items.map((emp) => ({
        employeeId: emp.id,
        userId: emp.user.id,
        name: emp.user.name,
        email: emp.user.email,
        employeeCode: emp.employeeCode,
        designation: emp.designation,
        department: emp.department?.name ?? "None",
        status: emp.status,
      })),
    };
  },
};

export const getTeamAttendanceTool = {
  name: "getTeamAttendance",
  description: "View today's attendance for your direct reports, showing who is checked in, who is on time, and who is absent.",
  schema: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }),
  requiresConfirmation: false,
  async execute(actor: ToolActor, input: { date?: string }) {
    const targetDate = input.date ? new Date(input.date) : undefined;
    const records = await getTeamAttendance(actor, targetDate);
    return {
      date: input.date || new Date().toISOString().split("T")[0],
      totalRecords: records.length,
      attendance: records.map((r) => ({
        employeeName: r.employee.user.name,
        employeeCode: r.employee.employeeCode,
        checkInAt: r.checkInAt?.toISOString() || null,
        checkOutAt: r.checkOutAt?.toISOString() || null,
        workedHours: (r.workedMinutes / 60).toFixed(1),
        isLate: r.isLate,
        isEarlyDeparture: r.isEarlyDeparture,
      })),
    };
  },
};

export const getTeamLeaveRequestsTool = {
  name: "getTeamLeaveRequests",
  description: "View pending and recent leave requests submitted by your team members awaiting review.",
  schema: z.object({
    status: z.enum(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]).default("PENDING"),
    page: z.number().int().min(1).default(1),
    pageSize: z.number().int().min(1).max(50).default(20),
  }),
  requiresConfirmation: false,
  async execute(actor: ToolActor, input: { status?: any; page?: number; pageSize?: number }) {
    const res = await listLeaveRequests(actor, {
      status: input.status,
      page: input.page,
      pageSize: input.pageSize,
    });
    return {
      total: res.total,
      page: res.page,
      pageSize: res.pageSize,
      items: res.items.map((r) => ({
        leaveRequestId: r.id,
        employeeName: r.employee.user.name,
        employeeCode: r.employee.employeeCode,
        leaveType: r.leaveType.name,
        startDate: r.startDate.toISOString().split("T")[0],
        endDate: r.endDate.toISOString().split("T")[0],
        days: r.days.toNumber(),
        halfDay: r.halfDay,
        status: r.status,
        reason: r.reason,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  },
};

export const approveLeaveRequestTool = {
  name: "approveLeaveRequest",
  description: "Approve a team member's leave request. Deducts the leave balance and notifies the employee. Requires explicit confirmation.",
  schema: managerDecideLeaveInputSchema,
  requiresConfirmation: true,
  async summarizeForConfirmation(actor: ToolActor, input: z.infer<typeof managerDecideLeaveInputSchema>) {
    const req = await prisma.leaveRequest.findUnique({
      where: { id: input.leaveRequestId },
      include: {
        employee: { include: { user: true } },
        leaveType: true,
      },
    });
    return {
      summary: `Approve ${req?.days.toNumber()} day(s) of ${req?.leaveType.name} for ${req?.employee.user.name} (${req?.startDate.toISOString().split("T")[0]} to ${req?.endDate.toISOString().split("T")[0]})`,
      details: {
        leaveRequestId: input.leaveRequestId,
        employeeName: req?.employee.user.name,
        leaveType: req?.leaveType.name,
        days: req?.days.toNumber(),
        comment: input.comment || "Approved by manager",
      },
    };
  },
  async execute(actor: ToolActor, input: z.infer<typeof managerDecideLeaveInputSchema>) {
    const res = await decideLeaveRequest(
      actor,
      input.leaveRequestId,
      LeaveRequestStatus.APPROVED,
      input.comment
    );
    return {
      leaveRequestId: input.leaveRequestId,
      decision: "APPROVED",
      status: res.status,
      message: "Leave request approved successfully and balance deducted",
    };
  },
};

export const rejectLeaveRequestTool = {
  name: "rejectLeaveRequest",
  description: "Reject a team member's leave request with an optional reason. Requires explicit confirmation.",
  schema: managerDecideLeaveInputSchema,
  requiresConfirmation: true,
  async summarizeForConfirmation(actor: ToolActor, input: z.infer<typeof managerDecideLeaveInputSchema>) {
    const req = await prisma.leaveRequest.findUnique({
      where: { id: input.leaveRequestId },
      include: {
        employee: { include: { user: true } },
        leaveType: true,
      },
    });
    return {
      summary: `Reject ${req?.days.toNumber()} day(s) of ${req?.leaveType.name} for ${req?.employee.user.name} (${req?.startDate.toISOString().split("T")[0]} to ${req?.endDate.toISOString().split("T")[0]})`,
      details: {
        leaveRequestId: input.leaveRequestId,
        employeeName: req?.employee.user.name,
        leaveType: req?.leaveType.name,
        days: req?.days.toNumber(),
        comment: input.comment || "Rejected by manager",
      },
    };
  },
  async execute(actor: ToolActor, input: z.infer<typeof managerDecideLeaveInputSchema>) {
    const res = await decideLeaveRequest(
      actor,
      input.leaveRequestId,
      LeaveRequestStatus.REJECTED,
      input.comment
    );
    return {
      leaveRequestId: input.leaveRequestId,
      decision: "REJECTED",
      status: res.status,
      message: "Leave request rejected",
    };
  },
};

export const getTeamLeaveSummaryTool = {
  name: "getTeamLeaveSummary",
  description: "View team leave calendar for a given month and year to check upcoming leaves and coverage.",
  schema: z.object({
    month: z.number().int().min(1).max(12).default(new Date().getMonth() + 1),
    year: z.number().int().default(new Date().getFullYear()),
  }),
  requiresConfirmation: false,
  async execute(actor: ToolActor, input: { month: number; year: number }) {
    const calendar = await getTeamLeaveCalendar(actor, input.month, input.year);
    return {
      month: input.month,
      year: input.year,
      totalLeaveEvents: calendar.length,
      events: calendar.map((c) => ({
        employeeName: c.employee.user.name,
        department: c.employee.department?.name ?? "None",
        leaveType: c.leaveType.name,
        startDate: c.startDate.toISOString().split("T")[0],
        endDate: c.endDate.toISOString().split("T")[0],
        days: c.days.toNumber(),
        status: c.status,
      })),
    };
  },
};
