import { z } from "zod";
import { HalfDay, Role } from "@prisma/client";

export const chatRequestSchema = z
  .object({
    conversationId: z.string().cuid().optional(),
    message: z
      .string()
      .trim()
      .min(1, "Message cannot be empty")
      .max(4000, "Message cannot exceed 4000 characters")
      .optional(),
    retry: z.boolean().optional(),
  })
  .refine((data) => data.retry === true || Boolean(data.message), {
    message: "Message cannot be empty",
    path: ["message"],
  })
  .refine((data) => data.retry !== true || Boolean(data.conversationId), {
    message: "conversationId is required when retrying a response",
    path: ["conversationId"],
  });

export const confirmRequestSchema = z.object({
  executionId: z.string().min(1, "executionId is required"),
  action: z.enum(["approve", "deny"]).default("approve"),
});

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(60).optional(),
});

// Tool Input Schemas

export const createLeaveRequestInputSchema = z.object({
  leaveTypeId: z.string().min(1, "leaveTypeId or leave category name is required"),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "startDate must be YYYY-MM-DD"),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "endDate must be YYYY-MM-DD"),
  halfDay: z.nativeEnum(HalfDay).default(HalfDay.NONE),
  reason: z.string().max(500).optional(),
});

export const cancelLeaveRequestInputSchema = z.object({
  leaveRequestId: z.string().cuid("leaveRequestId must be a valid leave request ID"),
});

export const requestAttendanceCorrectionInputSchema = z.object({
  attendanceRecordId: z.string().cuid("attendanceRecordId must be a valid attendance record ID"),
  requestedCheckIn: z.string().optional(),
  requestedCheckOut: z.string().optional(),
  reason: z.string().min(5, "Reason must be at least 5 characters").max(500),
});

export const searchCompanyDocumentsInputSchema = z.object({
  query: z.string().min(1, "query is required"),
  k: z.number().int().min(1).max(10).default(5),
});

export const managerDecideLeaveInputSchema = z.object({
  leaveRequestId: z.string().cuid("leaveRequestId must be a valid leave request ID"),
  comment: z.string().max(500).optional(),
});

export const findPendingLeaveRequestInputSchema = z.object({
  employeeQuery: z
    .string()
    .trim()
    .min(2, "employeeQuery must be at least 2 characters")
    .max(120, "employeeQuery is too long"),
});

export const searchEmployeesInputSchema = z.object({
  search: z.string().optional(),
  departmentId: z.string().cuid().optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(50).default(10),
});

export const getEmployeeDetailsInputSchema = z.object({
  idOrUserId: z.string().cuid("idOrUserId must be a valid employee or user ID"),
});

export const manageEmployeeInputSchema = z.object({
  employeeId: z.string().cuid("employeeId must be a valid employee ID"),
  designation: z.string().optional(),
  departmentId: z.string().cuid().nullable().optional(),
  phone: z.string().optional(),
  dateOfBirth: z.string().optional(),
});

export const assignEmployeeRoleInputSchema = z.object({
  targetUserId: z.string().cuid("targetUserId must be a valid user ID"),
  newRole: z.enum([Role.EMPLOYEE, Role.MANAGER]),
});

export const manageLeavePolicyInputSchema = z.object({
  action: z.enum(["CREATE", "UPDATE", "TOGGLE_ACTIVE"]),
  leaveTypeId: z.string().cuid("leaveTypeId must be a valid leave type ID").optional(),
  name: z.string().optional(),
  defaultDaysPerYear: z.number().min(0).max(365).optional(),
  halfDaySupported: z.boolean().optional(),
  requiresNote: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const decideLeaveRequestsInputSchema = z.object({
  leaveRequestIds: z
    .array(z.string().cuid("Each leaveRequestId must be a valid leave request ID"))
    .min(1, "At least one leaveRequestId is required"),
  decision: z.enum(["APPROVE", "REJECT"]),
  comment: z.string().max(500).optional(),
});

export const manageCompanyDocumentsInputSchema = z.object({
  action: z.enum(["GRANT_PERMISSION", "REVOKE_PERMISSION", "SOFT_DELETE", "REINDEX"]),
  documentId: z.string().cuid("documentId must be a valid document ID"),
  targetUserId: z.string().cuid("targetUserId must be a valid user ID").optional(),
});
