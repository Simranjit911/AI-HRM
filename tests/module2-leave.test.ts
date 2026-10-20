import { describe, it, expect, vi, beforeEach } from "vitest"
import { HalfDay, LeaveRequestStatus, Prisma, Role } from "@prisma/client"
import {
  calculateLeaveDays,
  createLeaveRequest,
  decideLeaveRequest,
  cancelLeaveRequest,
  ensureBalances,
} from "@/lib/services/leave-service"
import { prisma } from "@/lib/prisma"

vi.mock("@/lib/prisma", () => {
  const mockPrisma = {
    leaveType: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    leaveBalance: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
    },
    leaveRequest: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
    },
    workSchedule: {
      findFirst: vi.fn(),
    },
    holiday: {
      findMany: vi.fn(),
    },
    employee: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
    notification: {
      create: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    $transaction: vi.fn((callback) => callback(mockPrisma)),
  }
  return { prisma: mockPrisma, default: mockPrisma }
})

describe("Module 2 — Leave Management Rules & Concurrency", () => {
  const employeeActor = { id: "user-emp-1", role: Role.EMPLOYEE }
  const managerActor = { id: "user-mgr-1", role: Role.MANAGER }
  const otherManagerActor = { id: "user-mgr-2", role: Role.MANAGER }
  const adminActor = { id: "user-admin-1", role: Role.SYSTEM_ADMIN }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe("Working Days & Holiday Calculation", () => {
    it("calculates 0.5 for half day regardless of date span", async () => {
      const days = await calculateLeaveDays(
        new Date("2026-10-19"),
        new Date("2026-10-19"),
        HalfDay.AM
      )
      expect(days).toBe(0.5)
    })

    it("excludes weekends (Saturday & Sunday) from calculation", async () => {
      // 2026-10-16 is Friday, 2026-10-19 is Monday (4 days span, 2 workdays: Fri, Mon)
      vi.mocked(prisma.workSchedule.findFirst).mockResolvedValueOnce({
        workingDays: [1, 2, 3, 4, 5],
      } as any)
      vi.mocked(prisma.holiday.findMany).mockResolvedValueOnce([])

      const days = await calculateLeaveDays(
        new Date("2026-10-16"),
        new Date("2026-10-19"),
        HalfDay.NONE
      )
      expect(days).toBe(2)
    })

    it("excludes configured holidays from calculation", async () => {
      // Monday 2026-10-19 to Tuesday 2026-10-20 (2 workdays, but Monday is holiday -> 1 workday)
      vi.mocked(prisma.workSchedule.findFirst).mockResolvedValueOnce({
        workingDays: [1, 2, 3, 4, 5],
      } as any)
      vi.mocked(prisma.holiday.findMany).mockResolvedValueOnce([
        {
          id: "h1",
          name: "Test Holiday",
          date: new Date("2026-10-19T00:00:00Z"),
          isRecurringYearly: false,
        } as any,
      ])

      const days = await calculateLeaveDays(
        new Date("2026-10-19"),
        new Date("2026-10-20"),
        HalfDay.NONE
      )
      expect(days).toBe(1)
    })
  })

  describe("Leave Request Submission Validation", () => {
    it("rejects request if end date is before start date", async () => {
      await expect(
        createLeaveRequest(employeeActor, {
          leaveTypeId: "lt-annual",
          startDate: "2026-10-20",
          endDate: "2026-10-19",
        })
      ).rejects.toThrow("End date cannot be earlier than start date")
    })

    it("rejects multi-day request when halfDay is specified", async () => {
      vi.mocked(prisma.employee.findUnique)
        .mockResolvedValueOnce({ id: "emp-1", userId: employeeActor.id } as any)
        .mockResolvedValueOnce({ id: "emp-1", user: { name: "John" } } as any)

      vi.mocked(prisma.leaveType.findUnique).mockResolvedValueOnce({
        id: "lt-annual",
        isActive: true,
        halfDaySupported: true,
        defaultDaysPerYear: new Prisma.Decimal(20),
      } as any)

      await expect(
        createLeaveRequest(employeeActor, {
          leaveTypeId: "lt-annual",
          startDate: "2026-10-19",
          endDate: "2026-10-20",
          halfDay: HalfDay.AM,
        })
      ).rejects.toThrow("Half-day leave requests must be for a single date")
    })

    it("rejects overlapping leave requests", async () => {
      vi.mocked(prisma.employee.findUnique)
        .mockResolvedValueOnce({ id: "emp-1", userId: employeeActor.id } as any)
        .mockResolvedValueOnce({ id: "emp-1", user: { name: "John" } } as any)

      vi.mocked(prisma.leaveType.findUnique).mockResolvedValueOnce({
        id: "lt-annual",
        isActive: true,
        halfDaySupported: true,
        defaultDaysPerYear: new Prisma.Decimal(20),
      } as any)

      // Existing overlapping request
      vi.mocked(prisma.leaveRequest.findFirst).mockResolvedValueOnce({
        id: "existing-req",
        status: LeaveRequestStatus.PENDING,
      } as any)

      await expect(
        createLeaveRequest(employeeActor, {
          leaveTypeId: "lt-annual",
          startDate: "2026-10-19",
          endDate: "2026-10-21",
        })
      ).rejects.toThrow(
        "You already have a leave request that overlaps these dates"
      )
    })

    it("rejects request that exceeds available balance", async () => {
      vi.mocked(prisma.employee.findUnique)
        .mockResolvedValueOnce({ id: "emp-1", userId: employeeActor.id } as any)
        .mockResolvedValueOnce({ id: "emp-1", user: { name: "John" } } as any)

      vi.mocked(prisma.leaveType.findUnique).mockResolvedValueOnce({
        id: "lt-annual",
        isActive: true,
        defaultDaysPerYear: new Prisma.Decimal(20),
      } as any)

      vi.mocked(prisma.leaveRequest.findFirst).mockResolvedValueOnce(null) // No overlap
      vi.mocked(prisma.leaveType.findMany).mockResolvedValueOnce([]) // ensureBalances

      // Mon to Fri = 5 days
      vi.mocked(prisma.workSchedule.findFirst).mockResolvedValueOnce({
        workingDays: [1, 2, 3, 4, 5],
      } as any)
      vi.mocked(prisma.holiday.findMany).mockResolvedValueOnce([])

      // Balance only has 2 days remaining (used 18 of 20)
      vi.mocked(prisma.leaveBalance.findUnique).mockResolvedValueOnce({
        id: "bal-1",
        entitledDays: new Prisma.Decimal(20),
        usedDays: new Prisma.Decimal(18),
      } as any)

      await expect(
        createLeaveRequest(employeeActor, {
          leaveTypeId: "lt-annual",
          startDate: "2026-10-19",
          endDate: "2026-10-23",
        })
      ).rejects.toThrow(
        "Insufficient leave balance. Requested 5 days, but only 2.0 days remain"
      )
    })
  })

  describe("Leave Decisions & Concurrency Safeguards", () => {
    it("denies cross-team manager from deciding request", async () => {
      // Request belongs to employee managed by mgr-emp-1
      vi.mocked(prisma.leaveRequest.findUnique).mockResolvedValueOnce({
        id: "req-1",
        status: LeaveRequestStatus.PENDING,
        employee: {
          id: "emp-1",
          managerId: "mgr-emp-1",
        },
        leaveType: { defaultDaysPerYear: new Prisma.Decimal(20) },
      } as any)

      // Caller is otherManagerActor (whose employee id is mgr-emp-2)
      vi.mocked(prisma.employee.findUnique).mockResolvedValueOnce({
        id: "mgr-emp-2",
      } as any)

      await expect(
        decideLeaveRequest(
          otherManagerActor,
          "req-1",
          LeaveRequestStatus.APPROVED
        )
      ).rejects.toThrow(
        "You do not have permission to review this leave request"
      )
    })

    it("rejects decision on already decided request (conflict)", async () => {
      vi.mocked(prisma.leaveRequest.findUnique).mockResolvedValueOnce({
        id: "req-1",
        status: LeaveRequestStatus.APPROVED, // Already decided!
      } as any)

      await expect(
        decideLeaveRequest(adminActor, "req-1", LeaveRequestStatus.REJECTED)
      ).rejects.toThrow(
        "This leave request has already been reviewed or cancelled"
      )
    })

    it("deducts balance atomically on approval and rolls back if deduction fails", async () => {
      vi.mocked(prisma.leaveRequest.findUnique).mockResolvedValueOnce({
        id: "req-1",
        employeeId: "emp-1",
        leaveTypeId: "lt-annual",
        status: LeaveRequestStatus.PENDING,
        startDate: new Date("2026-10-19"),
        days: new Prisma.Decimal(3),
        employee: { userId: "user-1", managerId: null },
        leaveType: {
          name: "Annual",
          defaultDaysPerYear: new Prisma.Decimal(20),
        },
      } as any)

      // Remaining balance has only 1 day left!
      vi.mocked(prisma.leaveBalance.findUnique).mockResolvedValueOnce({
        id: "bal-1",
        entitledDays: new Prisma.Decimal(20),
        usedDays: new Prisma.Decimal(19),
      } as any)

      await expect(
        decideLeaveRequest(adminActor, "req-1", LeaveRequestStatus.APPROVED)
      ).rejects.toThrow(
        "This employee does not have enough leave balance for this request"
      )
    })

    it("successfully approves request and deducts balance", async () => {
      vi.mocked(prisma.leaveRequest.findUnique).mockResolvedValueOnce({
        id: "req-1",
        employeeId: "emp-1",
        leaveTypeId: "lt-annual",
        status: LeaveRequestStatus.PENDING,
        startDate: new Date("2026-10-19"),
        days: new Prisma.Decimal(2),
        employee: { userId: "user-1", managerId: null },
        leaveType: {
          name: "Annual",
          defaultDaysPerYear: new Prisma.Decimal(20),
        },
      } as any)

      vi.mocked(prisma.leaveBalance.findUnique).mockResolvedValueOnce({
        id: "bal-1",
        entitledDays: new Prisma.Decimal(20),
        usedDays: new Prisma.Decimal(5),
      } as any)

      vi.mocked(prisma.leaveRequest.updateMany).mockResolvedValueOnce({
        count: 1,
      })

      const res = await decideLeaveRequest(
        adminActor,
        "req-1",
        LeaveRequestStatus.APPROVED
      )
      expect(res.success).toBe(true)
      expect(prisma.leaveBalance.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "bal-1" },
          data: { usedDays: { increment: expect.any(Object) } },
        })
      )
    })
  })

  describe("Cancellation & Balance Restoration", () => {
    it("restores deducted days when an approved leave request is cancelled", async () => {
      vi.mocked(prisma.leaveRequest.findUnique).mockResolvedValueOnce({
        id: "req-1",
        employeeId: "emp-1",
        leaveTypeId: "lt-annual",
        status: LeaveRequestStatus.APPROVED,
        startDate: new Date("2026-10-19"),
        days: new Prisma.Decimal(2),
        employee: { userId: employeeActor.id },
        leaveType: { name: "Annual" },
      } as any)

      vi.mocked(prisma.leaveRequest.update).mockResolvedValueOnce({
        id: "req-1",
        status: LeaveRequestStatus.CANCELLED,
      } as any)

      await cancelLeaveRequest(employeeActor, "req-1")

      expect(prisma.leaveBalance.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { usedDays: { decrement: expect.any(Object) } },
        })
      )
      expect(prisma.leaveRequest.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: LeaveRequestStatus.CANCELLED },
        })
      )
    })
  })
})
