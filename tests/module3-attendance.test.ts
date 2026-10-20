import { describe, it, expect, vi, beforeEach } from "vitest"
import {
  AttendanceEventType,
  AttendanceSource,
  CorrectionStatus,
  NotificationType,
  Role,
} from "@prisma/client"
import {
  checkIn,
  checkOut,
  createCorrectionRequest,
  decideCorrectionRequest,
  getOrgDateTime,
  parseOrgDateOnly,
} from "@/lib/services/attendance-service"
import { prisma } from "@/lib/prisma"

vi.mock("@/lib/prisma", () => {
  const mockPrisma = {
    employee: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
    },
    attendanceRecord: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    attendanceEvent: {
      create: vi.fn(),
    },
    workSchedule: {
      findFirst: vi.fn(),
    },
    attendanceCorrectionRequest: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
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

describe("Module 3 — Attendance & Time Tracking Rules", () => {
  const employeeActor = { id: "user-emp-1", role: Role.EMPLOYEE }
  const managerActor = { id: "user-mgr-1", role: Role.MANAGER }
  const adminActor = { id: "user-admin-1", role: Role.SYSTEM_ADMIN }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe("Timezone Boundary Conversion", () => {
    it("converts timestamp to correct ORG_TIMEZONE date and time", () => {
      // 2026-10-15T09:30:00Z in UTC
      const date = new Date("2026-10-15T09:30:00Z")
      const orgTime = getOrgDateTime(date, "UTC")
      expect(orgTime.year).toBe(2026)
      expect(orgTime.month).toBe(10)
      expect(orgTime.day).toBe(15)
      expect(orgTime.hour).toBe(9)
      expect(orgTime.minute).toBe(30)
      expect(orgTime.timeMinutes).toBe(9 * 60 + 30)
    })

    it("parses a YYYY-MM-DD date into UTC-midnight date-only", () => {
      const parsed = parseOrgDateOnly("2026-10-18")
      expect(parsed.toISOString()).toBe("2026-10-18T00:00:00.000Z")
    })

    it("keeps the org-local calendar day for negative UTC offsets", () => {
      const orgTime = getOrgDateTime(
        new Date("2026-10-18T05:30:00Z"),
        "America/New_York"
      )
      expect(orgTime.year).toBe(2026)
      expect(orgTime.month).toBe(10)
      expect(orgTime.day).toBe(18)
      expect(orgTime.hour).toBe(1)
      expect(orgTime.minute).toBe(30)
    })
  })

  describe("Check-In Safeguards", () => {
    it("rejects duplicate check-in on the same date for the employee", async () => {
      vi.mocked(prisma.employee.findUnique).mockResolvedValueOnce({
        id: "emp-1",
        userId: employeeActor.id,
      } as any)

      // Existing check-in record for today
      vi.mocked(prisma.attendanceRecord.findFirst).mockResolvedValueOnce({
        id: "rec-today",
        date: new Date(),
        source: AttendanceSource.ORIGINAL,
      } as any)

      await expect(checkIn(employeeActor)).rejects.toThrow(
        "You have already checked in for today"
      )
    })

    it("appends check-in event and tags late arrival when after schedule + grace", async () => {
      vi.mocked(prisma.employee.findUnique).mockResolvedValueOnce({
        id: "emp-1",
        userId: employeeActor.id,
      } as any)

      vi.mocked(prisma.attendanceRecord.findFirst).mockResolvedValueOnce(null) // No previous check-in

      // Work schedule starts at 08:00 with 10 min grace period
      // Current time is after 08:10 -> Late!
      vi.mocked(prisma.workSchedule.findFirst).mockResolvedValueOnce({
        startTime: "06:00",
        endTime: "14:00",
        graceMinutes: 10,
      } as any)

      vi.mocked(prisma.attendanceRecord.create).mockResolvedValueOnce({
        id: "new-rec",
        isLate: true,
      } as any)

      const record = await checkIn(employeeActor)
      expect(record.isLate).toBe(true)
      expect(prisma.attendanceEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: AttendanceEventType.CHECK_IN,
          }),
        })
      )
    })
  })

  describe("Check-Out Safeguards", () => {
    it("rejects check-out when there is no active open check-in record", async () => {
      vi.mocked(prisma.employee.findUnique).mockResolvedValueOnce({
        id: "emp-1",
        userId: employeeActor.id,
      } as any)

      vi.mocked(prisma.attendanceRecord.findFirst).mockResolvedValueOnce(null)

      await expect(checkOut(employeeActor)).rejects.toThrow(
        "You do not have an active check-in to check out from"
      )
    })

    it("calculates worked minutes subtracting break minutes and appends event", async () => {
      vi.mocked(prisma.employee.findUnique).mockResolvedValueOnce({
        id: "emp-1",
        userId: employeeActor.id,
      } as any)

      const checkInTime = new Date(Date.now() - 4 * 60 * 60 * 1000) // 4 hours ago (240 min)
      vi.mocked(prisma.attendanceRecord.findFirst).mockResolvedValueOnce({
        id: "open-rec",
        checkInAt: checkInTime,
        checkOutAt: null,
        breakMinutes: 30, // 30 min break
      } as any)

      vi.mocked(prisma.workSchedule.findFirst).mockResolvedValueOnce({
        endTime: "17:00",
      } as any)

      vi.mocked(prisma.attendanceRecord.update).mockImplementationOnce(((
        args: any
      ) => {
        return Promise.resolve(args.data)
      }) as any)

      const updated = await checkOut(employeeActor)
      // Expected worked minutes: ~240 - 30 = ~210 min
      expect(updated.workedMinutes).toBeGreaterThanOrEqual(209)
      expect(updated.workedMinutes).toBeLessThanOrEqual(211)
      expect(prisma.attendanceEvent.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: AttendanceEventType.CHECK_OUT,
          }),
        })
      )
    })
  })

  describe("Attendance Correction Workflow & Preservation", () => {
    it("creates a pending correction request", async () => {
      vi.mocked(prisma.attendanceRecord.findUnique).mockResolvedValueOnce({
        id: "rec-1",
        employee: { userId: employeeActor.id },
      } as any)

      vi.mocked(
        prisma.attendanceCorrectionRequest.create
      ).mockResolvedValueOnce({
        id: "corr-1",
        status: CorrectionStatus.PENDING,
      } as any)

      const res = await createCorrectionRequest(employeeActor, {
        attendanceRecordId: "rec-1",
        reason: "Forgot to clock out before leaving office",
      })

      expect(res.status).toBe(CorrectionStatus.PENDING)
    })

    it("notifies the employee's manager when a correction is requested", async () => {
      vi.mocked(prisma.attendanceRecord.findUnique).mockResolvedValueOnce({
        id: "rec-1",
        date: new Date("2026-10-14T00:00:00Z"),
        employee: {
          userId: employeeActor.id,
          user: { name: "Aarav Sharma" },
          manager: { userId: managerActor.id },
        },
      } as any)

      vi.mocked(
        prisma.attendanceCorrectionRequest.create
      ).mockResolvedValueOnce({
        id: "corr-1",
        status: CorrectionStatus.PENDING,
      } as any)

      await createCorrectionRequest(employeeActor, {
        attendanceRecordId: "rec-1",
        reason: "Forgot to clock out before leaving office",
      })

      expect(prisma.notification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            recipientUserId: managerActor.id,
            type: NotificationType.CORRECTION_DECISION,
            linkUrl: "/attendance",
            dedupeKey: "correction_request_corr-1",
          }),
        })
      )
    })

    it("does not notify when the employee has no manager", async () => {
      vi.mocked(prisma.attendanceRecord.findUnique).mockResolvedValueOnce({
        id: "rec-1",
        date: new Date("2026-10-14T00:00:00Z"),
        employee: {
          userId: employeeActor.id,
          user: { name: "Aarav Sharma" },
          manager: null,
        },
      } as any)

      vi.mocked(
        prisma.attendanceCorrectionRequest.create
      ).mockResolvedValueOnce({
        id: "corr-1",
        status: CorrectionStatus.PENDING,
      } as any)

      await createCorrectionRequest(employeeActor, {
        attendanceRecordId: "rec-1",
        reason: "Forgot to clock out before leaving office",
      })

      expect(prisma.notification.create).not.toHaveBeenCalled()
    })

    it("on correction approval: preserves original and creates linked CORRECTED record", async () => {
      const originalDate = new Date("2026-10-14T00:00:00Z")
      const originalCheckIn = new Date("2026-10-14T09:05:00Z")
      const correctedCheckOut = new Date("2026-10-14T17:00:00Z")

      vi.mocked(
        prisma.attendanceCorrectionRequest.findUnique
      ).mockResolvedValueOnce({
        id: "corr-1",
        status: CorrectionStatus.PENDING,
        requestedById: employeeActor.id,
        requestedCheckIn: null, // Keeps original checkIn
        requestedCheckOut: correctedCheckOut,
        attendanceRecord: {
          id: "original-rec-1",
          employeeId: "emp-1",
          date: originalDate,
          checkInAt: originalCheckIn,
          checkOutAt: null, // was missing
          breakMinutes: 0,
          employee: {
            managerId: null,
          },
        },
      } as any)

      vi.mocked(prisma.workSchedule.findFirst).mockResolvedValueOnce({
        startTime: "09:00",
        endTime: "17:00",
        graceMinutes: 10,
      } as any)

      await decideCorrectionRequest(
        adminActor,
        "corr-1",
        "APPROVED",
        "Approved by manager"
      )

      // Verify new record created with source = CORRECTED and correctedFromRecordId = original-rec-1
      expect(prisma.attendanceRecord.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            source: AttendanceSource.CORRECTED,
            correctedFromRecordId: "original-rec-1",
            checkOutAt: correctedCheckOut,
          }),
        })
      )

      // Verify original record was NOT mutated/deleted
      expect(prisma.attendanceRecord.update).not.toHaveBeenCalled()

      // Verify correction request status updated
      expect(prisma.attendanceCorrectionRequest.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "corr-1" },
          data: expect.objectContaining({
            status: "APPROVED",
          }),
        })
      )
    })
  })
})
