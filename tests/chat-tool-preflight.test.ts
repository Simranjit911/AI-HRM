import { describe, it, expect, vi, beforeEach } from "vitest"
import { Role, ToolStatus } from "@prisma/client"
import { runTool, executeConfirmedOperation } from "@/lib/ai/tool-runner"
import { prisma } from "@/lib/prisma"

const LEAVE_TYPE_ID = "clv0leavetype00000000000001"
const LEAVE_REQUEST_ID = "clv0request000000000000001"

vi.mock("@/lib/prisma", () => {
  const mockPrisma = {
    toolExecution: {
      create: vi.fn().mockResolvedValue({ id: "exec-1" }),
      findUnique: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    user: { findUnique: vi.fn() },
    leaveType: { findUnique: vi.fn(), findFirst: vi.fn() },
    leaveBalance: { findUnique: vi.fn().mockResolvedValue(null) },
    employee: { findUnique: vi.fn() },
    leaveRequest: { findUnique: vi.fn(), findMany: vi.fn() },
    workSchedule: { findFirst: vi.fn().mockResolvedValue(null) },
    holiday: { findMany: vi.fn().mockResolvedValue([]) },
    auditLog: { create: vi.fn() },
  }
  return { prisma: mockPrisma, default: mockPrisma }
})

describe("AI Tool Pre-Flight & Confirmation Integrity", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(prisma.toolExecution.updateMany).mockResolvedValue({
      count: 1,
    } as any)
    vi.mocked(prisma.toolExecution.create).mockResolvedValue({
      id: "exec-1",
    } as any)
  })

  describe("Phase A pre-flight validation", () => {
    it("fails pre-flight validation without creating a confirmation card", async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        isActive: true,
        role: Role.EMPLOYEE,
      } as any)
      vi.mocked(prisma.leaveType.findUnique).mockResolvedValue({
        id: LEAVE_TYPE_ID,
        name: "Annual Vacation",
        isActive: false,
      } as any)

      const result = await runTool(
        { id: "user-1", role: Role.EMPLOYEE },
        "createLeaveRequest",
        {
          leaveTypeId: LEAVE_TYPE_ID,
          startDate: "2026-11-02",
          endDate: "2026-11-04",
        }
      )

      expect(result.status).toBe("FAILED")
      expect(result.error).toContain("This leave type is not available")
      expect(prisma.toolExecution.create).toHaveBeenCalledTimes(1)
      expect(prisma.toolExecution.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: ToolStatus.FAILED,
            toolName: "createLeaveRequest",
          }),
        })
      )
      expect(prisma.toolExecution.create).not.toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: ToolStatus.CONFIRMATION_REQUIRED,
          }),
        })
      )
    })

    it("classifies authorization pre-flight failures as DENIED", async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        isActive: true,
        role: Role.EMPLOYEE,
      } as any)
      vi.mocked(prisma.leaveRequest.findUnique).mockResolvedValue({
        id: LEAVE_REQUEST_ID,
        status: "PENDING",
        startDate: new Date("2026-11-02"),
        endDate: new Date("2026-11-04"),
        days: { toNumber: () => 3 },
        leaveType: { name: "Annual Vacation" },
        employee: { userId: "someone-else", user: { name: "Other Person" } },
      } as any)

      const result = await runTool(
        { id: "user-1", role: Role.EMPLOYEE },
        "cancelLeaveRequest",
        { leaveRequestId: LEAVE_REQUEST_ID }
      )

      expect(result.status).toBe("DENIED")
      expect(result.error).toContain("permission")
      expect(prisma.toolExecution.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: ToolStatus.DENIED }),
        })
      )
    })

    it("denies inactive accounts before any role or tool work", async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        isActive: false,
        role: Role.EMPLOYEE,
      } as any)

      const result = await runTool(
        { id: "user-1", role: Role.EMPLOYEE },
        "getMyProfile",
        {}
      )

      expect(result.status).toBe("DENIED")
      expect(result.error).toContain("no longer active")
      expect(prisma.toolExecution.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: ToolStatus.DENIED,
            errorMessage: "Account is inactive or no longer exists",
          }),
        })
      )
    })
  })

  describe("Phase B confirmation integrity", () => {
    it("re-runs pre-flight and fails if the target state changed", async () => {
      vi.mocked(prisma.toolExecution.findUnique).mockResolvedValue({
        id: "exec-b",
        userId: "user-1",
        toolName: "cancelLeaveRequest",
        status: ToolStatus.CONFIRMATION_REQUIRED,
        input: { leaveRequestId: LEAVE_REQUEST_ID },
      } as any)
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        isActive: true,
        role: Role.EMPLOYEE,
      } as any)
      vi.mocked(prisma.leaveRequest.findUnique).mockResolvedValue({
        id: LEAVE_REQUEST_ID,
        status: "CANCELLED",
        startDate: new Date("2026-11-02"),
        endDate: new Date("2026-11-04"),
        days: { toNumber: () => 3 },
        leaveType: { name: "Annual Vacation" },
        employee: { userId: "user-1", user: { name: "John Doe" } },
      } as any)

      const outcome = await executeConfirmedOperation(
        { id: "user-1", role: Role.EMPLOYEE },
        "exec-b"
      )

      expect(outcome.success).toBe(false)
      expect(outcome.status).toBe("FAILED")
      expect(outcome.error).toContain("already cancelled")
      expect(prisma.toolExecution.updateMany).toHaveBeenCalled()
      expect(prisma.toolExecution.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: ToolStatus.FAILED }),
        })
      )
    })

    it("rejects a concurrent confirmation when the atomic claim is lost", async () => {
      vi.mocked(prisma.toolExecution.findUnique).mockResolvedValue({
        id: "exec-race",
        userId: "user-1",
        toolName: "approveLeaveRequest",
        status: ToolStatus.CONFIRMATION_REQUIRED,
        input: { leaveRequestId: LEAVE_REQUEST_ID },
      } as any)
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        isActive: true,
        role: Role.MANAGER,
      } as any)
      vi.mocked(prisma.toolExecution.updateMany).mockResolvedValueOnce({
        count: 0,
      } as any)

      await expect(
        executeConfirmedOperation(
          { id: "user-1", role: Role.MANAGER },
          "exec-race"
        )
      ).rejects.toThrow(/Conflict/)
    })

    it("rejects denial when the confirmation was already resolved", async () => {
      vi.mocked(prisma.toolExecution.findUnique).mockResolvedValue({
        id: "exec-deny",
        userId: "user-1",
        toolName: "approveLeaveRequest",
        status: ToolStatus.CONFIRMATION_REQUIRED,
        input: { leaveRequestId: LEAVE_REQUEST_ID },
      } as any)
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        isActive: true,
        role: Role.MANAGER,
      } as any)
      vi.mocked(prisma.toolExecution.updateMany).mockResolvedValueOnce({
        count: 0,
      } as any)

      await expect(
        executeConfirmedOperation(
          { id: "user-1", role: Role.MANAGER },
          "exec-deny",
          "deny"
        )
      ).rejects.toThrow(/already been resolved/)
    })
  })

  describe("Pending leave resolver scoping", () => {
    const baseRow = {
      id: LEAVE_REQUEST_ID,
      status: "PENDING",
      startDate: new Date("2026-11-02"),
      endDate: new Date("2026-11-04"),
      days: { toNumber: () => 3 },
      leaveType: { name: "Annual Vacation" },
      employee: {
        employeeCode: "EMP-0042",
        department: { name: "Engineering" },
        user: { name: "Jane Smith", email: "jane@example.com" },
      },
    }

    it("AND-combines the search filter with the manager scope and maps matches", async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        isActive: true,
        role: Role.MANAGER,
      } as any)
      vi.mocked(prisma.leaveRequest.findMany).mockResolvedValue([
        baseRow,
      ] as any)

      const result = await runTool(
        { id: "mgr-1", role: Role.MANAGER },
        "findPendingLeaveRequest",
        { employeeQuery: "Jane" }
      )

      expect(result.status).toBe("SUCCESS")
      const output = result.output as any
      expect(output.matchesCount).toBe(1)
      expect(output.guidance).toContain("Exactly one")
      expect(output.requests[0].employeeName).toBe("Jane Smith")

      const call = vi.mocked(prisma.leaveRequest.findMany).mock
        .calls[0][0] as any
      expect(call.where.status).toBe("PENDING")
      expect(Array.isArray(call.where.employee.AND)).toBe(true)
      const combined = call.where.employee.AND as any[]
      expect(combined.some((f) => f.OR?.some((o: any) => o.employeeCode))).toBe(
        true
      )
      expect(
        combined.some((f) =>
          f.OR?.some((o: any) => o.manager?.userId === "mgr-1")
        )
      ).toBe(true)
    })

    it("reports ambiguity when multiple pending requests match", async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        isActive: true,
        role: Role.MANAGER,
      } as any)
      vi.mocked(prisma.leaveRequest.findMany).mockResolvedValue([
        baseRow,
        { ...baseRow, id: "clv0request000000000000002" },
      ] as any)

      const result = await runTool(
        { id: "mgr-1", role: Role.MANAGER },
        "findPendingLeaveRequest",
        { employeeQuery: "Jane" }
      )

      const output = result.output as any
      expect(output.matchesCount).toBe(2)
      expect(output.guidance).toContain("Multiple")
    })
  })
})
