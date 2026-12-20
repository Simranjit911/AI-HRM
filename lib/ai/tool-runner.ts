import "server-only";
import { AuditOrigin, ToolStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { safeDatabaseErrorMessage } from "@/lib/db/read-retry";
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

const CONFIRMATION_CLAIM_MARKER = "__AI_CONFIRMING__";

function isDenialMessage(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes("permission") ||
    lower.includes("forbidden") ||
    lower.includes("denied") ||
    lower.includes("not permitted") ||
    lower.includes("not allowed") ||
    lower.includes("not authorized")
  );
}

async function verifyActiveActor(actor: ToolActor): Promise<{ isActive: boolean; role: ToolActor["role"] } | null> {
  const current = await prisma.user.findUnique({
    where: { id: actor.id },
    select: { isActive: true, role: true },
  });
  if (!current || !current.isActive) {
    return null;
  }
  return current;
}

/**
 * Validates, authorizes, executes, and records a tool execution.
 * Enforces two-phase confirmation for mutating actions with pre-flight validation.
 */
export async function runTool(
  actor: ToolActor,
  toolName: string,
  rawInput: unknown,
  options: ToolRunOptions = {}
): Promise<ToolRunResult> {
  const start = Date.now();

  // 1. Active account + current DB role verification
  const currentActor = await verifyActiveActor(actor);
  if (!currentActor) {
    const deniedExecution = await prisma.toolExecution.create({
      data: {
        ...(options.executionId ? { id: options.executionId } : {}),
        conversationId: options.conversationId,
        messageId: options.messageId,
        userId: actor.id,
        toolName,
        input: (rawInput ?? {}) as any,
        status: ToolStatus.DENIED,
        errorMessage: "Account is inactive or no longer exists",
        durationMs: Date.now() - start,
      },
    });

    return {
      executionId: deniedExecution.id,
      toolName,
      status: "DENIED",
      error: "Your account is no longer active. Please contact your administrator.",
    };
  }

  const effectiveActor: ToolActor = { ...actor, role: currentActor.role };

  // 2. Role verification against the current DB role
  if (!isToolAllowedForRole(toolName, effectiveActor.role)) {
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

  // 3. Tool definition lookup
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

  // 4. Schema input validation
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

  // 5. Two-phase confirmation: Prepare Phase A with pre-flight validation
  if (toolDef.requiresConfirmation && !options.skipConfirmation) {
    let summaryData: { summary: string; details: Record<string, unknown> };
    try {
      summaryData = toolDef.preflight
        ? await toolDef.preflight(effectiveActor, parsed.data)
        : {
            summary: `Execute action: ${toolName}`,
            details: parsed.data as Record<string, unknown>,
          };
    } catch (preflightErr: unknown) {
      const msg = preflightErr instanceof Error ? preflightErr.message : "Pre-flight validation failed";
      const isDenied = isDenialMessage(msg);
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
          durationMs: Date.now() - start,
        },
      });

      return {
        executionId: failedExecution.id,
        toolName,
        status: isDenied ? "DENIED" : "FAILED",
        summary: msg,
        error: msg,
      };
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

  // 6. Direct Execution (Non-mutating tools)
  try {
    const output = await toolDef.execute(effectiveActor, parsed.data);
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
    const isDenied = isDenialMessage(msg);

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
      summary: msg,
      error: msg,
    };
  }
}

/**
 * Phase B: Executes a previously validated operation that was pending explicit user confirmation.
 * Uses an atomic claim so concurrent approvals can never double-execute the same operation,
 * and re-runs pre-flight validation against current database state before executing.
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

  // Active account verification against the database
  const currentActor = await verifyActiveActor(actor);
  if (!currentActor) {
    await prisma.toolExecution.updateMany({
      where: { id: executionId, status: ToolStatus.CONFIRMATION_REQUIRED, errorMessage: null },
      data: {
        status: ToolStatus.DENIED,
        errorMessage: "Your account is no longer active. Operation cancelled.",
        durationMs: Date.now() - start,
      },
    });
    return {
      success: false,
      status: "DENIED",
      toolName: execution.toolName,
      error: "Your account is no longer active.",
    };
  }

  const effectiveActor: ToolActor = { ...actor, role: currentActor.role };

  // Explicit cancellation / denial by user — atomic conditional update
  if (action === "deny") {
    const denied = await prisma.toolExecution.updateMany({
      where: {
        id: executionId,
        userId: actor.id,
        status: ToolStatus.CONFIRMATION_REQUIRED,
        errorMessage: null,
      },
      data: {
        status: ToolStatus.DENIED,
        errorMessage: "Cancelled by user",
        durationMs: Date.now() - start,
      },
    });

    if (denied.count === 0) {
      throw new Error("Conflict: This confirmation has already been resolved");
    }

    return {
      success: true,
      status: "DENIED",
      toolName: execution.toolName,
      output: { message: "Action cancelled by user" },
    };
  }

  // Atomic claim prevents double execution from concurrent approvals
  const claim = await prisma.toolExecution.updateMany({
    where: {
      id: executionId,
      userId: actor.id,
      status: ToolStatus.CONFIRMATION_REQUIRED,
      errorMessage: null,
    },
    data: {
      errorMessage: CONFIRMATION_CLAIM_MARKER,
      durationMs: -1,
    },
  });

  if (claim.count === 0) {
    throw new Error("Conflict: This confirmation is already being processed or has been decided");
  }

  if (!isToolAllowedForRole(execution.toolName, effectiveActor.role)) {
    await prisma.toolExecution.update({
      where: { id: executionId },
      data: {
        status: ToolStatus.DENIED,
        errorMessage: "Role no longer permitted to confirm this operation",
        durationMs: Date.now() - start,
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
        durationMs: Date.now() - start,
      },
    });
    return {
      success: false,
      status: "FAILED",
      toolName: execution.toolName,
      error: "Tool definition not found",
    };
  }

  // Re-run pre-flight validation against current database state before executing
  try {
    if (toolDef.preflight) {
      await toolDef.preflight(effectiveActor, execution.input as any);
    }
  } catch (preflightErr: unknown) {
    const msg = preflightErr instanceof Error ? preflightErr.message : "Pre-flight validation failed";
    const isDenied = isDenialMessage(msg);
    await prisma.toolExecution.update({
      where: { id: executionId },
      data: {
        status: isDenied ? ToolStatus.DENIED : ToolStatus.FAILED,
        errorMessage: msg,
        durationMs: Date.now() - start,
      },
    });

    return {
      success: false,
      status: isDenied ? "DENIED" : "FAILED",
      toolName: execution.toolName,
      error: safeDatabaseErrorMessage(msg),
    };
  }

  try {
    const rawOutput = await toolDef.execute(effectiveActor, execution.input as any);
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
        error: safeDatabaseErrorMessage(serviceError),
      };
    }

    await prisma.toolExecution.update({
      where: { id: executionId },
      data: {
        status: ToolStatus.SUCCESS,
        output: rawOutput as any,
        errorMessage: null,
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
    const isDenied = isDenialMessage(msg);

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
      error: safeDatabaseErrorMessage(msg),
    };
  }
}

function formatSummary(toolName: string, output: any): string {
  if (toolName === "getCurrentDateTime")
    return `Current date/time: ${output?.date || ""} ${output?.time || ""} (${output?.dayOfWeek || ""}, ${output?.timezone || "UTC"})`;
  if (toolName === "checkIn") return output?.message || "Checked in successfully";
  if (toolName === "checkOut") return output?.message || "Checked out successfully";
  if (toolName === "searchCompanyDocuments") return `Found ${output?.resultsCount || 0} matching document excerpts`;
  if (toolName === "getMyLeaveBalance") return `Leave balances retrieved (${output?.balances?.length || 0} categories)`;
  if (toolName === "getMyProfile") return `Employee profile retrieved for ${output?.name || "user"}`;
  if (toolName === "getMyTeam") return `Team headcount: ${output?.headcount || 0}`;
  if (toolName === "getTeamAttendance") return `Team attendance retrieved (${output?.totalRecords || 0} records)`;
  if (toolName === "searchEmployees") return `Found ${output?.total || 0} employees`;
  if (toolName === "findPendingLeaveRequest") return `Found ${output?.matchesCount || 0} matching pending leave request(s)`;
  return `Tool ${toolName} completed successfully`;
}
