import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  AttendanceSource,
  EmploymentStatus,
  Role,
} from "@prisma/client";
import {
  getAdminAttendanceOverview,
  getManagerAttendanceOverview,
} from "@/lib/services/dashboard-service";
import { prisma } from "@/lib/prisma";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/prisma", () => {
  const mockPrisma = {
    employee: {
      findMany: vi.fn(),
    },
    attendanceRecord: {
      findMany: vi.fn(),
    },
    leaveRequest: {
      findMany: vi.fn(),
    },
  };
  return { prisma: mockPrisma, default: mockPrisma };
});

function employeeFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: "emp-1",
    userId: "user-emp-1",
    employeeCode: "EMP-001",
    designation: "Engineer",
    department: { id: "dept-1", name: "Engineering" },
    user: { id: "user-emp-1", name: "Aarav Sharma", email: "aarav@example.com" },
    ...overrides,
  };
}

function attendanceFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: "att-1",
    employeeId: "emp-1",
    checkInAt: new Date("2026-10-18T09:00:00Z"),
    checkOutAt: null,
    workedMinutes: 0,
    isLate: false,
    isEarlyDeparture: false,
    missingCheckout: false,
    source: AttendanceSource.ORIGINAL,
    createdAt: new Date("2026-10-18T09:00:00Z"),
    events: [],
    ...overrides,
  };
}

describe("Role-scoped attendance overview", () => {
  const managerActor = { id: "mgr-1", role: Role.MANAGER };
  const adminActor = { id: "admin-1", role: Role.SYSTEM_ADMIN };
  const employeeActor = { id: "user-emp-1", role: Role.EMPLOYEE };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("scopes manager attendance to direct reports only", async () => {
    vi.mocked(prisma.employee.findMany).mockResolvedValueOnce([
      employeeFixture(),
    ] as any);
    vi.mocked(prisma.attendanceRecord.findMany).mockResolvedValueOnce([
      attendanceFixture(),
    ] as any);
    vi.mocked(prisma.leaveRequest.findMany).mockResolvedValueOnce([] as any);

    const overview = await getManagerAttendanceOverview(managerActor);

    expect(prisma.employee.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: EmploymentStatus.ACTIVE,
          manager: { userId: managerActor.id },
        },
      })
    );
    expect(prisma.attendanceRecord.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          employee: { manager: { userId: managerActor.id } },
        }),
      })
    );
    expect(prisma.leaveRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          employee: { manager: { userId: managerActor.id } },
        }),
      })
    );
    expect(overview.records).toHaveLength(1);
    expect(overview.records[0].status).toBe("PRESENT");
  });

  it("allows administrators to see the whole organization", async () => {
    vi.mocked(prisma.employee.findMany).mockResolvedValueOnce([
      employeeFixture(),
    ] as any);
    vi.mocked(prisma.attendanceRecord.findMany).mockResolvedValueOnce([] as any);
    vi.mocked(prisma.leaveRequest.findMany).mockResolvedValueOnce([] as any);

    const overview = await getAdminAttendanceOverview(adminActor);

    expect(prisma.employee.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: EmploymentStatus.ACTIVE },
      })
    );
    expect(overview.stats.totalEmployees).toBe(1);
    expect(overview.records[0].status).toBe("NOT_CHECKED_IN");
  });

  it("rejects managers from loading the organization-wide overview", async () => {
    await expect(getAdminAttendanceOverview(managerActor)).rejects.toThrow(
      "Forbidden: Super Administrator access required"
    );
  });

  it("rejects employees from loading the team overview", async () => {
    await expect(getManagerAttendanceOverview(employeeActor)).rejects.toThrow(
      "Forbidden: Manager access required"
    );
  });

  it("prefers an approved CORRECTED record over the ORIGINAL", async () => {
    vi.mocked(prisma.employee.findMany).mockResolvedValueOnce([
      employeeFixture(),
    ] as any);
    vi.mocked(prisma.attendanceRecord.findMany).mockResolvedValueOnce([
      attendanceFixture(),
      attendanceFixture({
        id: "att-corrected",
        source: AttendanceSource.CORRECTED,
        checkInAt: new Date("2026-10-18T08:30:00Z"),
        checkOutAt: new Date("2026-10-18T17:00:00Z"),
        workedMinutes: 480,
        createdAt: new Date("2026-10-18T18:00:00Z"),
      }),
    ] as any);
    vi.mocked(prisma.leaveRequest.findMany).mockResolvedValueOnce([] as any);

    const overview = await getManagerAttendanceOverview(managerActor);

    expect(overview.records).toHaveLength(1);
    expect(overview.records[0].id).toBe("att-corrected");
    expect(overview.records[0].status).toBe("CHECKED_OUT");
    expect(overview.records[0].workedMinutes).toBe(480);
  });

  it("marks direct reports on approved leave", async () => {
    vi.mocked(prisma.employee.findMany).mockResolvedValueOnce([
      employeeFixture(),
    ] as any);
    vi.mocked(prisma.attendanceRecord.findMany).mockResolvedValueOnce([] as any);
    vi.mocked(prisma.leaveRequest.findMany).mockResolvedValueOnce([
      { employeeId: "emp-1", leaveType: { name: "Annual Leave" } },
    ] as any);

    const overview = await getManagerAttendanceOverview(managerActor);

    expect(overview.records[0].status).toBe("ON_LEAVE");
    expect(overview.records[0].leaveType).toBe("Annual Leave");
    expect(overview.stats.onLeaveCount).toBe(1);
  });
});
