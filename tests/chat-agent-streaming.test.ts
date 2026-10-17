import { describe, it, expect, vi, beforeEach } from "vitest";
import { AIMessageChunk } from "@langchain/core/messages";
import { Role } from "@prisma/client";
import { runRoleAgent } from "@/lib/ai/agent";
import { getChatModel } from "@/lib/ai/provider";
import { runTool } from "@/lib/ai/tool-runner";
import { createAssistantMessage, updateAssistantMessage } from "@/lib/services/chat-service";

vi.mock("@/lib/ai/provider", () => ({
  getChatModel: vi.fn(),
}));

vi.mock("@/lib/ai/tool-runner", () => ({
  runTool: vi.fn(),
}));

vi.mock("@/lib/services/chat-service", () => ({
  createAssistantMessage: vi.fn().mockResolvedValue({ id: "asst-1" }),
  updateAssistantMessage: vi.fn().mockResolvedValue(undefined),
}));

function makeStream(...chunks: any[]) {
  return async function* () {
    for (const chunk of chunks) {
      yield chunk;
    }
  };
}

function bindableModel(stream: (...chunks: any[]) => any) {
  return {
    bindTools: vi.fn().mockReturnValue({ stream: vi.fn(stream) }),
  };
}

describe("Agent Native Streaming", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createAssistantMessage).mockResolvedValue({ id: "asst-1" } as any);
  });

  it("streams token deltas and persists the final assistant text", async () => {
    vi.mocked(getChatModel).mockReturnValueOnce(
      bindableModel(makeStream(
        new AIMessageChunk({ content: "Hello " }),
        new AIMessageChunk({ content: "world" })
      )) as any
    );

    const events: any[] = [];
    await runRoleAgent({
      actor: { id: "u-1", role: Role.EMPLOYEE },
      conversationId: "conv-1",
      userMessageId: "msg-1",
      assistantMessageId: "asst-1",
      history: [],
      currentInput: "Hi",
      emit: (e) => {
        events.push(e);
      },
    });

    const tokens = events.filter((e) => e.type === "token").map((e) => e.value);
    expect(tokens).toEqual(["Hello ", "world"]);
    expect(events[events.length - 1].type).toBe("done");
    expect(vi.mocked(updateAssistantMessage)).toHaveBeenLastCalledWith("asst-1", "Hello world", []);
  });

  it("aggregates streamed tool-call chunks, runs the tool, and continues the loop", async () => {
    const firstTurn = makeStream(
      new AIMessageChunk({
        content: "",
        tool_call_chunks: [
          { name: "getMyLeaveBalance", args: '{"ye', id: "call_1", index: 0, type: "tool_call_chunk" },
        ],
      }),
      new AIMessageChunk({
        content: "",
        tool_call_chunks: [{ args: 'ar":2026}', index: 0, type: "tool_call_chunk" }],
      })
    );
    const secondTurn = makeStream(new AIMessageChunk({ content: "You have 12 days left." }));

    const stream = vi
      .fn()
      .mockImplementationOnce(firstTurn)
      .mockImplementation(secondTurn);

    vi.mocked(getChatModel).mockReturnValueOnce({
      bindTools: vi.fn().mockReturnValue({ stream }),
    } as any);

    vi.mocked(runTool).mockResolvedValue({
      executionId: "exec-1",
      toolName: "getMyLeaveBalance",
      status: "SUCCESS",
      output: { balances: [] },
      summary: "Leave balances retrieved (0 categories)",
    });

    const events: any[] = [];
    await runRoleAgent({
      actor: { id: "u-1", role: Role.EMPLOYEE },
      conversationId: "conv-1",
      userMessageId: "msg-1",
      assistantMessageId: "asst-1",
      history: [],
      currentInput: "How many leave days do I have?",
      emit: (e) => {
        events.push(e);
      },
    });

    expect(runTool).toHaveBeenCalledTimes(1);
    const [toolActor, toolName, toolArgs] = vi.mocked(runTool).mock.calls[0];
    expect(toolActor.id).toBe("u-1");
    expect(toolName).toBe("getMyLeaveBalance");
    expect(toolArgs).toEqual({ year: 2026 });

    const toolEnd = events.find((e) => e.type === "tool_end");
    expect(toolEnd.status).toBe("SUCCESS");

    const tokens = events.filter((e) => e.type === "token").map((e) => e.value);
    expect(tokens.join("")).toContain("You have 12 days left.");
  });

  it("uses an unbound model for the framing turn after a pending confirmation", async () => {
    const bindTools = vi.fn().mockReturnValue({
      stream: vi.fn(
        makeStream(
          new AIMessageChunk({
            content: "",
            tool_calls: [
              {
                name: "createLeaveRequest",
                args: { leaveTypeId: "clv0leavetype00000000000001" },
                id: "call_1",
                type: "tool_call",
              },
            ],
          })
        )
      ),
    });

    vi.mocked(getChatModel).mockReturnValueOnce({ bindTools } as any);
    vi.mocked(runTool).mockResolvedValue({
      executionId: "exec-confirm",
      toolName: "createLeaveRequest",
      status: "CONFIRMATION_REQUIRED",
      summary: "Apply for 3 day(s)",
      payload: { toolName: "createLeaveRequest", summary: "Apply for 3 day(s)", details: {} },
    });

    const framingStream = vi.fn(makeStream(new AIMessageChunk({ content: "Please confirm the card above." })));
    vi.mocked(getChatModel).mockReturnValueOnce({ stream: framingStream } as any);

    const events: any[] = [];
    await runRoleAgent({
      actor: { id: "u-1", role: Role.EMPLOYEE },
      conversationId: "conv-1",
      userMessageId: "msg-1",
      assistantMessageId: "asst-1",
      history: [],
      currentInput: "Book leave",
      emit: (e) => {
        events.push(e);
      },
    });

    const confirmation = events.find((e) => e.type === "confirmation");
    expect(confirmation).toBeDefined();
    expect(confirmation.executionId).toBe("exec-confirm");

    expect(vi.mocked(getChatModel)).toHaveBeenCalledTimes(2);
    expect(framingStream).toHaveBeenCalled();

    const tokens = events.filter((e) => e.type === "token").map((e) => e.value);
    expect(tokens.join("")).toContain("Please confirm the card above.");
    expect(vi.mocked(updateAssistantMessage)).toHaveBeenLastCalledWith(
      "asst-1",
      "Please confirm the card above.",
      []
    );
  });

  it("persists a stopped marker and stops emitting when aborted mid-stream", async () => {
    const controller = new AbortController();

    const abortingStream = async function* () {
      yield new AIMessageChunk({ content: "Hello" });
      controller.abort();
      yield new AIMessageChunk({ content: " this should never be emitted" });
    };

    vi.mocked(getChatModel).mockReturnValueOnce(
      { bindTools: vi.fn().mockReturnValue({ stream: vi.fn(abortingStream) }) } as any
    );

    const events: any[] = [];
    await runRoleAgent({
      actor: { id: "u-1", role: Role.EMPLOYEE },
      conversationId: "conv-1",
      userMessageId: "msg-1",
      assistantMessageId: "asst-1",
      history: [],
      currentInput: "Hi",
      emit: (e) => {
        events.push(e);
      },
      signal: controller.signal,
    });

    const tokens = events.filter((e) => e.type === "token").map((e) => e.value);
    expect(tokens).toEqual(["Hello"]);
    expect(events.some((e) => e.type === "error")).toBe(false);
    expect(events[events.length - 1].type).toBe("done");
    expect(vi.mocked(updateAssistantMessage)).toHaveBeenLastCalledWith(
      "asst-1",
      "Hello\n\n*Response stopped by user.*",
      undefined
    );
  });
});
