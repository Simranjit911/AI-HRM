import "server-only";
import { Role } from "@prisma/client";
import { tool as createLangChainTool } from "@langchain/core/tools";
import {
  AIMessage,
  HumanMessage,
  SystemMessage,
  ToolMessage,
  type BaseMessage,
} from "@langchain/core/messages";
import { getChatModel } from "./provider";
import { getSystemPrompt } from "./prompts";
import { getToolsForRole } from "./tool-registry";
import { runTool } from "./tool-runner";
import {
  createAssistantMessage,
  updateAssistantMessage,
  type CitationSource,
} from "@/lib/services/chat-service";

export type ChatEvent =
  | {
      type: "meta";
      conversationId: string;
      messageId: string;
      userMessageId?: string;
      assistantMessageId?: string;
    }
  | {
      type: "token";
      value: string;
    }
  | {
      type: "tool_start";
      executionId: string;
      toolName: string;
    }
  | {
      type: "tool_end";
      executionId: string;
      status: "SUCCESS" | "FAILED" | "DENIED";
      summary: string;
    }
  | {
      type: "confirmation";
      executionId: string;
      toolName: string;
      payload: unknown;
    }
  | {
      type: "sources";
      items: {
        documentId: string;
        title: string;
        page: number | null;
      }[];
    }
  | {
      type: "error";
      message: string;
    }
  | {
      type: "done";
    };

export interface AgentRunParams {
  actor: { id: string; role: Role; name?: string | null; email?: string };
  conversationId: string;
  userMessageId: string;
  assistantMessageId?: string;
  history: Array<{ role: string; content: string }>;
  currentInput: string;
  emit: (event: ChatEvent) => Promise<void> | void;
  signal?: AbortSignal;
}

interface AggregatedToolCall {
  id?: string;
  name?: string;
  args?: unknown;
}

function extractTextContent(content: unknown): string {
  if (typeof content === "string") {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part && typeof (part as { text?: unknown }).text === "string") {
          return (part as { text: string }).text;
        }
        return "";
      })
      .join("");
  }
  return "";
}

function extractToolCalls(fullChunk: any): AggregatedToolCall[] {
  if (!fullChunk) return [];

  const parsedCalls = Array.isArray(fullChunk.tool_calls)
    ? fullChunk.tool_calls.filter((c: any) => c && typeof c.name === "string" && c.name.length > 0)
    : [];
  if (parsedCalls.length > 0) {
    return parsedCalls.map((c: any) => ({
      id: c.id,
      name: c.name,
      args: c.args ?? {},
    }));
  }

  const rawChunks = Array.isArray(fullChunk.tool_call_chunks) ? fullChunk.tool_call_chunks : [];
  if (rawChunks.length === 0) return [];

  const byIndex = new Map<number, { id?: string; name?: string; argsString: string }>();
  for (const tc of rawChunks) {
    if (!tc) continue;
    const idx = typeof tc.index === "number" ? tc.index : 0;
    const entry = byIndex.get(idx) ?? { argsString: "" };
    if (tc.id && !entry.id) entry.id = tc.id;
    if (tc.name && !entry.name) entry.name = tc.name;
    if (typeof tc.args === "string") entry.argsString += tc.args;
    byIndex.set(idx, entry);
  }

  return Array.from(byIndex.values())
    .filter((e) => typeof e.name === "string" && e.name.length > 0)
    .map((e) => {
      let args: unknown = {};
      if (e.argsString.trim().length > 0) {
        try {
          args = JSON.parse(e.argsString);
        } catch {
          args = { _unparsed: e.argsString };
        }
      }
      return { id: e.id, name: e.name, args };
    });
}

/**
 * Runs a role-scoped bounded LangChain agent with native model streaming and strict authorization.
 */
export async function runRoleAgent({
  actor,
  conversationId,
  userMessageId,
  assistantMessageId,
  history,
  currentInput,
  emit,
  signal,
}: AgentRunParams): Promise<void> {
  // 1. Ensure durable assistant message exists
  let targetAssistantId = assistantMessageId;
  if (!targetAssistantId) {
    const created = await createAssistantMessage(conversationId, "");
    targetAssistantId = created.id;
  }

  // Emit metadata with both user and assistant message IDs
  await emit({
    type: "meta",
    conversationId,
    messageId: userMessageId,
    userMessageId,
    assistantMessageId: targetAssistantId,
  });

  // Short-circuit immediately if client already aborted
  if (signal?.aborted) {
    await updateAssistantMessage(targetAssistantId, "*Response stopped by user.*");
    await emit({ type: "done" });
    return;
  }

  // 2. Build permitted tools
  const roleTools = getToolsForRole(actor.role);
  const langChainTools = roleTools.map((def) =>
    createLangChainTool(
      async (args) => {
        // Dummy runner for langchain schema registration
        return JSON.stringify(args);
      },
      {
        name: def.name,
        description: def.description,
        schema: def.schema,
      }
    )
  );

  const model = getChatModel({ temperature: 0.2 });
  const boundModel = (model as any).bindTools(langChainTools);

  // 3. Assemble message sequence
  const messages: BaseMessage[] = [
    new SystemMessage(getSystemPrompt(actor)),
  ];

  for (const h of history) {
    if (h.role === "USER") {
      messages.push(new HumanMessage(h.content));
    } else if (h.role === "ASSISTANT") {
      messages.push(new AIMessage(h.content));
    }
  }

  messages.push(new HumanMessage(currentInput));

  const collectedSources = new Map<string, CitationSource>();
  let lastEmittedSourceCount = 0;
  let fullAssistantText = "";
  const MAX_ITERATIONS = 6;
  let hasPendingConfirmation = false;
  let aborted = false;

  let lastPersistAt = 0;
  const PERSIST_INTERVAL_MS = 1500;

  const persistPartial = async (force = false) => {
    if (!fullAssistantText) return;
    const now = Date.now();
    if (!force && now - lastPersistAt < PERSIST_INTERVAL_MS) return;
    lastPersistAt = now;
    try {
      await updateAssistantMessage(
        targetAssistantId,
        fullAssistantText,
        collectedSources.size > 0 ? Array.from(collectedSources.values()) : undefined
      );
    } catch (persistErr) {
      console.error("[Agent Persist Error]", persistErr);
    }
  };

  const emitSourcesIfNew = async () => {
    if (collectedSources.size > lastEmittedSourceCount) {
      lastEmittedSourceCount = collectedSources.size;
      await emit({
        type: "sources",
        items: Array.from(collectedSources.values()),
      });
    }
  };

  const handleStreamError = async (err: unknown) => {
    const errMessage = err instanceof Error ? err.message : "Error during agent model invocation";
    console.error("[Agent Error]", errMessage);
    await emit({
      type: "error",
      message: "An error occurred while generating the assistant response.",
    });
    await updateAssistantMessage(
      targetAssistantId,
      fullAssistantText
        ? `${fullAssistantText}\n\n*An error occurred while generating the assistant response.*`
        : "*An error occurred while generating the assistant response.*",
      Array.from(collectedSources.values())
    );
  };

  // 4. Bounded execution loop with native streaming
  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
    if (signal?.aborted) {
      aborted = true;
      break;
    }

    let fullChunk: any = null;
    let responseText = "";

    try {
      const tokenStream = await boundModel.stream(messages, { signal });
      for await (const chunk of tokenStream) {
        if (signal?.aborted) {
          aborted = true;
          break;
        }

        const text = extractTextContent(chunk?.content);
        if (text) {
          responseText += text;
          fullAssistantText += text;
          await emit({ type: "token", value: text });
          void persistPartial();
        }

        fullChunk = fullChunk ? fullChunk.concat(chunk) : chunk;
      }
    } catch (err: unknown) {
      if (signal?.aborted) {
        aborted = true;
        break;
      }
      await handleStreamError(err);
      await emit({ type: "done" });
      return;
    }

    if (aborted) break;

    const toolCalls = extractToolCalls(fullChunk);

    // Final assistant text response for this turn
    if (toolCalls.length === 0) {
      break;
    }

    const assistantTurn = new AIMessage({
      content: responseText,
      tool_calls: toolCalls.map((call, index) => ({
        id: call.id || `call_${Date.now()}_${index}`,
        name: call.name as string,
        args: (call.args ?? {}) as Record<string, unknown>,
        type: "tool_call" as const,
      })),
    });
    messages.push(assistantTurn);

    for (let callIndex = 0; callIndex < toolCalls.length; callIndex++) {
      if (signal?.aborted) {
        aborted = true;
        break;
      }

      const call = toolCalls[callIndex];
      const callName = call.name as string;
      const callArgs = call.args ?? {};
      const callId = call.id || `call_${Date.now()}_${callIndex}`;
      // Consistent execution ID shared between tool_start, database record, tool_end, and confirmation
      const executionId = `exec_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

      await emit({
        type: "tool_start",
        executionId,
        toolName: callName,
      });

      const toolActor = {
        id: actor.id,
        role: actor.role,
        name: actor.name ?? undefined,
        email: actor.email,
      };

      const result = await runTool(toolActor, callName, callArgs, {
        conversationId,
        messageId: targetAssistantId,
        executionId,
      });

      const finalExecutionId = result.executionId || executionId;

      if (result.status === "CONFIRMATION_REQUIRED") {
        hasPendingConfirmation = true;
        await emit({
          type: "confirmation",
          executionId: finalExecutionId,
          toolName: callName,
          payload: result.payload,
        });

        messages.push(
          new ToolMessage({
            tool_call_id: callId,
            content: JSON.stringify({
              status: "CONFIRMATION_REQUIRED",
              executionId: finalExecutionId,
              message: "This operation requires explicit confirmation from the user. A confirmation card has been presented to the user. Await their action.",
            }),
          })
        );
      } else if (result.status === "SUCCESS") {
        await emit({
          type: "tool_end",
          executionId: finalExecutionId,
          status: "SUCCESS",
          summary: result.summary || "Tool completed",
        });

        if (callName === "searchCompanyDocuments" && result.output && (result.output as any).chunks) {
          const chunks = (result.output as any).chunks as Array<{ documentId: string; title: string; page: number | null }>;
          for (const chunk of chunks) {
            const key = `${chunk.documentId}_${chunk.page}`;
            if (!collectedSources.has(key)) {
              collectedSources.set(key, {
                documentId: chunk.documentId,
                title: chunk.title,
                page: chunk.page,
              });
            }
          }

          await emitSourcesIfNew();
        }

        messages.push(
          new ToolMessage({
            tool_call_id: callId,
            content: JSON.stringify(result.output),
          })
        );
      } else {
        // FAILED or DENIED
        await emit({
          type: "tool_end",
          executionId: finalExecutionId,
          status: result.status,
          summary: result.error || "Operation failed",
        });

        messages.push(
          new ToolMessage({
            tool_call_id: callId,
            content: JSON.stringify({
              error: result.error || "Tool failed or was denied",
            }),
          })
        );
      }
    }

    if (aborted) break;

    // If any tool required confirmation, don't keep cycling tools; let the model produce its framing text
    if (hasPendingConfirmation) {
      if (!signal?.aborted) {
        try {
          const framingModel = getChatModel({ temperature: 0.2 });
          const framingStream = await (framingModel as any).stream(messages, { signal });
          for await (const chunk of framingStream) {
            if (signal?.aborted) {
              aborted = true;
              break;
            }
            const text = extractTextContent(chunk?.content);
            if (text) {
              fullAssistantText += text;
              await emit({ type: "token", value: text });
              void persistPartial();
            }
          }
        } catch {
          if (signal?.aborted) {
            aborted = true;
          }
        }
      }
      break;
    }
  }

  if (aborted) {
    const stoppedText = fullAssistantText
      ? `${fullAssistantText}\n\n*Response stopped by user.*`
      : "*Response stopped by user.*";
    await updateAssistantMessage(
      targetAssistantId,
      stoppedText,
      collectedSources.size > 0 ? Array.from(collectedSources.values()) : undefined
    );
    await emit({ type: "done" });
    return;
  }

  // 5. Emit any remaining sources not yet sent
  await emitSourcesIfNew();

  // 6. Update durable assistant message with the final text
  const sourcesList = Array.from(collectedSources.values());
  const textToSave = fullAssistantText || (hasPendingConfirmation ? "Please review the confirmation card above to proceed with this request." : "");

  await updateAssistantMessage(targetAssistantId, textToSave, sourcesList);

  // 7. Done
  await emit({ type: "done" });
}
