import "server-only";
import { z } from "zod";
import { LeaveRequestStatus, Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  listEmployees,
  getEmployee,
  updateEmployee,
  assignRole,
} from "@/lib/services/employee-service";
import {
  listLeaveRequests,
  decideManyLeaveRequests,
} from "@/lib/services/leave-service";
import { getTeamAttendance } from "@/lib/services/attendance-service";
import {
  softDeleteDocument,
  grantDocumentPermission,
  revokeDocumentPermission,
} from "@/lib/services/document-service";
import { retryIndexing } from "@/lib/ai/indexing-service";
import { recordAudit } from "@/lib/services/audit-service";
import {
  searchEmployeesInputSchema,
  getEmployeeDetailsInputSchema,
  manageEmployeeInputSchema,
  assignEmployeeRoleInputSchema,
  manageLeavePolicyInputSchema,
  decideLeaveRequestsInputSchema,
  manageCompanyDocumentsInputSchema,
} from "@/lib/validations/chat";
import type { ToolActor } from "./rag";

export const searchEmployeesTool = {
  name: "searchEmployees",
  description: "Search and filter all employees across the organization by name, email, department, or status.",
  schema: searchEmployeesInputSchema,
  requiresConfirmation: false,
  async execute(actor: ToolActor, input: z.infer<typeof searchEmployeesInputSchema>) {
    const res = await listEmployees(actor, input);
    return {
      total: res.total,
      page: res.page,
      pageSize: res.pageSize,
      employees: res.items.map((e) => ({
        id: e.id,
        userId: e.user.id,
        name: e.user.name,
        email: e.user.email,
        employeeCode: e.employeeCode,
        designation: e.designation,
        department: e.department?.name || "None",
        role: e.user.role,
        status: e.status,
      })),
    };
  },
};

export const getEmployeeDetailsTool = {
  name: "getEmployeeDetails",
  description: "View comprehensive details for any employee by employeeId or userId.",
  schema: getEmployeeDetailsInputSchema,
  requiresConfirmation: false,
  async execute(actor: ToolActor, input: z.infer<typeof getEmployeeDetailsInputSchema>) {
    const e = await getEmployee(actor, input.idOrUserId);
    return {
      id: e.id,
      userId: e.user.id,
      name: e.user.name,
      email: e.user.email,
      employeeCode: e.employeeCode,
      role: e.user.role,
      designation: e.designation,
      department: e.department?.name || "None",
      phone: e.phone,
      dateOfBirth: e.dateOfBirth?.toISOString().split("T")[0] || null,
      status: e.status,
      manager: e.manager ? `${e.manager.user.name} (${e.manager.user.email})` : "None",
      directReportsCount: e.directReports.length,
    };
  },
};

export const manageEmployeeTool = {
  name: "manageEmployee",
  description: "Update employee details (designation, departmentId, phone, dateOfBirth). Requires explicit confirmation.",
  schema: manageEmployeeInputSchema,
  requiresConfirmation: true,
  async summarizeForConfirmation(actor: ToolActor, input: z.infer<typeof manageEmployeeInputSchema>) {
    const emp = await prisma.employee.findUnique({
      where: { id: input.employeeId },
      include: { user: true },
    });
    return {
      summary: `Update employee profile for ${emp?.user.name || input.employeeId}`,
      details: {
        employeeId: input.employeeId,
        name: emp?.user.name,
        newDesignation: input.designation,
        newDepartmentId: input.departmentId,
        newPhone: input.phone,
        newDateOfBirth: input.dateOfBirth,
      },
    };
  },
  async execute(actor: ToolActor, input: z.infer<typeof manageEmployeeInputSchema>) {
    const updated = await updateEmployee(actor, input.employeeId, {
      designation: input.designation,
      departmentId: input.departmentId,
      phone: input.phone,
      dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
    });
    return {
      id: updated.id,
      name: updated.user.name,
      designation: updated.designation,
      department: updated.department?.name || "None",
      message: "Employee profile updated successfully",
    };
  },
};

export const assignEmployeeRoleTool = {
  name: "assignEmployeeRole",
  description: "Promote or demote an employee (between EMPLOYEE and MANAGER). Requires explicit confirmation.",
  schema: assignEmployeeRoleInputSchema,
  requiresConfirmation: true,
  async summarizeForConfirmation(actor: ToolActor, input: z.infer<typeof assignEmployeeRoleInputSchema>) {
    const user = await prisma.user.findUnique({ where: { id: input.targetUserId } });
    return {
      summary: `Change role of ${user?.name} (${user?.email}) from ${user?.role} to ${input.newRole}`,
      details: {
        userId: input.targetUserId,
        userName: user?.name,
        currentRole: user?.role,
        newRole: input.newRole,
      },
    };
  },
  async execute(actor: ToolActor, input: z.infer<typeof assignEmployeeRoleInputSchema>) {
    await assignRole(actor, input.targetUserId, input.newRole);
    return {
      userId: input.targetUserId,
      newRole: input.newRole,
      message: `Role assigned successfully: ${input.newRole}`,
    };
  },
};

export const manageLeavePolicyTool = {
  name: "manageLeavePolicy",
  description: "Create, update, or toggle leave policy categories and annual day entitlements. Requires explicit confirmation.",
  schema: manageLeavePolicyInputSchema,
  requiresConfirmation: true,
  async summarizeForConfirmation(actor: ToolActor, input: z.infer<typeof manageLeavePolicyInputSchema>) {
    return {
      summary: `${input.action} leave policy category ${input.name || input.leaveTypeId || ""}`,
      details: input,
    };
  },
  async execute(actor: ToolActor, input: z.infer<typeof manageLeavePolicyInputSchema>) {
    if (actor.role !== Role.SYSTEM_ADMIN) {
      throw new Error("Only system administrators can manage leave policies");
    }

    if (input.action === "CREATE") {
      if (!input.name || input.defaultDaysPerYear === undefined) {
        throw new Error("Name and defaultDaysPerYear are required to create a leave policy");
      }
      const created = await prisma.leaveType.create({
        data: {
          name: input.name.trim(),
          defaultDaysPerYear: new Prisma.Decimal(input.defaultDaysPerYear),
          halfDaySupported: input.halfDaySupported ?? false,
          requiresNote: input.requiresNote ?? false,
          isActive: input.isActive ?? true,
        },
      });
      await recordAudit({
        actorUserId: actor.id,
        action: "leave_policy.created",
        resourceType: "LeaveType",
        resourceId: created.id,
        changes: { name: created.name, days: input.defaultDaysPerYear },
      });
      return { id: created.id, name: created.name, message: "Leave policy created successfully" };
    }

    if (input.action === "UPDATE") {
      if (!input.leaveTypeId) throw new Error("leaveTypeId is required for update");
      const updated = await prisma.leaveType.update({
        where: { id: input.leaveTypeId },
        data: {
          name: input.name?.trim(),
          defaultDaysPerYear: input.defaultDaysPerYear !== undefined ? new Prisma.Decimal(input.defaultDaysPerYear) : undefined,
          halfDaySupported: input.halfDaySupported,
          requiresNote: input.requiresNote,
          isActive: input.isActive,
        },
      });
      await recordAudit({
        actorUserId: actor.id,
        action: "leave_policy.updated",
        resourceType: "LeaveType",
        resourceId: updated.id,
        changes: input,
      });
      return { id: updated.id, name: updated.name, message: "Leave policy updated successfully" };
    }

    if (input.action === "TOGGLE_ACTIVE") {
      if (!input.leaveTypeId) throw new Error("leaveTypeId is required");
      const current = await prisma.leaveType.findUnique({ where: { id: input.leaveTypeId } });
      if (!current) throw new Error("Leave type not found");
      const updated = await prisma.leaveType.update({
        where: { id: input.leaveTypeId },
        data: { isActive: !current.isActive },
      });
      await recordAudit({
        actorUserId: actor.id,
        action: "leave_policy.toggled",
        resourceType: "LeaveType",
        resourceId: updated.id,
        changes: { isActive: updated.isActive },
      });
      return { id: updated.id, isActive: updated.isActive, message: `Leave policy ${updated.isActive ? "activated" : "deactivated"}` };
    }

    throw new Error(`Unsupported policy action: ${input.action}`);
  },
};

export const getTodayLeaveRequestsTool = {
  name: "getTodayLeaveRequests",
  description: "View organization-wide leave requests that are pending review or active today.",
  schema: z.object({
    status: z.enum(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]).default("PENDING"),
    page: z.number().int().min(1).default(1),
    pageSize: z.number().int().min(1).max(100).default(50),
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
        status: r.status,
        reason: r.reason,
      })),
    };
  },
};

export const decideLeaveRequestsTool = {
  name: "decideLeaveRequests",
  description: "Approve or reject one or multiple leave requests in bulk with per-item isolation. Concurrency and balance rules are enforced for each request. Requires explicit confirmation.",
  schema: decideLeaveRequestsInputSchema,
  requiresConfirmation: true,
  async summarizeForConfirmation(actor: ToolActor, input: z.infer<typeof decideLeaveRequestsInputSchema>) {
    const reqs = await prisma.leaveRequest.findMany({
      where: { id: { in: input.leaveRequestIds } },
      include: {
        employee: { include: { user: true } },
        leaveType: true,
      },
    });
    return {
      summary: `${input.decision === "APPROVE" ? "Approve" : "Reject"} ${input.leaveRequestIds.length} leave request(s)`,
      details: {
        decision: input.decision,
        count: input.leaveRequestIds.length,
        comment: input.comment || "Admin bulk decision",
        requests: reqs.map((r) => ({
          id: r.id,
          employee: r.employee.user.name,
          type: r.leaveType.name,
          days: r.days.toNumber(),
          dates: `${r.startDate.toISOString().split("T")[0]} to ${r.endDate.toISOString().split("T")[0]}`,
        })),
      },
    };
  },
  async execute(actor: ToolActor, input: z.infer<typeof decideLeaveRequestsInputSchema>) {
    const results = await decideManyLeaveRequests(
      actor,
      input.leaveRequestIds,
      input.decision === "APPROVE" ? LeaveRequestStatus.APPROVED : LeaveRequestStatus.REJECTED,
      input.comment
    );
    const approvedCount = results.filter((r) => r.success).length;
    const failedCount = results.filter((r) => !r.success).length;

    return {
      decision: input.decision,
      totalProcessed: results.length,
      approvedCount,
      failedCount,
      results,
    };
  },
};

export const getOrganizationAttendanceTool = {
  name: "getOrganizationAttendance",
  description: "View organization-wide employee attendance records for today or a specific date.",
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
        department: r.employee.department?.name || "None",
        checkInAt: r.checkInAt?.toISOString() || null,
        checkOutAt: r.checkOutAt?.toISOString() || null,
        workedHours: (r.workedMinutes / 60).toFixed(1),
        isLate: r.isLate,
        isEarlyDeparture: r.isEarlyDeparture,
      })),
    };
  },
};

export const manageCompanyDocumentsTool = {
  name: "manageCompanyDocuments",
  description: "Manage documents: grant permission, revoke permission, soft-delete, or reindex into Pinecone. Requires explicit confirmation.",
  schema: manageCompanyDocumentsInputSchema,
  requiresConfirmation: true,
  async summarizeForConfirmation(actor: ToolActor, input: z.infer<typeof manageCompanyDocumentsInputSchema>) {
    const doc = await prisma.document.findUnique({ where: { id: input.documentId } });
    return {
      summary: `Perform ${input.action} on document '${doc?.title || input.documentId}'`,
      details: {
        action: input.action,
        documentId: input.documentId,
        documentTitle: doc?.title,
        targetUserId: input.targetUserId,
      },
    };
  },
  async execute(actor: ToolActor, input: z.infer<typeof manageCompanyDocumentsInputSchema>) {
    if (actor.role !== Role.SYSTEM_ADMIN) {
      throw new Error("Only system administrators can manage company documents via this tool");
    }

    if (input.action === "GRANT_PERMISSION") {
      if (!input.targetUserId) throw new Error("targetUserId is required for GRANT_PERMISSION");
      await grantDocumentPermission(actor, input.documentId, input.targetUserId);
      return { message: "Document permission granted successfully" };
    }

    if (input.action === "REVOKE_PERMISSION") {
      if (!input.targetUserId) throw new Error("targetUserId is required for REVOKE_PERMISSION");
      await revokeDocumentPermission(actor, input.documentId, input.targetUserId);
      return { message: "Document permission revoked successfully" };
    }

    if (input.action === "SOFT_DELETE") {
      await softDeleteDocument(actor, input.documentId);
      return { message: "Document deleted and vector embeddings removed" };
    }

    if (input.action === "REINDEX") {
      const res = await retryIndexing(actor, input.documentId);
      return { message: `Document reindexed successfully with ${res.chunksCount} chunks` };
    }

    throw new Error(`Unsupported action: ${input.action}`);
  },
};
