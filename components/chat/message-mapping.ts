import type { UiChatMessage } from "./chat-messages";
import type { ToolStatusState } from "./tool-status-chip";
import type { ConfirmationPayload } from "./confirmation-card";
import type { CitationItem } from "./citation-pill";

export interface RawChatMessageRow {
  id: string;
  role: "USER" | "ASSISTANT" | "SYSTEM" | string;
  content: string;
  createdAt?: string | Date;
  sources?: CitationItem[] | null;
}

export interface RawToolExecutionRow {
  id: string;
  messageId?: string | null;
  toolName: string;
  status: "SUCCESS" | "FAILED" | "DENIED" | "CONFIRMATION_REQUIRED" | string;
  output?: {
    summary?: string;
    message?: string;
    details?: Record<string, unknown>;
  } | null;
  input?: Record<string, unknown> | null;
}

/**
 * Maps persisted conversation rows into UI chat messages.
 * Tool executions and confirmations are attached strictly to the assistant message
 * that owns them (by messageId); user messages never render tool state.
 */
export function mapToUiMessages(
  rawMessages: RawChatMessageRow[],
  executions: RawToolExecutionRow[]
): UiChatMessage[] {
  const executionsByMessageId = new Map<string, RawToolExecutionRow[]>();
  for (const execution of executions) {
    if (!execution.messageId) continue;
    const existing = executionsByMessageId.get(execution.messageId);
    if (existing) existing.push(execution);
    else executionsByMessageId.set(execution.messageId, [execution]);
  }

  return rawMessages.map((m) => {
    const isUser = m.role === "USER";

    const relatedExecutions = isUser
      ? []
      : executionsByMessageId.get(m.id) || [];

    const tools: ToolStatusState[] = relatedExecutions
      .filter((e) => e.status !== "CONFIRMATION_REQUIRED")
      .map((e) => ({
        executionId: e.id,
        toolName: e.toolName,
        status: e.status as ToolStatusState["status"],
        summary:
          e.output?.summary ||
          e.output?.message ||
          `${e.toolName} ${String(e.status).toLowerCase()}`,
      }));

    const confirmations: ConfirmationPayload[] = relatedExecutions
      .filter((e) => e.status === "CONFIRMATION_REQUIRED")
      .map((e) => ({
        executionId: e.id,
        toolName: e.toolName,
        summary: e.output?.summary || `Confirm ${e.toolName}`,
        details: e.output?.details || e.input || undefined,
      }));

    return {
      id: m.id,
      role: m.role as UiChatMessage["role"],
      content: m.content,
      createdAt: m.createdAt,
      sources: m.sources || undefined,
      tools: tools.length > 0 ? tools : undefined,
      confirmations: confirmations.length > 0 ? confirmations : undefined,
    };
  });
}
