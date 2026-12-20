import "server-only";
import { Role } from "@prisma/client";
import { z } from "zod";
import {
  getCurrentDateTimeTool,
  getMyProfileTool,
  getMyLeaveBalanceTool,
  getMyLeaveRequestsTool,
  createLeaveRequestTool,
  cancelLeaveRequestTool,
  getMyAttendanceTool,
  checkInTool,
  checkOutTool,
  requestAttendanceCorrectionTool,
} from "./tools/employee";
import {
  getMyTeamTool,
  getTeamAttendanceTool,
  getTeamLeaveRequestsTool,
  findPendingLeaveRequestTool,
  approveLeaveRequestTool,
  rejectLeaveRequestTool,
  getTeamLeaveSummaryTool,
} from "./tools/manager";
import {
  searchEmployeesTool,
  getEmployeeDetailsTool,
  manageEmployeeTool,
  assignEmployeeRoleTool,
  manageLeavePolicyTool,
  getTodayLeaveRequestsTool,
  decideLeaveRequestsTool,
  getOrganizationAttendanceTool,
  manageCompanyDocumentsTool,
} from "./tools/admin";
import { searchCompanyDocumentsTool } from "./tools/rag";

export interface ToolPreflightResult {
  summary: string;
  details: Record<string, unknown>;
}

export interface ToolDefinition<T = any> {
  name: string;
  description: string;
  schema: z.ZodType<T>;
  requiresConfirmation: boolean;
  preflight?: (actor: any, input: T) => Promise<ToolPreflightResult>;
  execute: (actor: any, input: T) => Promise<any>;
}

export const ALL_TOOLS: Record<string, ToolDefinition> = {
  // Employee tools
  getCurrentDateTime: getCurrentDateTimeTool,
  getMyProfile: getMyProfileTool,
  getMyLeaveBalance: getMyLeaveBalanceTool,
  getMyLeaveRequests: getMyLeaveRequestsTool,
  createLeaveRequest: createLeaveRequestTool,
  cancelLeaveRequest: cancelLeaveRequestTool,
  getMyAttendance: getMyAttendanceTool,
  checkIn: checkInTool,
  checkOut: checkOutTool,
  requestAttendanceCorrection: requestAttendanceCorrectionTool,
  searchCompanyDocuments: searchCompanyDocumentsTool,

  // Manager tools
  getMyTeam: getMyTeamTool,
  getTeamAttendance: getTeamAttendanceTool,
  getTeamLeaveRequests: getTeamLeaveRequestsTool,
  findPendingLeaveRequest: findPendingLeaveRequestTool,
  approveLeaveRequest: approveLeaveRequestTool,
  rejectLeaveRequest: rejectLeaveRequestTool,
  getTeamLeaveSummary: getTeamLeaveSummaryTool,

  // Admin tools
  searchEmployees: searchEmployeesTool,
  getEmployeeDetails: getEmployeeDetailsTool,
  manageEmployee: manageEmployeeTool,
  assignEmployeeRole: assignEmployeeRoleTool,
  manageLeavePolicy: manageLeavePolicyTool,
  getTodayLeaveRequests: getTodayLeaveRequestsTool,
  decideLeaveRequests: decideLeaveRequestsTool,
  getOrganizationAttendance: getOrganizationAttendanceTool,
  manageCompanyDocuments: manageCompanyDocumentsTool,
};

const EMPLOYEE_TOOL_NAMES = [
  "getCurrentDateTime",
  "getMyProfile",
  "getMyLeaveBalance",
  "getMyLeaveRequests",
  "createLeaveRequest",
  "cancelLeaveRequest",
  "getMyAttendance",
  "checkIn",
  "checkOut",
  "requestAttendanceCorrection",
  "searchCompanyDocuments",
];

const MANAGER_TOOL_NAMES = [
  ...EMPLOYEE_TOOL_NAMES,
  "getMyTeam",
  "getTeamAttendance",
  "getTeamLeaveRequests",
  "findPendingLeaveRequest",
  "approveLeaveRequest",
  "rejectLeaveRequest",
  "getTeamLeaveSummary",
];

const ADMIN_TOOL_NAMES = [
  ...EMPLOYEE_TOOL_NAMES,
  "getMyTeam",
  "getTeamAttendance",
  "getTeamLeaveRequests",
  "findPendingLeaveRequest",
  "approveLeaveRequest",
  "rejectLeaveRequest",
  "getTeamLeaveSummary",
  "searchEmployees",
  "getEmployeeDetails",
  "manageEmployee",
  "assignEmployeeRole",
  "manageLeavePolicy",
  "getTodayLeaveRequests",
  "decideLeaveRequests",
  "getOrganizationAttendance",
  "manageCompanyDocuments",
];

/**
 * Returns permitted tool definitions strictly based on the server-authenticated role.
 */
export function getToolsForRole(role: Role): ToolDefinition[] {
  let toolNames: string[];

  switch (role) {
    case Role.SYSTEM_ADMIN:
      toolNames = ADMIN_TOOL_NAMES;
      break;
    case Role.MANAGER:
      toolNames = MANAGER_TOOL_NAMES;
      break;
    case Role.EMPLOYEE:
    default:
      toolNames = EMPLOYEE_TOOL_NAMES;
      break;
  }

  return toolNames.map((name) => ALL_TOOLS[name]).filter(Boolean);
}

/**
 * Validates whether a specific role is permitted to execute a given tool.
 */
export function isToolAllowedForRole(toolName: string, role: Role): boolean {
  const allowedTools = getToolsForRole(role);
  return allowedTools.some((t) => t.name === toolName);
}

/**
 * Retrieves a tool definition by name.
 */
export function getToolByName(toolName: string): ToolDefinition | undefined {
  const tool = ALL_TOOLS[toolName];
  return tool?.name === toolName ? tool : undefined;
}

export function validateToolRegistry(): string[] {
  const errors: string[] = [];
  const names = new Set<string>();

  for (const [key, tool] of Object.entries(ALL_TOOLS)) {
    if (key !== tool.name) errors.push(`Registry key '${key}' does not match '${tool.name}'`);
    if (names.has(tool.name)) errors.push(`Duplicate tool name '${tool.name}'`);
    names.add(tool.name);
    if (!tool.schema || typeof tool.schema.safeParse !== "function") errors.push(`Tool '${tool.name}' has no valid schema`);
    if (typeof tool.execute !== "function") errors.push(`Tool '${tool.name}' has no execute function`);
    if (tool.requiresConfirmation && typeof tool.preflight !== "function") errors.push(`Tool '${tool.name}' has no preflight function`);
  }

  for (const [role, namesForRole] of [["EMPLOYEE", EMPLOYEE_TOOL_NAMES], ["MANAGER", MANAGER_TOOL_NAMES], ["SYSTEM_ADMIN", ADMIN_TOOL_NAMES]] as const) {
    for (const name of namesForRole) {
      if (!ALL_TOOLS[name]) errors.push(`${role} references missing tool '${name}'`);
    }
  }

  return errors;
}
