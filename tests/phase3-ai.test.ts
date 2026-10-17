import { describe, it, expect, vi, beforeEach } from "vitest";
import { Role, ToolStatus, AuditOrigin, DocumentVisibility, DocumentIndexingStatus, ChatRole } from "@prisma/client";
import { extractDocument } from "@/lib/ai/extract";
import { chunkDocument } from "@/lib/ai/chunking";
import { FakeEmbeddingsAdapter, FakeVectorStoreAdapter } from "@/lib/ai/adapters";
import { retrieveAuthorizedChunks } from "@/lib/ai/rag-service";
import { isToolAllowedForRole, getToolsForRole, getToolByName } from "@/lib/ai/tool-registry";
import { runTool, executeConfirmedOperation } from "@/lib/ai/tool-runner";
import { checkRateLimit, resetRateLimit, clearAllRateLimits } from "@/lib/ai/rate-limit";
import {
  createConversation,
  getConversation,
  saveUserMessage,
  saveAssistantMessage,
  getRecentMessagesForContext,
} from "@/lib/services/chat-service";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/prisma", () => {
  const mockPrisma = {
    document: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    documentPermission: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    toolExecution: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    employee: {
      findUnique: vi.fn().mockResolvedValue({
        id: "emp-1",
        userId: "user-emp-1",
        employeeCode: "EMP-0001",
        managerId: "emp-1",
        user: { name: "John Doe" },
      }),
      findFirst: vi.fn(),
    },
    user: {
      findUnique: vi.fn().mockResolvedValue({
        id: "user-emp-1",
        name: "John Doe",
        role: "EMPLOYEE",
        isActive: true,
      }),
    },
    leaveType: {
      findUnique: vi.fn().mockResolvedValue({
        id: "clv0leavetype00000000000001",
        name: "Annual Vacation",
        isActive: true,
        halfDaySupported: true,
        requiresNote: false,
      }),
    },
    leaveRequest: {
      findUnique: vi.fn(),
      findFirst: vi.fn().mockResolvedValue(null),
    },
    workSchedule: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
    holiday: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    auditLog: {
      create: vi.fn(),
    },
    conversation: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    chatMessage: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
  };
  return { prisma: mockPrisma, default: mockPrisma };
});

describe("Phase 3 AI & Document Chatbot Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearAllRateLimits();
  });

  describe("1. Document Extraction & Chunking", () => {
    it("extracts plain text from a valid TXT file", async () => {
      const sampleText = "Company Leave Policy\nEmployees are entitled to 20 days annual leave.";
      const buffer = Buffer.from(sampleText, "utf-8");

      const result = await extractDocument({
        name: "policy.txt",
        type: "text/plain",
        size: buffer.length,
        buffer,
      });

      expect(result.text).toBe(sampleText);
      expect(result.pages).toHaveLength(1);
      expect(result.pages?.[0].page).toBe(1);
    });

    it("rejects unsupported file formats during extraction", async () => {
      const buffer = Buffer.from("invalid", "utf-8");
      await expect(
        extractDocument({
          name: "policy.exe",
          type: "application/octet-stream",
          size: buffer.length,
          buffer,
        })
      ).rejects.toThrow();
    });

    it("chunks extracted text and preserves metadata and page numbers", async () => {
      const extracted = {
        text: "Paragraph 1\n\nParagraph 2",
        pages: [
          { page: 1, text: "Page 1 Content: Rules for annual leaves and holidays." },
          { page: 2, text: "Page 2 Content: Medical and parental leave specifications." },
        ],
      };

      const chunks = await chunkDocument({
        documentId: "doc-123",
        versionId: "ver-456",
        title: "Employee Handbook",
        category: "HR_POLICY",
        extracted,
        chunkSize: 100,
        chunkOverlap: 20,
      });

      expect(chunks.length).toBeGreaterThanOrEqual(2);
      expect(chunks[0].metadata.documentId).toBe("doc-123");
      expect(chunks[0].metadata.versionId).toBe("ver-456");
      expect(chunks[0].metadata.title).toBe("Employee Handbook");
      expect(chunks[0].metadata.page).toBe(1);
      expect(chunks[1].metadata.page).toBe(2);
    });
  });

  describe("2. Adapters & Vector Store Fakes", () => {
    it("FakeEmbeddingsAdapter generates deterministic normalized vectors", async () => {
      const adapter = new FakeEmbeddingsAdapter(8);
      const queryVec = await adapter.embedQuery("leave policy");

      expect(queryVec).toHaveLength(8);
      const magnitude = Math.sqrt(queryVec.reduce((sum, v) => sum + v * v, 0));
      expect(Math.abs(magnitude - 1.0)).toBeLessThan(0.001);
    });

    it("FakeVectorStoreAdapter upserts, queries with metadata filter, and deletes by filter", async () => {
      const store = new FakeVectorStoreAdapter();
      await store.upsertVectors([
        {
          id: "vec-1",
          values: [1, 0, 0, 0],
          metadata: {
            documentId: "doc-1",
            versionId: "v1",
            page: 1,
            chunkIndex: 0,
            title: "Doc 1",
            category: "HR",
            content: "Content 1",
          },
        },
        {
          id: "vec-2",
          values: [0, 1, 0, 0],
          metadata: {
            documentId: "doc-2",
            versionId: "v1",
            page: 2,
            chunkIndex: 0,
            title: "Doc 2",
            category: "HR",
            content: "Content 2",
          },
        },
      ]);

      // Query with documentId filter for doc-1
      const results = await store.queryVectors([1, 0, 0, 0], 5, {
        documentId: { $in: ["doc-1"] },
      });

      expect(results).toHaveLength(1);
      expect(results[0].id).toBe("vec-1");

      // Delete by filter
      await store.deleteByFilter({ documentId: "doc-1" });
      const afterDelete = await store.queryVectors([1, 0, 0, 0], 5);
      expect(afterDelete).toHaveLength(1);
      expect(afterDelete[0].id).toBe("vec-2");
    });
  });

  describe("3. Permission-Aware RAG", () => {
    it("returns authorized chunks and post-filters any unauthorized vector results", async () => {
      const fakeEmbeddings = new FakeEmbeddingsAdapter(4);
      const fakeVectorStore = new FakeVectorStoreAdapter();

      // Seed vector store with 1 public doc chunk and 1 unauthorized restricted chunk
      await fakeVectorStore.upsertVectors([
        {
          id: "c-public",
          values: [1, 0, 0, 0],
          metadata: {
            documentId: "doc-pub",
            versionId: "v-pub-1",
            page: 1,
            chunkIndex: 0,
            title: "General Handbook",
            category: "POLICY",
            content: "Standard working hours are 9am to 6pm.",
          },
        },
        {
          id: "c-restricted",
          values: [1, 0, 0, 0],
          metadata: {
            documentId: "doc-secret",
            versionId: "v-sec-1",
            page: 1,
            chunkIndex: 0,
            title: "Executive Compensation",
            category: "CONFIDENTIAL",
            content: "Executive bonus pool allocations.",
          },
        },
      ]);

      // Database mock: Only doc-pub is accessible to employee
      vi.mocked(prisma.document.findMany).mockResolvedValueOnce([
        {
          id: "doc-pub",
          ownerUserId: "admin-1",
          visibility: DocumentVisibility.ALL_EMPLOYEES,
          isActive: true,
          currentVersionId: "v-pub-1",
          indexedVersionId: "v-pub-1",
        } as any,
      ]);

      const employeeActor = { id: "emp-1", role: Role.EMPLOYEE };
      const authorizedChunks = await retrieveAuthorizedChunks(
        employeeActor,
        "What are the working hours?",
        5,
        {
          embeddings: fakeEmbeddings,
          vectorStore: fakeVectorStore,
        }
      );

      // Only the public doc should be returned; the restricted doc MUST be excluded
      expect(authorizedChunks).toHaveLength(1);
      expect(authorizedChunks[0].documentId).toBe("doc-pub");
      expect(authorizedChunks[0].title).toBe("General Handbook");
      expect(authorizedChunks[0].page).toBe(1);
    });

    it("returns empty chunks without querying vector store if actor has no accessible documents", async () => {
      vi.mocked(prisma.document.findMany).mockResolvedValueOnce([]);

      const fakeEmbeddings = new FakeEmbeddingsAdapter(4);
      const fakeVectorStore = new FakeVectorStoreAdapter();
      const querySpy = vi.spyOn(fakeVectorStore, "queryVectors");

      const employeeActor = { id: "emp-1", role: Role.EMPLOYEE };
      const chunks = await retrieveAuthorizedChunks(employeeActor, "Anything?", 5, {
        embeddings: fakeEmbeddings,
        vectorStore: fakeVectorStore,
      });

      expect(chunks).toEqual([]);
      expect(querySpy).not.toHaveBeenCalled();
    });
  });

  describe("4. Tool Registry & Role Isolation", () => {
    it("restricts tool access strictly by server-derived role", () => {
      // Employee should have self-service tools and searchCompanyDocuments
      expect(isToolAllowedForRole("getMyProfile", Role.EMPLOYEE)).toBe(true);
      expect(isToolAllowedForRole("getMyLeaveBalance", Role.EMPLOYEE)).toBe(true);
      expect(isToolAllowedForRole("createLeaveRequest", Role.EMPLOYEE)).toBe(true);
      expect(isToolAllowedForRole("searchCompanyDocuments", Role.EMPLOYEE)).toBe(true);

      // Employee must NOT have manager or admin tools
      expect(isToolAllowedForRole("getMyTeam", Role.EMPLOYEE)).toBe(false);
      expect(isToolAllowedForRole("approveLeaveRequest", Role.EMPLOYEE)).toBe(false);
      expect(isToolAllowedForRole("manageEmployee", Role.EMPLOYEE)).toBe(false);
      expect(isToolAllowedForRole("assignEmployeeRole", Role.EMPLOYEE)).toBe(false);

      // Manager should have employee tools + manager tools, but NOT admin tools
      expect(isToolAllowedForRole("getMyTeam", Role.MANAGER)).toBe(true);
      expect(isToolAllowedForRole("approveLeaveRequest", Role.MANAGER)).toBe(true);
      expect(isToolAllowedForRole("manageEmployee", Role.MANAGER)).toBe(false);
      expect(isToolAllowedForRole("assignEmployeeRole", Role.MANAGER)).toBe(false);

      // System Admin should have admin tools
      expect(isToolAllowedForRole("manageEmployee", Role.SYSTEM_ADMIN)).toBe(true);
      expect(isToolAllowedForRole("assignEmployeeRole", Role.SYSTEM_ADMIN)).toBe(true);
      expect(isToolAllowedForRole("manageLeavePolicy", Role.SYSTEM_ADMIN)).toBe(true);
    });

    it("returns the exact set of permitted tool definitions for each role via getToolsForRole", () => {
      const empTools = getToolsForRole(Role.EMPLOYEE);
      expect(empTools.map((t) => t.name)).toContain("getMyProfile");
      expect(empTools.map((t) => t.name)).toContain("searchCompanyDocuments");
      expect(empTools.map((t) => t.name)).not.toContain("getMyTeam");

      const mgrTools = getToolsForRole(Role.MANAGER);
      expect(mgrTools.map((t) => t.name)).toContain("getMyTeam");
      expect(mgrTools.map((t) => t.name)).not.toContain("manageEmployee");

      const adminTools = getToolsForRole(Role.SYSTEM_ADMIN);
      expect(adminTools.map((t) => t.name)).toContain("manageEmployee");
      expect(adminTools.map((t) => t.name)).toContain("manageCompanyDocuments");
    });

    it("marks all mutating consequential tools as requiresConfirmation = true", () => {
      const mutatingTools = [
        "createLeaveRequest",
        "cancelLeaveRequest",
        "requestAttendanceCorrection",
        "approveLeaveRequest",
        "rejectLeaveRequest",
        "manageEmployee",
        "assignEmployeeRole",
        "manageLeavePolicy",
        "decideLeaveRequests",
        "manageCompanyDocuments",
      ];

      for (const name of mutatingTools) {
        const tool = getToolByName(name);
        expect(tool).toBeDefined();
        expect(tool?.requiresConfirmation).toBe(true);
      }
    });

    it("marks read-only inquiry tools as requiresConfirmation = false", () => {
      const readOnlyTools = [
        "getMyProfile",
        "getMyLeaveBalance",
        "getMyLeaveRequests",
        "getMyAttendance",
        "searchCompanyDocuments",
        "getMyTeam",
        "getTeamAttendance",
        "searchEmployees",
        "getEmployeeDetails",
      ];

      for (const name of readOnlyTools) {
        const tool = getToolByName(name);
        expect(tool).toBeDefined();
        expect(tool?.requiresConfirmation).toBe(false);
      }
    });
  });

  describe("5. Tool Runner & Two-Phase Confirmation", () => {
    it("Phase A: Mutating tool execution halts and returns CONFIRMATION_REQUIRED", async () => {
      vi.mocked(prisma.toolExecution.create).mockResolvedValueOnce({
        id: "exec-pending-1",
        status: ToolStatus.CONFIRMATION_REQUIRED,
      } as any);

      const actor = { id: "user-emp-1", role: Role.EMPLOYEE, employeeId: "emp-1" };
      const result = await runTool(
        actor,
        "createLeaveRequest",
        {
          leaveTypeId: "clv0leavetype00000000000001",
          startDate: "2026-11-01",
          endDate: "2026-11-05",
          reason: "Annual vacation",
        }
      );

      expect(result.status).toBe("CONFIRMATION_REQUIRED");
      expect(result.executionId).toBe("exec-pending-1");
      expect(result.summary).toBeDefined();
      expect(prisma.toolExecution.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: ToolStatus.CONFIRMATION_REQUIRED,
            toolName: "createLeaveRequest",
          }),
        })
      );
    });

    it("Phase B: executeConfirmedOperation executes the persisted action and writes an AI audit log", async () => {
      const mockExecution = {
        id: "exec-pending-1",
        userId: "user-mgr-1",
        toolName: "approveLeaveRequest",
        status: ToolStatus.CONFIRMATION_REQUIRED,
        input: { leaveRequestId: "clv0request000000000000001" },
      };

      vi.mocked(prisma.toolExecution.findUnique).mockResolvedValueOnce(mockExecution as any);
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        id: "user-mgr-1",
        isActive: true,
        role: Role.MANAGER,
      } as any);
      vi.mocked(prisma.leaveRequest.findUnique).mockResolvedValueOnce({
        id: "req-101",
        status: "PENDING",
        startDate: new Date("2026-11-01"),
        endDate: new Date("2026-11-05"),
        days: { toNumber: () => 4 },
        employee: {
          userId: "user-emp-1",
          managerId: "emp-1",
          employeeCode: "EMP-0001",
          user: { name: "John Doe" },
        },
        leaveType: { name: "Annual Vacation" },
      } as any);
      vi.mocked(prisma.toolExecution.update).mockResolvedValueOnce({
        id: "exec-pending-1",
        status: ToolStatus.SUCCESS,
      } as any);

      // Mock the approveLeaveRequest tool execution
      const toolDef = getToolByName("approveLeaveRequest");
      expect(toolDef).toBeDefined();
      const executeSpy = vi.spyOn(toolDef!, "execute").mockResolvedValueOnce({
        requestId: "req-101",
        status: "APPROVED",
        message: "Leave request approved",
      });

      const actor = { id: "user-mgr-1", role: Role.MANAGER, employeeId: "mgr-1" };
      const outcome = await executeConfirmedOperation(actor, "exec-pending-1");

      expect(outcome.success).toBe(true);
      expect(outcome.status).toBe("SUCCESS");
      expect(executeSpy).toHaveBeenCalled();
      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            actorUserId: "user-mgr-1",
            origin: AuditOrigin.AI,
            action: "ai.approveLeaveRequest",
          }),
        })
      );
    });

    it("Phase B rejects cross-user confirmation attempts", async () => {
      vi.mocked(prisma.toolExecution.findUnique).mockResolvedValueOnce({
        id: "exec-pending-1",
        userId: "user-victim",
        toolName: "approveLeaveRequest",
        status: ToolStatus.CONFIRMATION_REQUIRED,
      } as any);

      const attackerActor = { id: "user-attacker", role: Role.MANAGER };
      await expect(
        executeConfirmedOperation(attackerActor, "exec-pending-1")
      ).rejects.toThrow("Forbidden");
    });

    it("rejects unauthorized tool calls directly in tool runner", async () => {
      vi.mocked(prisma.toolExecution.create).mockResolvedValueOnce({
        id: "exec-denied-1",
        status: ToolStatus.DENIED,
      } as any);

      const employeeActor = { id: "user-emp-1", role: Role.EMPLOYEE };
      const result = await runTool(employeeActor, "assignEmployeeRole", {
        targetUserId: "target-1",
        newRole: "MANAGER",
      });

      expect(result.status).toBe("DENIED");
      expect(result.error).toContain("Permission denied");
    });
  });

  describe("6. Sliding-Window Rate Limiting", () => {
    it("allows requests under the maximum and throttles when limit is reached", () => {
      const userId = "test-user-rate-limit";
      const config = { maxRequests: 3, windowSeconds: 60 };

      // First 3 requests must succeed
      expect(checkRateLimit(userId, config).success).toBe(true);
      expect(checkRateLimit(userId, config).success).toBe(true);
      expect(checkRateLimit(userId, config).success).toBe(true);

      // 4th request must be throttled
      const throttled = checkRateLimit(userId, config);
      expect(throttled.success).toBe(false);
      expect(throttled.remaining).toBe(0);
      expect(throttled.resetInSeconds).toBeGreaterThan(0);

      // Reset clears the limit
      resetRateLimit(userId);
      expect(checkRateLimit(userId, config).success).toBe(true);
    });
  });

  describe("7. Conversation Management & Chat Service", () => {
    it("creates conversations and truncates titles to 60 characters", async () => {
      const longTitle = "A".repeat(100);
      (vi.mocked(prisma.conversation.create) as any).mockImplementationOnce(({ data }: any) => {
        return Promise.resolve({ id: "conv-1", ...data });
      });

      const conv = await createConversation("user-1", longTitle);
      expect(conv.title).toHaveLength(60);
      expect(conv.userId).toBe("user-1");
    });

    it("retrieves recent conversation messages in chronological order", async () => {
      vi.mocked(prisma.chatMessage.findMany).mockResolvedValueOnce([
        { id: "m2", content: "Second", createdAt: new Date("2026-10-16T12:01:00Z") },
        { id: "m1", content: "First", createdAt: new Date("2026-10-16T12:00:00Z") },
      ] as any);

      const recent = await getRecentMessagesForContext("conv-1", 10);
      expect(recent).toHaveLength(2);
      expect(recent[0].content).toBe("First");
      expect(recent[1].content).toBe("Second");
    });

    it("enforces ownership when retrieving a conversation", async () => {
      vi.mocked(prisma.conversation.findUnique).mockResolvedValueOnce({
        id: "conv-private",
        userId: "user-owner",
        messages: [],
        executions: [],
      } as any);

      await expect(
        getConversation("user-intruder", "conv-private")
      ).rejects.toThrow("Forbidden");
    });

    it("saves user messages and auto-updates the conversation title from the first message", async () => {
      vi.mocked(prisma.conversation.findUnique).mockResolvedValueOnce({
        id: "conv-1",
        userId: "user-1",
        title: "New Conversation",
      } as any);

      vi.mocked(prisma.chatMessage.create).mockResolvedValueOnce({
        id: "msg-1",
        conversationId: "conv-1",
        role: ChatRole.USER,
        content: "What is my remaining leave balance?",
      } as any);

      vi.mocked(prisma.conversation.update).mockResolvedValueOnce({
        id: "conv-1",
        title: "What is my remaining leave balance?",
      } as any);

      const msg = await saveUserMessage("conv-1", "user-1", "What is my remaining leave balance?");
      expect(msg.content).toBe("What is my remaining leave balance?");

      expect(prisma.conversation.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "conv-1" },
          data: expect.objectContaining({
            title: "What is my remaining leave balance?",
          }),
        })
      );
    });

    it("saves assistant messages with citation metadata", async () => {
      const sources = [
        { documentId: "doc-1", title: "HR Policy", page: 3 },
      ];

      vi.mocked(prisma.chatMessage.create).mockResolvedValueOnce({
        id: "msg-2",
        conversationId: "conv-1",
        role: ChatRole.ASSISTANT,
        content: "You have 15 days of annual leave remaining [HR Policy, p.3].",
        sources,
      } as any);

      await saveAssistantMessage("conv-1", "You have 15 days of annual leave remaining [HR Policy, p.3].", sources);

      expect(prisma.chatMessage.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            conversationId: "conv-1",
            role: ChatRole.ASSISTANT,
            sources,
          }),
        })
      );
    });
  });
});
