import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/ai/rate-limit";
import { chatRequestSchema } from "@/lib/validations/chat";
import {
  getConversation,
  createConversation,
  saveUserMessage,
  createAssistantMessage,
  getRecentMessagesForContext,
  getLastUserMessage,
} from "@/lib/services/chat-service";
import { runRoleAgent, type ChatEvent } from "@/lib/ai/agent";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limiting check
    const rateCheck = checkRateLimit(user.id);
    if (!rateCheck.success) {
      return NextResponse.json(
        {
          error: `Rate limit exceeded. Please wait ${rateCheck.resetInSeconds} seconds before sending another message.`,
        },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const parsed = chatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join(", ") },
        { status: 400 }
      );
    }

    const { message, conversationId, retry } = parsed.data;

    if (!retry && !message) {
      return NextResponse.json({ error: "Message cannot be empty" }, { status: 400 });
    }

    let conversation: { id: string };
    if (conversationId) {
      conversation = await getConversation(user.id, conversationId);
    } else {
      conversation = await createConversation(user.id);
    }

    let userMessage: { id: string; content: string };
    if (retry) {
      const lastUserMessage = await getLastUserMessage(conversation.id);
      if (!lastUserMessage) {
        return NextResponse.json(
          { error: "There is no previous message to retry" },
          { status: 400 }
        );
      }
      userMessage = { id: lastUserMessage.id, content: lastUserMessage.content };
    } else {
      const saved = await saveUserMessage(conversation.id, user.id, message as string);
      userMessage = { id: saved.id, content: saved.content };
    }

    // Persist durable assistant message for this turn upfront
    const assistantMessage = await createAssistantMessage(conversation.id, "");

    // Fetch conversation context history (excluding current turn's messages)
    let history = await getRecentMessagesForContext(conversation.id, 10);
    history = history.filter(
      (h) => h.id !== userMessage.id && h.id !== assistantMessage.id
    );

    if (retry) {
      // Drop trailing leftovers from the failed attempt so the model doesn't see its own
      // partial reply; keep the conversation up to (and including) the previous user turn.
      let cutIndex = history.length;
      for (let i = history.length - 1; i >= 0; i--) {
        if (history[i].role === "USER") {
          cutIndex = i + 1;
          break;
        }
        if (i === 0) cutIndex = 0;
      }
      history = history.slice(0, cutIndex);
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const emit = async (event: ChatEvent) => {
          try {
            const line = JSON.stringify(event) + "\n";
            controller.enqueue(encoder.encode(line));
          } catch (e) {
            console.error("Stream enqueue error:", e);
          }
        };

        try {
          await runRoleAgent({
            actor: user,
            conversationId: conversation.id,
            userMessageId: userMessage.id,
            assistantMessageId: assistantMessage.id,
            history: history.map((h) => ({ role: h.role, content: h.content })),
            currentInput: userMessage.content,
            emit,
            signal: req.signal,
          });
        } catch (agentErr: unknown) {
          console.error("Agent execution error in stream:", agentErr);
          await emit({
            type: "error",
            message: "An unexpected error occurred during message processing.",
          });
          await emit({ type: "done" });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Content-Type-Options": "nosniff",
        "Connection": "keep-alive",
      },
    });
  } catch (error: unknown) {
    console.error("[Chat API Error]", error);
    return NextResponse.json(
      { error: "An unexpected error occurred while processing your request." },
      { status: 500 }
    );
  }
}
