import { describe, it, expect } from "vitest";
import { mapToUiMessages, type RawChatMessageRow, type RawToolExecutionRow } from "@/components/chat/message-mapping";

describe("Chat Message Mapping", () => {
  it("attaches tool state only to the owning assistant message", () => {
    const messages: RawChatMessageRow[] = [
      { id: "u1", role: "USER", content: "Cancel my leave" },
      { id: "a1", role: "ASSISTANT", content: "I found your request." },
    ];
    const executions: RawToolExecutionRow[] = [
      { id: "e-user", messageId: "u1", toolName: "getMyLeaveRequests", status: "SUCCESS", output: { summary: "should not render" } },
      { id: "e-search", messageId: "a1", toolName: "searchCompanyDocuments", status: "SUCCESS", output: { message: "Found 2 matching document excerpts" } },
      { id: "e-confirm", messageId: "a1", toolName: "cancelLeaveRequest", status: "CONFIRMATION_REQUIRED", output: { summary: "Cancel 3 day(s)", details: { leaveRequestId: "clv0request000000000000001" } } },
    ];

    const ui = mapToUiMessages(messages, executions);

    expect(ui[0].tools).toBeUndefined();
    expect(ui[0].confirmations).toBeUndefined();

    expect(ui[1].tools).toEqual([
      {
        executionId: "e-search",
        toolName: "searchCompanyDocuments",
        status: "SUCCESS",
        summary: "Found 2 matching document excerpts",
      },
    ]);
    expect(ui[1].confirmations).toEqual([
      {
        executionId: "e-confirm",
        toolName: "cancelLeaveRequest",
        summary: "Cancel 3 day(s)",
        details: { leaveRequestId: "clv0request000000000000001" },
      },
    ]);
  });

  it("falls back to generated summaries and raw input when output is missing", () => {
    const messages: RawChatMessageRow[] = [{ id: "a1", role: "ASSISTANT", content: "" }];
    const executions: RawToolExecutionRow[] = [
      { id: "e1", messageId: "a1", toolName: "checkIn", status: "FAILED", output: null },
      { id: "e2", messageId: "a1", toolName: "approveLeaveRequest", status: "CONFIRMATION_REQUIRED", output: null, input: { leaveRequestId: "clv0request000000000000001" } },
    ];

    const ui = mapToUiMessages(messages, executions);

    expect(ui[0].tools).toEqual([
      {
        executionId: "e1",
        toolName: "checkIn",
        status: "FAILED",
        summary: "checkIn failed",
      },
    ]);
    expect(ui[0].confirmations).toEqual([
      {
        executionId: "e2",
        toolName: "approveLeaveRequest",
        summary: "Confirm approveLeaveRequest",
        details: { leaveRequestId: "clv0request000000000000001" },
      },
    ]);
  });

  it("omits empty tools and confirmations arrays entirely", () => {
    const messages: RawChatMessageRow[] = [
      { id: "u1", role: "USER", content: "hi" },
      { id: "a1", role: "ASSISTANT", content: "hello", sources: [{ documentId: "doc-1", title: "Policy", page: 2 }] },
    ];

    const ui = mapToUiMessages(messages, []);

    expect(ui).toHaveLength(2);
    expect(ui[0].tools).toBeUndefined();
    expect(ui[1].confirmations).toBeUndefined();
    expect(ui[1].sources).toEqual([{ documentId: "doc-1", title: "Policy", page: 2 }]);
  });
});
