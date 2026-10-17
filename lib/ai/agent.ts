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

/**
 * Runs a role-scoped bounded LangChain agent with strict authorization and streaming events.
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
  let fullAssistantText = "";
  const MAX_ITERATIONS = 6;
  let hasPendingConfirmation = false;

  // 4. Bounded execution loop
  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
    if (signal?.aborted) {
      break;
    }

    let response: any;
    try {
      response = await boundModel.invoke(messages, { signal });
    } catch (err: unknown) {
      if (signal?.aborted) {
        break;
      }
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
      await emit({ type: "done" });
      return;
    }

    const toolCalls = response.tool_calls || [];

    // If model made tool calls
    if (toolCalls.length > 0) {
      messages.push(response);

      for (const call of toolCalls) {
        if (signal?.aborted) {
          break;
        }

        const callName = call.name;
        const callArgs = call.args;
        const callId = call.id || `call_${Date.now()}`;
        // Consistent execution ID shared between tool_start, database record, tool_end, and confirmation
        const executionId = `exec_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

        // Tool start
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

        // Execute tool through secure tool-runner (associated with durable assistant message)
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

          // Check if this was searchCompanyDocuments to gather citations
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

            if (collectedSources.size > 0) {
              await emit({
                type: "sources",
                items: Array.from(collectedSources.values()),
              });
            }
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

      // If any tool required confirmation, don't keep cycling tools; let model produce its framing text
      if (hasPendingConfirmation) {
        if (!signal?.aborted) {
          try {
            const framingResponse = await boundModel.invoke(messages, { signal });
            const text = typeof framingResponse.content === "string" ? framingResponse.content : "";
            if (text) {
              fullAssistantText += text;
              await emit({
                type: "token",
                value: text,
              });
            }
          } catch {}
        }
        break;
      }
    } else {
      // Model responded with final text
      const content = typeof response.content === "string" ? response.content : "";
      fullAssistantText += content;

      if (content) {
        // Stream text token chunks for smooth UI rendering
        const chunkSize = 20;
        for (let i = 0; i < content.length; i += chunkSize) {
          if (signal?.aborted) break;
          const slice = content.slice(i, i + chunkSize);
          await emit({
            type: "token",
            value: slice,
          });
        }
      }

      break;
    }
  }

  // 5. Emit sources if any were collected and not yet emitted
  const sourcesList = Array.from(collectedSources.values());
  if (sourcesList.length > 0 && !signal?.aborted) {
    await emit({
      type: "sources",
      items: sourcesList,
    });
  }

  // 6. Update durable assistant message in database
  const textToSave = signal?.aborted
    ? (fullAssistantText ? `${fullAssistantText}\n\n*Response stopped by user.*` : "*Response stopped by user.*")
    : (fullAssistantText || (hasPendingConfirmation ? "Please review the confirmation card above to proceed with this request." : ""));

  await updateAssistantMessage(targetAssistantId, textToSave, sourcesList);

  // 7. Done
  await emit({ type: "done" });
}

