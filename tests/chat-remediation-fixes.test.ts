import { describe, it, expect, vi, beforeEach } from "vitest";
import { Role } from "@prisma/client";
import { createLeaveRequestInputSchema } from "@/lib/validations/chat";
import { getSystemPrompt } from "@/lib/ai/prompts";
import { createLeaveRequestTool } from "@/lib/ai/tools/employee";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/prisma", () => {
  const mockPrisma = {
    toolExecution: {
      create: vi.fn().mockResolvedValue({ id: "exec-1" }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    user: { findUnique: vi.fn() },
    leaveType: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    leaveBalance: {
      findUnique: vi.fn(),
    },
    employee: {
      findUnique: vi.fn(),
    },
    leaveRequest: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    workSchedule: { findFirst: vi.fn().mockResolvedValue(null) },
    holiday: { findMany: vi.fn().mockResolvedValue([]) },
    auditLog: { create: vi.fn() },
  };
  return { prisma: mockPrisma, default: mockPrisma };
});

describe("Remediation Fixes for User-Reported Issues", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Issue 2: Leave Application by Category Name and Balance ID", () => {
    it("validates leaveTypeId accepting either CUID or category name string", () => {
      const validCuid = createLeaveRequestInputSchema.safeParse({
        leaveTypeId: "clv0leavetype00000000000001",
        startDate: "2026-11-02",
        endDate: "2026-11-03",
      });
      expect(validCuid.success).toBe(true);

      const validName = createLeaveRequestInputSchema.safeParse({
        leaveTypeId: "casual",
        startDate: "2026-11-02",
        endDate: "2026-11-03",
      });
      expect(validName.success).toBe(true);

      const empty = createLeaveRequestInputSchema.safeParse({
        leaveTypeId: "",
        startDate: "2026-11-02",
        endDate: "2026-11-03",
      });
      expect(empty.success).toBe(false);
    });

    it("preflight resolves leaveType by category name (e.g. 'casual') and normalizes leaveTypeId", async () => {
      vi.mocked(prisma.leaveType.findUnique).mockResolvedValue(null);
      vi.mocked(prisma.leaveType.findFirst).mockResolvedValue({
        id: "cuid-casual-leave-type",
        name: "Casual Leave",
        isActive: true,
        halfDaySupported: true,
        requiresNote: false,
        defaultDaysPerYear: 12 as any,
      } as any);

      vi.mocked(prisma.employee.findUnique).mockResolvedValue({
        id: "emp-1",
        employeeCode: "EMP001",
        user: { name: "John Doe" },
      } as any);

      vi.mocked(prisma.leaveRequest.findFirst).mockResolvedValue(null);

      const input = {
        leaveTypeId: "casual",
        startDate: "2026-11-02",
        endDate: "2026-11-03",
        halfDay: "NONE" as any,
      };

      const preflightResult = await createLeaveRequestTool.preflight(
        { id: "user-1", role: Role.EMPLOYEE },
        input
      );

      expect(preflightResult.summary).toContain("Casual Leave");
      expect(input.leaveTypeId).toBe("cuid-casual-leave-type");
    });
  });

  describe("Issue 5: AI System Prompt Strict Domain Boundaries", () => {
    it("includes explicit domain restrictions refusing Python, Java, programming code and off-topic requests", () => {
      const prompt = getSystemPrompt({
        name: "Test Employee",
        role: Role.EMPLOYEE,
        email: "test@company.com",
      });

      expect(prompt).toContain("Strict Domain Boundaries & Refusal Policy");
      expect(prompt).toContain("NO PROGRAMMING OR CODE GENERATION");
      expect(prompt).toContain("Python");
      expect(prompt).toContain("Java");
      expect(prompt).toContain("NO GENERAL HOMEWORK / ACADEMICS / OFF-TOPIC QUESTIONS");
    });
  });
});
