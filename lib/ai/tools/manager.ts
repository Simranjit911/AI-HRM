import "server-only";
import { z } from "zod";
import { LeaveRequestStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { listEmployees } from "@/lib/services/employee-service";
import {
  getTeamAttendance,
  getOrgDateTime,
  parseOrgDateOnly,
} from "@/lib/services/attendance-service";
import {
  listLeaveRequests,
  decideLeaveRequest,
  getTeamLeaveCalendar,
  findPendingLeaveRequests,
} from "@/lib/services/leave-service";
import {
  managerDecideLeaveInputSchema,
  findPendingLeaveRequestInputSchema,
} from "@/lib/validations/chat";
import type { ToolActor } from "./rag";

async function buildLeaveDecisionPreflight(
  actor: ToolActor,
  leaveRequestId: string,
  verb: "Approve" | "Reject",
  comment: string
) {
  const req = await prisma.leaveRequest.findUnique({
    where: { id: leaveRequestId },
    include: {
      employee: { include: { user: true } },
      leaveType: true,
    },
  });

  if (!req) {
    throw new Error(
      "Leave request not found. Use findPendingLeaveRequest first to resolve the correct leaveRequestId."
    );
  }

  if (req.status !== LeaveRequestStatus.PENDING) {
    throw new Error(
      `This leave request was already ${req.status.toLowerCase()} and is no longer awaiting a decision.`
    );
  }

  if (actor.role !== Role.SYSTEM_ADMIN) {
    const managerEmp = await prisma.employee.findUnique({
      where: { userId: actor.id },
      select: { id: true },
    });
    if (!managerEmp || req.employee.managerId !== managerEmp.id) {
      throw new Error("You do not have permission to review this leave request");
    }
  }

  const days = req.days.toNumber();
  const startDate = req.startDate.toISOString().split("T")[0];
  const endDate = req.endDate.toISOString().split("T")[0];

  return {
    summary: `${verb} ${days} day(s) of ${req.leaveType.name} for ${req.employee.user.name} (${req.employee.employeeCode}, ${startDate} to ${endDate})`,
    details: {
      leaveRequestId: req.id,
      employeeName: req.employee.user.name,
      employeeCode: req.employee.employeeCode,
      leaveType: req.leaveType.name,
      startDate,
      endDate,
      days,
      comment,
    },
  };
}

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
    const targetDateOnly = input.date ? parseOrgDateOnly(input.date) : undefined;
    const records = await getTeamAttendance(actor, targetDateOnly);
    return {
      date: (targetDateOnly ?? getOrgDateTime().dateOnly).toISOString().split("T")[0],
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

export const findPendingLeaveRequestTool = {
  name: "findPendingLeaveRequest",
  description:
    "Resolve pending leave requests for a specific employee by name, email, or employee code. Always use this tool to obtain the exact leaveRequestId before approving or rejecting. If zero or multiple requests match, present the options to the user and ask them to choose.",
  schema: findPendingLeaveRequestInputSchema,
  requiresConfirmation: false,
  async execute(actor: ToolActor, input: z.infer<typeof findPendingLeaveRequestInputSchema>) {
    const matches = await findPendingLeaveRequests(actor, input.employeeQuery);

    return {
      query: input.employeeQuery,
      matchesCount: matches.length,
      requests: matches,
      guidance:
        matches.length === 0
          ? "No pending leave requests matched this query. Confirm the employee name or code, or use getTeamLeaveRequests / getTodayLeaveRequests to inspect the queue."
          : matches.length > 1
            ? "Multiple pending requests match this employee. Present these options to the user and obtain a single unambiguous leaveRequestId before starting a decision."
            : "Exactly one pending request matched. You may proceed to approve/reject with this leaveRequestId.",
    };
  },
};

export const approveLeaveRequestTool = {
  name: "approveLeaveRequest",
  description: "Approve a team member's leave request. Deducts the leave balance and notifies the employee. Requires explicit confirmation.",
  schema: managerDecideLeaveInputSchema,
  requiresConfirmation: true,
  async preflight(actor: ToolActor, input: z.infer<typeof managerDecideLeaveInputSchema>) {
    return buildLeaveDecisionPreflight(
      actor,
      input.leaveRequestId,
      "Approve",
      input.comment || "Approved by manager"
    );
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
  async preflight(actor: ToolActor, input: z.infer<typeof managerDecideLeaveInputSchema>) {
    return buildLeaveDecisionPreflight(
      actor,
      input.leaveRequestId,
      "Reject",
      input.comment || "Rejected by manager"
    );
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
  description:
    "View team leave calendar for a given month and year to check upcoming leaves and coverage. Returns approved leave (confirmed) and pending requests (provisional, never count them as confirmed leave).",
  schema: z.object({
    month: z.number().int().min(1).max(12).default(() => getOrgDateTime().month),
    year: z.number().int().default(() => getOrgDateTime().year),
  }),
  requiresConfirmation: false,
  async execute(actor: ToolActor, input: { month: number; year: number }) {
    const calendar = await getTeamLeaveCalendar(actor, input.month, input.year);
    return {
      month: input.month,
      year: input.year,
      totalLeaveEvents: calendar.length,
      approvedCount: calendar.filter((c) => c.status === LeaveRequestStatus.APPROVED).length,
      pendingCount: calendar.filter((c) => c.status === LeaveRequestStatus.PENDING).length,
      events: calendar.map((c) => ({
        employeeName: c.employee.user.name,
        department: c.employee.department?.name ?? "None",
        leaveType: c.leaveType.name,
        startDate: c.startDate.toISOString().split("T")[0],
        endDate: c.endDate.toISOString().split("T")[0],
        days: c.days.toNumber(),
        status: c.status,
        provisional: c.status === LeaveRequestStatus.PENDING,
      })),
    };
  },
};
