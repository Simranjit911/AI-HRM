import { describe, it, expect, vi, beforeEach } from "vitest";
import { Role } from "@prisma/client";
import { getRecentAuditActivity } from "@/lib/services/dashboard-service";
import { prisma } from "@/lib/prisma";

vi.mock("server-only", () => ({}));

vi.mock("@/lib/prisma", () => {
  const mockPrisma = {
    auditLog: {
      findMany: vi.fn(),
    },
  };
  return { prisma: mockPrisma, default: mockPrisma };
});

describe("Dashboard recent audit activity", () => {
  const adminActor = { id: "admin-1", role: Role.SYSTEM_ADMIN };
  const managerActor = { id: "mgr-1", role: Role.MANAGER };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns mapped audit entries for administrators", async () => {
    vi.mocked(prisma.auditLog.findMany).mockResolvedValueOnce([
      {
        id: "audit-1",
        action: "leave.approve",
        resourceType: "LeaveRequest",
        createdAt: new Date("2026-10-18T09:30:00Z"),
        actor: { name: "Aarav Sharma" },
      },
      {
        id: "audit-2",
        action: "employee.role_change",
        resourceType: "Employee",
        createdAt: new Date("2026-10-18T08:00:00Z"),
        actor: null,
      },
    ] as any);

    const activity = await getRecentAuditActivity(adminActor);

    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { createdAt: "desc" },
        take: 6,
        include: { actor: { select: { name: true } } },
      })
    );
    expect(activity).toEqual([
      {
        id: "audit-1",
        action: "leave.approve",
        resourceType: "LeaveRequest",
        actorName: "Aarav Sharma",
        createdAt: "2026-10-18T09:30:00.000Z",
      },
      {
        id: "audit-2",
        action: "employee.role_change",
        resourceType: "Employee",
        actorName: null,
        createdAt: "2026-10-18T08:00:00.000Z",
      },
    ]);
  });

  it("clamps the requested limit to the supported range", async () => {
    vi.mocked(prisma.auditLog.findMany).mockResolvedValueOnce([] as any);

    await getRecentAuditActivity(adminActor, 100);

    expect(prisma.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 20 })
    );
  });

  it("rejects non-administrators", async () => {
    await expect(getRecentAuditActivity(managerActor)).rejects.toThrow(
      "Forbidden: Super Administrator access required"
    );
    expect(prisma.auditLog.findMany).not.toHaveBeenCalled();
  });
});
