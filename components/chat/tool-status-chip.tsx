"use client";

import { CheckCircle2, AlertCircle, ShieldAlert, Loader2 } from "lucide-react";
import { cn } from "cn";

export interface ToolStatusState {
  executionId: string;
  toolName: string;
  status: "running" | "SUCCESS" | "FAILED" | "DENIED" | "CONFIRMATION_REQUIRED";
  summary?: string;
}

function getFriendlyToolName(name: string): string {
  switch (name) {
    case "searchCompanyDocuments":
      return "Searching company documents…";
    case "getMyLeaveBalance":
      return "Checking leave balances…";
    case "getMyLeaveRequests":
      return "Fetching leave requests…";
    case "getMyProfile":
      return "Retrieving profile details…";
    case "getMyAttendance":
      return "Checking attendance history…";
    case "checkIn":
      return "Recording attendance check-in…";
    case "checkOut":
      return "Recording attendance check-out…";
    case "getMyTeam":
      return "Fetching direct reports…";
    case "getTeamAttendance":
      return "Loading team attendance…";
    case "getTeamLeaveRequests":
      return "Fetching team leave requests…";
    case "getTeamLeaveSummary":
      return "Analyzing team leave calendar…";
    case "searchEmployees":
      return "Searching employee directory…";
    case "getEmployeeDetails":
      return "Retrieving employee details…";
    case "getTodayLeaveRequests":
      return "Retrieving organization leave queue…";
    case "getOrganizationAttendance":
      return "Loading organization attendance…";
    default:
      return `Executing ${name}…`;
  }
}

export function ToolStatusChip({ tool }: { tool: ToolStatusState }) {
  if (tool.status === "CONFIRMATION_REQUIRED") {
    return null; // Handled separately by ConfirmationCard
  }

  const isRunning = tool.status === "running";
  const isSuccess = tool.status === "SUCCESS";
  const isDenied = tool.status === "DENIED";
  const isFailed = tool.status === "FAILED";

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-all animate-in fade-in-50",
        isRunning && "border-primary/20 bg-primary/5 text-primary",
        isSuccess && "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
        isDenied && "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
        isFailed && "border-destructive/30 bg-destructive/10 text-destructive"
      )}
    >
      {isRunning && <Loader2 className="size-3.5 animate-spin" />}
      {isSuccess && <CheckCircle2 className="size-3.5 shrink-0" />}
      {isDenied && <ShieldAlert className="size-3.5 shrink-0" />}
      {isFailed && <AlertCircle className="size-3.5 shrink-0" />}

      <span className="truncate max-w-[280px]">
        {isRunning ? getFriendlyToolName(tool.toolName) : tool.summary || tool.toolName}
      </span>
    </div>
  );
}
