import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { Role } from "@prisma/client";
import { POST as chatRouteHandler } from "@/app/api/chat/route";
import * as sessionAuth from "@/lib/auth/session";
import * as chatService from "@/lib/services/chat-service";
import { runRoleAgent } from "@/lib/ai/agent";

const CONVERSATION_ID = "clv0conversation00000001";

vi.mock("@/lib/auth/session", () => ({
  getSessionUser: vi.fn(),
}));

vi.mock("@/lib/ai/rate-limit", () => ({
  checkRateLimit: vi.fn().mockReturnValue({ success: true, remaining: 10, resetInSeconds: 0 }),
}));

vi.mock("@/lib/services/chat-service", () => ({
  getConversation: vi.fn(),
  createConversation: vi.fn(),
  saveUserMessage: vi.fn(),
  createAssistantMessage: vi.fn(),
  getRecentMessagesForContext: vi.fn(),
  getLastUserMessage: vi.fn(),
}));

vi.mock("@/lib/ai/agent", () => ({
  runRoleAgent: vi.fn().mockResolvedValue(undefined),
}));

function makeRequest(body: Record<string, unknown>) {
  return new NextRequest("http://localhost:3000/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Chat Route Retry Mode", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(sessionAuth.getSessionUser).mockResolvedValue({
      id: "user-1",
      role: Role.EMPLOYEE,
      name: "John Doe",
      email: "john@example.com",
    } as any);
    vi.mocked(chatService.getConversation).mockResolvedValue({ id: CONVERSATION_ID } as any);
    vi.mocked(chatService.createAssistantMessage).mockResolvedValue({ id: "asst-new" } as any);
    vi.mocked(runRoleAgent).mockResolvedValue(undefined);
  });

  it("retries the last user message without saving a duplicate user message", async () => {
    vi.mocked(chatService.getLastUserMessage).mockResolvedValue({
      id: "msg-last-user",
      content: "Approve Jane's leave",
    } as any);
    vi.mocked(chatService.getRecentMessagesForContext).mockResolvedValue([
      { id: "m1", role: "USER", content: "hello" },
      { id: "m2", role: "ASSISTANT", content: "Hi there" },
      { id: "msg-last-user", role: "USER", content: "Approve Jane's leave" },
      { id: "m-partial", role: "ASSISTANT", content: "I was cut off..." },
      { id: "asst-new", role: "ASSISTANT", content: "" },
    ] as any);

    const response = await chatRouteHandler(makeRequest({ conversationId: CONVERSATION_ID, retry: true }));
    await response.text();

    expect(response.status).toBe(200);
    expect(chatService.saveUserMessage).not.toHaveBeenCalled();
    expect(chatService.getLastUserMessage).toHaveBeenCalledWith(CONVERSATION_ID);

    expect(runRoleAgent).toHaveBeenCalledTimes(1);
    const args = vi.mocked(runRoleAgent).mock.calls[0][0];
    expect(args.userMessageId).toBe("msg-last-user");
    expect(args.currentInput).toBe("Approve Jane's leave");
    expect(args.assistantMessageId).toBe("asst-new");
    expect(args.history).toEqual([{ role: "USER", content: "hello" }]);
  });

  it("rejects retry when no previous user message exists", async () => {
    vi.mocked(chatService.getLastUserMessage).mockResolvedValue(null);

    const response = await chatRouteHandler(makeRequest({ conversationId: CONVERSATION_ID, retry: true }));
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.error).toContain("no previous message");
    expect(runRoleAgent).not.toHaveBeenCalled();
  });

  it("saves a new user message in normal send mode", async () => {
    vi.mocked(chatService.saveUserMessage).mockResolvedValue({
      id: "msg-new",
      content: "What is my leave balance?",
    } as any);
    vi.mocked(chatService.getRecentMessagesForContext).mockResolvedValue([]);

    const response = await chatRouteHandler(
      makeRequest({ conversationId: CONVERSATION_ID, message: "What is my leave balance?" })
    );
    await response.text();

    expect(response.status).toBe(200);
    expect(chatService.saveUserMessage).toHaveBeenCalledWith(
      CONVERSATION_ID,
      "user-1",
      "What is my leave balance?"
    );
    expect(chatService.getLastUserMessage).not.toHaveBeenCalled();

    const args = vi.mocked(runRoleAgent).mock.calls[0][0];
    expect(args.currentInput).toBe("What is my leave balance?");
    expect(args.userMessageId).toBe("msg-new");
  });

  it("rejects retry without a conversationId", async () => {
    const response = await chatRouteHandler(makeRequest({ retry: true }));

    expect(response.status).toBe(400);
    expect(runRoleAgent).not.toHaveBeenCalled();
  });
});
