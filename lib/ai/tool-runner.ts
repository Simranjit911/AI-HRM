import "server-only";
import { AuditOrigin, ToolStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAudit } from "@/lib/services/audit-service";
import { getToolByName, isToolAllowedForRole } from "./tool-registry";
import type { ToolActor } from "./tools/rag";

export interface ToolRunOptions {
  conversationId?: string;
  messageId?: string;
  skipConfirmation?: boolean;
  executionId?: string;
}

export interface ToolRunResult {
  executionId?: string;
  toolName: string;
  status: "SUCCESS" | "FAILED" | "DENIED" | "CONFIRMATION_REQUIRED";
  summary?: string;
  output?: unknown;
  error?: string;
  payload?: unknown;
}

/**
 * Validates, authorizes, executes, and records a tool execution.
 * Enforces two-phase confirmation for mutating actions.
 */
export async function runTool(
  actor: ToolActor,
  toolName: string,
  rawInput: unknown,
  options: ToolRunOptions = {}
): Promise<ToolRunResult> {
  const start = Date.now();

  // 1. Role verification
  if (!isToolAllowedForRole(toolName, actor.role)) {
    const deniedExecution = await prisma.toolExecution.create({
      data: {
        ...(options.executionId ? { id: options.executionId } : {}),
        conversationId: options.conversationId,
        messageId: options.messageId,
        userId: actor.id,
        toolName,
        input: (rawInput ?? {}) as any,
        status: ToolStatus.DENIED,
        errorMessage: "Tool access is not permitted for your authenticated role",
        durationMs: Date.now() - start,
      },
    });

    return {
      executionId: deniedExecution.id,
      toolName,
      status: "DENIED",
      error: "Permission denied: You do not have permission to execute this tool.",
    };
  }

  // 2. Tool definition lookup
  const toolDef = getToolByName(toolName);
  if (!toolDef) {
    const failedExecution = await prisma.toolExecution.create({
      data: {
        ...(options.executionId ? { id: options.executionId } : {}),
        conversationId: options.conversationId,
        messageId: options.messageId,
        userId: actor.id,
        toolName,
        input: (rawInput ?? {}) as any,
        status: ToolStatus.FAILED,
        errorMessage: `Tool '${toolName}' is not recognized`,
        durationMs: Date.now() - start,
      },
    });

    return {
      executionId: failedExecution.id,
      toolName,
      status: "FAILED",
      error: `Tool '${toolName}' not found`,
    };
  }

  // 3. Schema input validation
  const parsed = toolDef.schema.safeParse(rawInput ?? {});
  if (!parsed.success) {
    const errorDetails = parsed.error.issues.map((i) => i.message).join(", ");
    const failedExecution = await prisma.toolExecution.create({
      data: {
        ...(options.executionId ? { id: options.executionId } : {}),
        conversationId: options.conversationId,
        messageId: options.messageId,
        userId: actor.id,
        toolName,
        input: (rawInput ?? {}) as any,
        status: ToolStatus.FAILED,
        errorMessage: `Validation failed: ${errorDetails}`,
        durationMs: Date.now() - start,
      },
    });

    return {
      executionId: failedExecution.id,
      toolName,
      status: "FAILED",
      error: `Invalid input: ${errorDetails}`,
    };
  }

  // 4. Two-phase confirmation: Prepare Phase A
  if (toolDef.requiresConfirmation && !options.skipConfirmation) {
    let summaryData = {
      summary: `Execute action: ${toolName}`,
      details: parsed.data as Record<string, unknown>,
    };

    if (toolDef.summarizeForConfirmation) {
      try {
        summaryData = await toolDef.summarizeForConfirmation(actor, parsed.data);
      } catch (sumErr) {
        console.error(`Error generating confirmation summary for ${toolName}:`, sumErr);
      }
    }

    const confirmationPayload = {
      toolName,
      summary: summaryData.summary,
      details: summaryData.details,
    };

    const pendingExecution = await prisma.toolExecution.create({
      data: {
        ...(options.executionId ? { id: options.executionId } : {}),
        conversationId: options.conversationId,
        messageId: options.messageId,
        userId: actor.id,
        toolName,
        input: parsed.data as any,
        output: confirmationPayload as any,
        status: ToolStatus.CONFIRMATION_REQUIRED,
        durationMs: Date.now() - start,
      },
    });

    return {
      executionId: pendingExecution.id,
      toolName,
      status: "CONFIRMATION_REQUIRED",
      summary: summaryData.summary,
      payload: confirmationPayload,
    };
  }

  // 5. Direct Execution (Non-mutating tools)
  try {
    const output = await toolDef.execute(actor, parsed.data);
    const durationMs = Date.now() - start;

    const successExecution = await prisma.toolExecution.create({
      data: {
        ...(options.executionId ? { id: options.executionId } : {}),
        conversationId: options.conversationId,
        messageId: options.messageId,
        userId: actor.id,
        toolName,
        input: parsed.data as any,
        output: output as any,
        status: ToolStatus.SUCCESS,
        durationMs,
      },
    });

    return {
      executionId: successExecution.id,
      toolName,
      status: "SUCCESS",
      output,
      summary: formatSummary(toolName, output),
    };
  } catch (err: unknown) {
    const durationMs = Date.now() - start;
    const msg = err instanceof Error ? err.message : "Service execution error";
    const isDenied = msg.toLowerCase().includes("permission") || msg.toLowerCase().includes("forbidden") || msg.toLowerCase().includes("denied");

    const failedExecution = await prisma.toolExecution.create({
      data: {
        ...(options.executionId ? { id: options.executionId } : {}),
        conversationId: options.conversationId,
        messageId: options.messageId,
        userId: actor.id,
        toolName,
        input: parsed.data as any,
        status: isDenied ? ToolStatus.DENIED : ToolStatus.FAILED,
        errorMessage: msg,
        durationMs,
      },
    });

    return {
      executionId: failedExecution.id,
      toolName,
      status: isDenied ? "DENIED" : "FAILED",
      error: msg,
    };
  }
}

/**
 * Phase B: Executes a previously validated operation that was pending explicit user confirmation.
 */
export async function executeConfirmedOperation(
  actor: ToolActor,
  executionId: string,
  action: "approve" | "deny" = "approve"
): Promise<{ success: boolean; status: "SUCCESS" | "FAILED" | "DENIED"; toolName: string; output?: unknown; error?: string }> {
  const start = Date.now();

  const execution = await prisma.toolExecution.findUnique({
    where: { id: executionId },
  });

  if (!execution) {
    throw new Error("Confirmation request not found");
  }

  if (execution.userId !== actor.id) {
    throw new Error("Forbidden: You do not have permission to confirm this operation");
  }

  if (execution.status !== ToolStatus.CONFIRMATION_REQUIRED) {
    throw new Error(`Conflict: This operation is ${execution.status} and cannot be confirmed`);
  }

  // Handle explicit cancellation / denial by user
  if (action === "deny") {
    const durationMs = Date.now() - start;
    await prisma.toolExecution.update({
      where: { id: executionId },
      data: {
        status: ToolStatus.DENIED,
        errorMessage: "Cancelled by user",
        durationMs,
      },
    });

    return {
      success: true,
      status: "DENIED",
      toolName: execution.toolName,
      output: { message: "Action cancelled by user" },
    };
  }

  if (!isToolAllowedForRole(execution.toolName, actor.role)) {
    await prisma.toolExecution.update({
      where: { id: executionId },
      data: {
        status: ToolStatus.DENIED,
        errorMessage: "Role no longer permitted to confirm this operation",
      },
    });
    return {
      success: false,
      status: "DENIED",
      toolName: execution.toolName,
      error: "Permission denied",
    };
  }

  const toolDef = getToolByName(execution.toolName);
  if (!toolDef) {
    await prisma.toolExecution.update({
      where: { id: executionId },
      data: {
        status: ToolStatus.FAILED,
        errorMessage: "Tool definition not found",
      },
    });
    return {
      success: false,
      status: "FAILED",
      toolName: execution.toolName,
      error: "Tool definition not found",
    };
  }

  try {
    const rawOutput = await toolDef.execute(actor, execution.input as any);
    const durationMs = Date.now() - start;

    // Check if the service returned a failure ActionResult
    if (
      typeof rawOutput === "object" &&
      rawOutput !== null &&
      "success" in rawOutput &&
      (rawOutput as any).success === false
    ) {
      const serviceError = (rawOutput as any).error?.message || "Operation failed in service layer";
      await prisma.toolExecution.update({
        where: { id: executionId },
        data: {
          status: ToolStatus.FAILED,
          errorMessage: serviceError,
          durationMs,
        },
      });

      return {
        success: false,
        status: "FAILED",
        toolName: execution.toolName,
        error: serviceError,
      };
    }

    await prisma.toolExecution.update({
      where: { id: executionId },
      data: {
        status: ToolStatus.SUCCESS,
        output: rawOutput as any,
        durationMs,
      },
    });

    // Record audit with origin = AI
    await recordAudit({
      actorUserId: actor.id,
      action: `ai.${execution.toolName}`,
      resourceType: "ToolExecution",
      resourceId: execution.id,
      changes: {
        input: execution.input,
        output: rawOutput,
      },
      origin: AuditOrigin.AI,
    });

    return {
      success: true,
      status: "SUCCESS",
      toolName: execution.toolName,
      output: rawOutput,
    };
  } catch (err: unknown) {
    const durationMs = Date.now() - start;
    const msg = err instanceof Error ? err.message : "Service error during confirmed operation";
    const isDenied = msg.toLowerCase().includes("permission") || msg.toLowerCase().includes("forbidden");

    await prisma.toolExecution.update({
      where: { id: executionId },
      data: {
        status: isDenied ? ToolStatus.DENIED : ToolStatus.FAILED,
        errorMessage: msg,
        durationMs,
      },
    });

    return {
      success: false,
      status: isDenied ? "DENIED" : "FAILED",
      toolName: execution.toolName,
      error: msg,
    };
  }
}


function formatSummary(toolName: string, output: any): string {
  if (toolName === "checkIn") return output?.message || "Checked in successfully";
  if (toolName === "checkOut") return output?.message || "Checked out successfully";
  if (toolName === "searchCompanyDocuments") return `Found ${output?.resultsCount || 0} matching document excerpts`;
  if (toolName === "getMyLeaveBalance") return `Leave balances retrieved (${output?.balances?.length || 0} categories)`;
  if (toolName === "getMyProfile") return `Employee profile retrieved for ${output?.name || "user"}`;
  if (toolName === "getMyTeam") return `Team headcount: ${output?.headcount || 0}`;
  if (toolName === "getTeamAttendance") return `Team attendance retrieved (${output?.totalRecords || 0} records)`;
  if (toolName === "searchEmployees") return `Found ${output?.total || 0} employees`;
  return `Tool ${toolName} completed successfully`;
}
