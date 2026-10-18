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
import { getTeamAttendance, getOrgDateTime, parseOrgDateOnly } from "@/lib/services/attendance-service";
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
import {
  resolveDepartment,
  resolveEmployee,
  resolveUser,
  resolveDocument,
  resolveLeaveType,
} from "./resolve";

function normalizeEmploymentStatus(value?: string): "ACTIVE" | "INACTIVE" | undefined {
  if (!value || !value.trim()) return undefined;
  const normalized = value.trim().toUpperCase();
  if (normalized !== "ACTIVE" && normalized !== "INACTIVE") {
    throw new Error(`Invalid status "${value}". Allowed values are ACTIVE or INACTIVE.`);
  }
  return normalized;
}

export const searchEmployeesTool = {
  name: "searchEmployees",
  description:
    "Search and filter all employees across the organization by name, email, department (name or ID), or status (ACTIVE/INACTIVE).",
  schema: searchEmployeesInputSchema,
  requiresConfirmation: false,
  async execute(actor: ToolActor, input: z.infer<typeof searchEmployeesInputSchema>) {
    let departmentId: string | undefined;
    if (input.departmentId) {
      const department = await resolveDepartment(input.departmentId);
      if (!department) {
        throw new Error(
          `No department found matching "${input.departmentId}". Retry searchEmployees without departmentId or with a valid department name.`
        );
      }
      departmentId = department.id;
    }

    const res = await listEmployees(actor, {
      search: input.search,
      departmentId,
      status: normalizeEmploymentStatus(input.status),
      page: input.page,
      pageSize: input.pageSize,
    });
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
  description:
    "View comprehensive details for any employee by employee ID, user ID, employee code (e.g. EMP-0001), or email.",
  schema: getEmployeeDetailsInputSchema,
  requiresConfirmation: false,
  async execute(actor: ToolActor, input: z.infer<typeof getEmployeeDetailsInputSchema>) {
    const resolved = await resolveEmployee(input.idOrUserId);
    if (!resolved) {
      throw new Error(
        "Employee not found. Use searchEmployees to find the correct employee ID, employee code, or email."
      );
    }

    const e = await getEmployee(actor, resolved.id);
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
  description:
    "Update employee details (designation, department name/ID, phone, dateOfBirth). Requires explicit confirmation.",
  schema: manageEmployeeInputSchema,
  requiresConfirmation: true,
  async preflight(actor: ToolActor, input: z.infer<typeof manageEmployeeInputSchema>) {
    const resolved = await resolveEmployee(input.employeeId);
    if (!resolved) {
      throw new Error("Employee not found. Use searchEmployees to find the correct employeeId.");
    }
    input.employeeId = resolved.id;

    const emp = await prisma.employee.findUnique({
      where: { id: input.employeeId },
      include: { user: true, department: true },
    });

    if (!emp) {
      throw new Error("Employee not found. Use searchEmployees to find the correct employeeId.");
    }

    let newDepartmentName: string | null = null;
    if (input.departmentId) {
      const dept = await resolveDepartment(input.departmentId);
      if (!dept) {
        throw new Error("Department not found. Verify the department name or departmentId before updating.");
      }
      input.departmentId = dept.id;
      newDepartmentName = dept.name;
    }

    return {
      summary: `Update employee profile for ${emp.user.name} (${emp.employeeCode})`,
      details: {
        employeeId: emp.id,
        name: emp.user.name,
        currentDesignation: emp.designation,
        newDesignation: input.designation ?? "Unchanged",
        currentDepartment: emp.department?.name ?? "None",
        newDepartment: newDepartmentName ?? (input.departmentId === null ? "None" : "Unchanged"),
        newPhone: input.phone ?? "Unchanged",
        newDateOfBirth: input.dateOfBirth ?? "Unchanged",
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
  description:
    "Promote or demote an employee (between EMPLOYEE and MANAGER) by user ID, employee ID, employee code, or email. Requires explicit confirmation.",
  schema: assignEmployeeRoleInputSchema,
  requiresConfirmation: true,
  async preflight(actor: ToolActor, input: z.infer<typeof assignEmployeeRoleInputSchema>) {
    const targetUser = await resolveUser(input.targetUserId);
    if (!targetUser) {
      throw new Error("User not found. Use searchEmployees to find the correct targetUserId.");
    }
    input.targetUserId = targetUser.id;

    if (input.targetUserId === actor.id) {
      throw new Error("You cannot change your own role");
    }

    const user = await prisma.user.findUnique({ where: { id: input.targetUserId } });
    if (!user) {
      throw new Error("User not found. Use searchEmployees to find the correct targetUserId.");
    }

    if (user.role !== Role.EMPLOYEE && user.role !== Role.MANAGER) {
      throw new Error("Only EMPLOYEE and MANAGER roles can be changed with this tool");
    }

    if (user.role === input.newRole) {
      throw new Error(`This user already has the ${input.newRole} role`);
    }

    return {
      summary: `Change role of ${user.name} (${user.email}) from ${user.role} to ${input.newRole}`,
      details: {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        currentRole: user.role,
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
  description:
    "Create, update, or toggle leave policy categories and annual day entitlements by leave type name or ID. Requires explicit confirmation.",
  schema: manageLeavePolicyInputSchema,
  requiresConfirmation: true,
  async preflight(actor: ToolActor, input: z.infer<typeof manageLeavePolicyInputSchema>) {
    if (actor.role !== Role.SYSTEM_ADMIN) {
      throw new Error("Only system administrators can manage leave policies");
    }

    if (input.action === "CREATE") {
      if (!input.name || input.defaultDaysPerYear === undefined) {
        throw new Error("Name and defaultDaysPerYear are required to create a leave policy");
      }
      return {
        summary: `Create leave policy "${input.name.trim()}" with ${input.defaultDaysPerYear} days/year`,
        details: {
          action: input.action,
          name: input.name.trim(),
          defaultDaysPerYear: input.defaultDaysPerYear,
          halfDaySupported: input.halfDaySupported ?? false,
          requiresNote: input.requiresNote ?? false,
          isActive: input.isActive ?? true,
        },
      };
    }

    if (!input.leaveTypeId) {
      throw new Error(`leaveTypeId is required for ${input.action}`);
    }

    const existing = await resolveLeaveType(input.leaveTypeId);
    if (!existing) {
      throw new Error("Leave type not found. Verify the leave type name or leaveTypeId before proceeding.");
    }
    input.leaveTypeId = existing.id;

    if (input.action === "TOGGLE_ACTIVE") {
      return {
        summary: `${existing.isActive ? "Deactivate" : "Activate"} leave policy "${existing.name}"`,
        details: {
          action: input.action,
          leaveTypeId: existing.id,
          name: existing.name,
          currentIsActive: existing.isActive,
          newIsActive: !existing.isActive,
        },
      };
    }

    return {
      summary: `Update leave policy "${existing.name}"`,
      details: {
        action: input.action,
        leaveTypeId: existing.id,
        currentName: existing.name,
        newName: input.name ?? "Unchanged",
        currentDaysPerYear: existing.defaultDaysPerYear.toNumber(),
        newDaysPerYear: input.defaultDaysPerYear ?? "Unchanged",
        halfDaySupported: input.halfDaySupported ?? "Unchanged",
        requiresNote: input.requiresNote ?? "Unchanged",
        isActive: input.isActive ?? "Unchanged",
      },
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
  description: "View organization-wide leave requests by status (defaults to pending review). Use this to inspect the approval queue and collect exact leaveRequestIds.",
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
  async preflight(actor: ToolActor, input: z.infer<typeof decideLeaveRequestsInputSchema>) {
    if (actor.role !== Role.SYSTEM_ADMIN) {
      throw new Error("Only system administrators can perform bulk leave decisions via this tool");
    }

    const reqs = await prisma.leaveRequest.findMany({
      where: { id: { in: input.leaveRequestIds } },
      include: {
        employee: { include: { user: true } },
        leaveType: true,
      },
    });

    const foundIds = new Set(reqs.map((r) => r.id));
    const missingIds = input.leaveRequestIds.filter((id) => !foundIds.has(id));
    if (missingIds.length > 0) {
      throw new Error(
        `Some leave requests were not found: ${missingIds.join(", ")}. Refresh the queue with getTodayLeaveRequests.`
      );
    }

    const notPending = reqs.filter((r) => r.status !== LeaveRequestStatus.PENDING);
    if (notPending.length > 0) {
      const example = notPending[0];
      throw new Error(
        `${notPending.length} of the selected request(s) are no longer pending (e.g. ${example.employee.user.name}: ${example.status.toLowerCase()}). Refresh the queue and retry.`
      );
    }

    return {
      summary: `${input.decision === "APPROVE" ? "Approve" : "Reject"} ${reqs.length} leave request(s)`,
      details: {
        decision: input.decision,
        count: reqs.length,
        comment: input.comment || "Admin bulk decision",
        requests: reqs.map((r) => ({
          id: r.id,
          employee: r.employee.user.name,
          employeeCode: r.employee.employeeCode,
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
    const targetDateOnly = input.date ? parseOrgDateOnly(input.date) : undefined;
    const records = await getTeamAttendance(actor, targetDateOnly);
    return {
      date: (targetDateOnly ?? getOrgDateTime().dateOnly).toISOString().split("T")[0],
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
  description:
    "Manage documents by ID or title: grant permission, revoke permission, soft-delete, or reindex into Pinecone. Requires explicit confirmation.",
  schema: manageCompanyDocumentsInputSchema,
  requiresConfirmation: true,
  async preflight(actor: ToolActor, input: z.infer<typeof manageCompanyDocumentsInputSchema>) {
    if (actor.role !== Role.SYSTEM_ADMIN) {
      throw new Error("Only system administrators can manage company documents via this tool");
    }

    const doc = await resolveDocument(input.documentId);
    if (!doc) {
      throw new Error(
        "Document not found. Use searchCompanyDocuments to find the correct documentId or title."
      );
    }
    input.documentId = doc.id;

    let targetUser: { name: string; email: string } | null = null;
    if (input.action === "GRANT_PERMISSION" || input.action === "REVOKE_PERMISSION") {
      if (!input.targetUserId) {
        throw new Error(`targetUserId is required for ${input.action}`);
      }
      const resolvedTarget = await resolveUser(input.targetUserId);
      if (!resolvedTarget) {
        throw new Error("Target user not found. Verify the targetUserId or email before proceeding.");
      }
      input.targetUserId = resolvedTarget.id;
      targetUser = { name: resolvedTarget.name, email: resolvedTarget.email };
    }

    return {
      summary: `Perform ${input.action} on document "${doc.title}"${targetUser ? ` for ${targetUser.name} (${targetUser.email})` : ""}`,
      details: {
        action: input.action,
        documentId: doc.id,
        documentTitle: doc.title,
        targetUserName: targetUser?.name ?? null,
        targetUserEmail: targetUser?.email ?? null,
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
