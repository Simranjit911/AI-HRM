"use client";

import {
  CheckCircle2,
  AlertCircle,
  ShieldAlert,
  Loader2,
} from "lucide-react";
import {
  Trace,
  TraceLine,
  TraceIcon,
  TraceTitle,
  TraceCollapsible,
  TraceCollapsibleTrigger,
  TraceCollapsibleContent,
} from "@/components/ui/trace";

export interface ToolStatusState {
  executionId: string;
  toolName: string;
  status: "running" | "SUCCESS" | "FAILED" | "DENIED" | "CONFIRMATION_REQUIRED";
  summary?: string;
  input?: Record<string, unknown>;
}

function getRunningLabel(name: string): string {
  switch (name) {
    case "searchCompanyDocuments":
      return "Searching company policy documents…";
    case "getMyLeaveBalance":
      return "Checking available leave balances…";
    case "getMyLeaveRequests":
      return "Fetching personal leave requests…";
    case "getMyProfile":
      return "Retrieving employee profile details…";
    case "getMyAttendance":
      return "Loading attendance history…";
    case "checkIn":
      return "Recording attendance check-in…";
    case "checkOut":
      return "Recording attendance check-out…";
    case "getMyTeam":
      return "Fetching direct reports and team details…";
    case "getTeamAttendance":
      return "Checking team attendance for today…";
    case "getTeamLeaveRequests":
      return "Retrieving pending team leave requests…";
    case "getTeamLeaveSummary":
      return "Analyzing team leave calendar…";
    case "searchEmployees":
      return "Searching organization employee directory…";
    case "getEmployeeDetails":
      return "Retrieving employee details…";
    case "getTodayLeaveRequests":
      return "Loading organization leave queue…";
    case "getOrganizationAttendance":
      return "Loading organization attendance…";
    default:
      return `Executing ${name}…`;
  }
}

export function ToolTraceItem({ tool }: { tool: ToolStatusState }) {
  if (tool.status === "CONFIRMATION_REQUIRED") {
    return null; // Handled separately by ConfirmationCard
  }

  const isRunning = tool.status === "running";
  const isSuccess = tool.status === "SUCCESS";
  const isDenied = tool.status === "DENIED";
  const isFailed = tool.status === "FAILED";

  if (isRunning) {
    return (
      <Trace className="my-1">
        <TraceLine status="running">
          <TraceIcon className="text-primary">
            <Loader2 className="size-3.5 animate-spin" />
          </TraceIcon>
          <TraceTitle className="font-mono text-xs">{getRunningLabel(tool.toolName)}</TraceTitle>
        </TraceLine>
      </Trace>
    );
  }

  if (isSuccess) {
    return (
      <Trace className="my-1">
        <TraceCollapsible defaultOpen={false}>
          <TraceCollapsibleTrigger>
            <TraceLine>
              <TraceIcon className="text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-3.5" />
              </TraceIcon>
              <TraceTitle className="font-mono text-xs">Ran {tool.toolName}</TraceTitle>
            </TraceLine>
          </TraceCollapsibleTrigger>
          <TraceCollapsibleContent>
            <div className="rounded-md border border-border/40 bg-muted/40 p-2.5 font-mono text-[11px] leading-relaxed text-foreground whitespace-pre-wrap break-words">
              {tool.summary || "Completed successfully"}
            </div>
          </TraceCollapsibleContent>
        </TraceCollapsible>
      </Trace>
    );
  }

  if (isDenied) {
    return (
      <Trace className="my-1">
        <TraceCollapsible defaultOpen={false}>
          <TraceCollapsibleTrigger>
            <TraceLine>
              <TraceIcon className="text-amber-600 dark:text-amber-400">
                <ShieldAlert className="size-3.5" />
              </TraceIcon>
              <TraceTitle className="font-mono text-xs text-amber-700 dark:text-amber-300">
                Denied {tool.toolName}
              </TraceTitle>
            </TraceLine>
          </TraceCollapsibleTrigger>
          <TraceCollapsibleContent>
            <div className="rounded-md border border-amber-500/20 bg-amber-500/10 p-2.5 font-mono text-[11px] leading-relaxed text-amber-700 dark:text-amber-300 whitespace-pre-wrap break-words">
              {tool.summary || "Operation denied by user or policy"}
            </div>
          </TraceCollapsibleContent>
        </TraceCollapsible>
      </Trace>
    );
  }

  if (isFailed) {
    return (
      <Trace className="my-1">
        <TraceCollapsible defaultOpen={true}>
          <TraceCollapsibleTrigger>
            <TraceLine status="error">
              <TraceIcon className="text-destructive">
                <AlertCircle className="size-3.5" />
              </TraceIcon>
              <TraceTitle className="font-mono text-xs text-destructive">
                Failed {tool.toolName}
              </TraceTitle>
            </TraceLine>
          </TraceCollapsibleTrigger>
          <TraceCollapsibleContent>
            <div className="rounded-md border border-destructive/20 bg-destructive/10 p-2.5 font-mono text-[11px] leading-relaxed text-destructive whitespace-pre-wrap break-words">
              {tool.summary || "Tool execution failed"}
            </div>
          </TraceCollapsibleContent>
        </TraceCollapsible>
      </Trace>
    );
  }

  return null;
}

// Keep export alias for backward compatibility
export const ToolStatusChip = ToolTraceItem;
