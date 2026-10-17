import { describe, it, expect, vi, beforeEach } from "vitest";
import { Role, ToolStatus, AuditOrigin } from "@prisma/client";
import { runTool, executeConfirmedOperation } from "@/lib/ai/tool-runner";
import { runRoleAgent } from "@/lib/ai/agent";
import { POST as confirmRouteHandler } from "@/app/api/chat/confirm/route";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import * as sessionAuth from "@/lib/auth/session";

vi.mock("@/lib/prisma", () => {
  const mockPrisma = {
    toolExecution: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    user: {
      findUnique: vi.fn().mockResolvedValue({ isActive: true, role: Role.EMPLOYEE }),
    },
    leaveRequest: {
      findUnique: vi.fn().mockResolvedValue({
        id: "clv0request000000000000001",
        startDate: new Date("2026-11-01"),
        endDate: new Date("2026-11-05"),
        days: { toNumber: () => 5 },
        status: "PENDING",
        leaveType: { name: "Vacation" },
        employee: { userId: "user-1", user: { name: "John Doe" } },
      }),
    },
    auditLog: {
      create: vi.fn(),
    },
    chatMessage: {
      create: vi.fn().mockImplementation(({ data }: any) =>
        Promise.resolve({ id: data?.id || "asst-msg-123", ...data })
      ),
      findMany: vi.fn(),
      update: vi.fn().mockImplementation(({ where, data }: any) =>
        Promise.resolve({ id: where?.id || "asst-msg-123", ...data })
      ),
    },
    conversation: {
      update: vi.fn().mockResolvedValue({ id: "conv-1" }),
    },
  };
  return { prisma: mockPrisma, default: mockPrisma };
});

vi.mock("@/lib/ai/rag-service", () => ({
  retrieveAuthorizedChunks: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/lib/auth/session", () => ({
  getSessionUser: vi.fn(),
  assertAuthenticated: vi.fn(),
  assertRole: vi.fn(),
}));

describe("Phase 3 AI Chat Audit & Remediation Test Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("1. Tool Execution ID Consistency", () => {
    it("persists and returns the exact executionId passed via options", async () => {
      const customExecId = "exec_custom_123456";

      (vi.mocked(prisma.toolExecution.create) as any).mockImplementationOnce(({ data }: any) => {
        return Promise.resolve({
          id: data.id || "fallback-id",
          status: data.status,
          toolName: data.toolName,
        });
      });

      const actor = { id: "user-1", role: Role.EMPLOYEE, employeeId: "emp-1" };
      const result = await runTool(
        actor,
        "searchCompanyDocuments",
        { query: "vacation rules" },
        { executionId: customExecId }
      );

      // Verify ToolExecution.create received the custom executionId
      expect(prisma.toolExecution.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            id: customExecId,
            toolName: "searchCompanyDocuments",
          }),
        })
      );

      // Verify the returned executionId matches the custom executionId
      expect(result.executionId).toBe(customExecId);
    });

    it("uses the consistent executionId for two-phase confirmation preparation", async () => {
      const customExecId = "exec_confirm_789";

      (vi.mocked(prisma.toolExecution.create) as any).mockImplementationOnce(({ data }: any) => {
        return Promise.resolve({
          id: data.id,
          status: data.status,
          toolName: data.toolName,
        });
      });

      const actor = { id: "user-1", role: Role.EMPLOYEE, employeeId: "emp-1" };
      const result = await runTool(
        actor,
        "cancelLeaveRequest",
        { leaveRequestId: "clv0request000000000000001" },
        { executionId: customExecId }
      );

      expect(result.status).toBe("CONFIRMATION_REQUIRED");
      expect(result.executionId).toBe(customExecId);
      expect(prisma.toolExecution.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            id: customExecId,
            status: ToolStatus.CONFIRMATION_REQUIRED,
          }),
        })
      );
    });
  });

  describe("2. Two-Phase Confirmation Replay & Duplicate Prevention", () => {
    it("rejects execution if status is already SUCCESS (replay attack prevention)", async () => {
      vi.mocked(prisma.toolExecution.findUnique).mockResolvedValueOnce({
        id: "exec-resolved-1",
        userId: "user-1",
        toolName: "createLeaveRequest",
        status: ToolStatus.SUCCESS,
        input: {},
      } as any);

      const actor = { id: "user-1", role: Role.EMPLOYEE };
      await expect(
        executeConfirmedOperation(actor, "exec-resolved-1")
      ).rejects.toThrow(/Conflict.*cannot be confirmed/i);
    });

    it("rejects execution if status is already FAILED or DENIED", async () => {
      vi.mocked(prisma.toolExecution.findUnique).mockResolvedValueOnce({
        id: "exec-failed-1",
        userId: "user-1",
        toolName: "createLeaveRequest",
        status: ToolStatus.FAILED,
        input: {},
      } as any);

      const actor = { id: "user-1", role: Role.EMPLOYEE };
      await expect(
        executeConfirmedOperation(actor, "exec-failed-1")
      ).rejects.toThrow(/Conflict/i);
    });
  });

  describe("3. Abort & Cancellation Handling", () => {
    it("stops agent execution immediately if AbortSignal is already aborted", async () => {
      const abortController = new AbortController();
      abortController.abort();

      const events: any[] = [];
      const emit = (event: any) => {
        events.push(event);
      };

      await runRoleAgent({
        actor: { id: "u-1", role: Role.EMPLOYEE },
        conversationId: "conv-1",
        userMessageId: "msg-1",
        history: [],
        currentInput: "Tell me about benefits",
        emit,
        signal: abortController.signal,
      });

      // Meta event is emitted initially, but no model or tool calls occur
      expect(events[0].type).toBe("meta");
      // Must finish with done event
      expect(events[events.length - 1].type).toBe("done");
      // No tool start or tokens should be generated
      expect(events.filter((e) => e.type === "tool_start")).toHaveLength(0);
    });
  });

  describe("4. API Error Sanitization", () => {
    it("returns 403 Forbidden with sanitized message when user does not own execution", async () => {
      vi.mocked(sessionAuth.getSessionUser).mockResolvedValueOnce({
        id: "user-attacker",
        role: Role.EMPLOYEE,
        name: "Attacker",
        email: "attacker@example.com",
      } as any);

      vi.mocked(prisma.toolExecution.findUnique).mockResolvedValueOnce({
        id: "exec-victim",
        userId: "user-victim",
        toolName: "createLeaveRequest",
        status: ToolStatus.CONFIRMATION_REQUIRED,
      } as any);

      const req = new NextRequest("http://localhost:3000/api/chat/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ executionId: "exec-victim" }),
      });

      const response = await confirmRouteHandler(req);
      const data = await response.json();

      expect(response.status).toBe(403);
      expect(data.error).toBe("You do not have permission to confirm this operation.");
    });

    it("returns 409 Conflict with sanitized message when operation is already resolved", async () => {
      vi.mocked(sessionAuth.getSessionUser).mockResolvedValueOnce({
        id: "user-1",
        role: Role.EMPLOYEE,
        name: "John Doe",
        email: "john@example.com",
      } as any);

      vi.mocked(prisma.toolExecution.findUnique).mockResolvedValueOnce({
        id: "exec-resolved",
        userId: "user-1",
        toolName: "createLeaveRequest",
        status: ToolStatus.SUCCESS,
      } as any);

      const req = new NextRequest("http://localhost:3000/api/chat/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ executionId: "exec-resolved" }),
      });

      const response = await confirmRouteHandler(req);
      const data = await response.json();

      expect(response.status).toBe(409);
      expect(data.error).toBe("This operation has already been resolved and cannot be confirmed again.");
    });

    it("returns 404 Not Found when execution does not exist", async () => {
      vi.mocked(sessionAuth.getSessionUser).mockResolvedValueOnce({
        id: "user-1",
        role: Role.EMPLOYEE,
        name: "John Doe",
        email: "john@example.com",
      } as any);

      vi.mocked(prisma.toolExecution.findUnique).mockResolvedValueOnce(null);

      const req = new NextRequest("http://localhost:3000/api/chat/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ executionId: "exec-missing" }),
      });

      const response = await confirmRouteHandler(req);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe("Confirmation request not found.");
    });

    it("handles explicit denial and records tool as DENIED", async () => {
      vi.mocked(sessionAuth.getSessionUser).mockResolvedValueOnce({
        id: "user-1",
        role: Role.EMPLOYEE,
        name: "John Doe",
        email: "john@example.com",
      } as any);

      vi.mocked(prisma.toolExecution.findUnique).mockResolvedValueOnce({
        id: "exec-deny-me",
        userId: "user-1",
        toolName: "cancelLeaveRequest",
        status: ToolStatus.CONFIRMATION_REQUIRED,
      } as any);

      const req = new NextRequest("http://localhost:3000/api/chat/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ executionId: "exec-deny-me", action: "deny" }),
      });

      const response = await confirmRouteHandler(req);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.status).toBe("DENIED");
      expect(prisma.toolExecution.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: "exec-deny-me",
            status: ToolStatus.CONFIRMATION_REQUIRED,
          }),
          data: expect.objectContaining({
            status: ToolStatus.DENIED,
          }),
        })
      );
    });
  });

  describe("5. Tool to Assistant Message Association", () => {
    it("emits meta with both userMessageId and assistantMessageId and saves assistant message", async () => {
      const events: any[] = [];
      const emit = (event: any) => {
        events.push(event);
      };

      const abortController = new AbortController();
      abortController.abort();

      await runRoleAgent({
        actor: { id: "u-1", role: Role.EMPLOYEE },
        conversationId: "conv-1",
        userMessageId: "msg-user-1",
        assistantMessageId: "msg-asst-1",
        history: [],
        currentInput: "Check my leave balance",
        emit,
        signal: abortController.signal,
      });

      const metaEvent = events.find((e) => e.type === "meta");
      expect(metaEvent).toBeDefined();
      expect(metaEvent.userMessageId).toBe("msg-user-1");
      expect(metaEvent.assistantMessageId).toBe("msg-asst-1");

      // Verify assistant message was updated on abort
      expect(prisma.chatMessage.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "msg-asst-1" },
        })
      );
    });
  });
});

