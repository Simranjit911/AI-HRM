import { describe, it, expect, vi, beforeEach } from "vitest";
import { Role, ToolStatus } from "@prisma/client";
import { runTool } from "@/lib/ai/tool-runner";
import { prisma } from "@/lib/prisma";
import { getOrgDateTime } from "@/lib/services/attendance-service";

const ADMIN_ACTOR = { id: "admin-1", role: Role.SYSTEM_ADMIN };
const EMPLOYEE_ACTOR = { id: "user-emp", role: Role.EMPLOYEE };

const DEPT_ID = "clv0dept0000000000000001";
const EMP_ID = "clv0employee000000000001";
const USER_ID = "clv0user000000000000001";
const TARGET_USER_ID = "clv0user000000000000002";
const LEAVE_TYPE_ID = "clv0leavetype000000000001";
const DOC_ID = "clv0document000000000001";

const TARGET_USER = {
  id: TARGET_USER_ID,
  name: "Jane Smith",
  email: "jane@example.com",
  role: Role.EMPLOYEE,
  isActive: true,
};

vi.mock("@/lib/prisma", () => {
  const mockPrisma = {
    user: { findUnique: vi.fn(), findFirst: vi.fn() },
    employee: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    department: { findUnique: vi.fn(), findFirst: vi.fn() },
    leaveType: { findUnique: vi.fn(), findFirst: vi.fn() },
    leaveBalance: { findUnique: vi.fn().mockResolvedValue(null) },
    leaveRequest: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() },
    document: { findUnique: vi.fn(), findFirst: vi.fn() },
    attendanceRecord: { findMany: vi.fn() },
    toolExecution: {
      create: vi.fn().mockResolvedValue({ id: "exec-1" }),
      findUnique: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    auditLog: { create: vi.fn() },
  };
  return { prisma: mockPrisma, default: mockPrisma };
});

const empRecord = {
  id: EMP_ID,
  employeeCode: "EMP-0001",
  designation: "Engineer",
  status: "ACTIVE",
  createdAt: new Date(),
  user: {
    id: USER_ID,
    name: "John Doe",
    email: "john@example.com",
    role: Role.EMPLOYEE,
    isActive: true,
  },
  department: { id: DEPT_ID, name: "Engineering" },
  manager: null,
  _count: { directReports: 0 },
};

const fullEmployee = {
  id: EMP_ID,
  employeeCode: "EMP-0001",
  designation: "Engineer",
  phone: null,
  dateOfBirth: null,
  status: "ACTIVE",
  user: {
    id: USER_ID,
    name: "John Doe",
    email: "john@example.com",
    role: Role.EMPLOYEE,
    isActive: true,
  },
  department: { id: DEPT_ID, name: "Engineering" },
  manager: null,
  directReports: [],
};

describe("AI Tool Identifier Resolution", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(prisma.toolExecution.create).mockResolvedValue({ id: "exec-1" } as any);
    vi.mocked(prisma.toolExecution.update).mockResolvedValue({} as any);
    vi.mocked(prisma.toolExecution.updateMany).mockResolvedValue({ count: 1 } as any);

    vi.mocked(prisma.user.findUnique).mockImplementation((async ({ where }: any) => {
      if (where.id === ADMIN_ACTOR.id) return { isActive: true, role: Role.SYSTEM_ADMIN };
      if (where.id === EMPLOYEE_ACTOR.id) return { isActive: true, role: Role.EMPLOYEE };
      if (where.id === TARGET_USER_ID) return TARGET_USER;
      if (where.id === "user-granted-1") {
        return { id: "user-granted-1", name: "Granted User", email: "granted@example.com" };
      }
      return null;
    }) as any);

    vi.mocked(prisma.user.findFirst).mockResolvedValue(null as any);
    vi.mocked(prisma.department.findUnique).mockResolvedValue(null as any);
    vi.mocked(prisma.department.findFirst).mockResolvedValue(null as any);
    vi.mocked(prisma.employee.findUnique).mockResolvedValue(null as any);
    vi.mocked(prisma.employee.findFirst).mockResolvedValue(null as any);
    vi.mocked(prisma.employee.findMany).mockResolvedValue([] as any);
    vi.mocked(prisma.employee.count).mockResolvedValue(0 as any);
    vi.mocked(prisma.leaveType.findUnique).mockResolvedValue(null as any);
    vi.mocked(prisma.leaveType.findFirst).mockResolvedValue(null as any);
    vi.mocked(prisma.leaveRequest.findUnique).mockResolvedValue(null as any);
    vi.mocked(prisma.document.findUnique).mockResolvedValue(null as any);
    vi.mocked(prisma.document.findFirst).mockResolvedValue(null as any);
    vi.mocked(prisma.attendanceRecord.findMany).mockResolvedValue([] as any);
  });

  it("resolves a department name to its canonical ID in searchEmployees", async () => {
    vi.mocked(prisma.department.findFirst).mockResolvedValueOnce({
      id: DEPT_ID,
      name: "Engineering",
    } as any);
    vi.mocked(prisma.employee.findMany).mockResolvedValueOnce([empRecord] as any);
    vi.mocked(prisma.employee.count).mockResolvedValueOnce(1 as any);

    const result = await runTool(ADMIN_ACTOR, "searchEmployees", {
      departmentId: "Engineering",
    });

    expect(result.status).toBe("SUCCESS");
    expect((result.output as any).total).toBe(1);

    const findManyArgs = vi.mocked(prisma.employee.findMany).mock.calls[0][0] as any;
    expect(findManyArgs.where.departmentId).toBe(DEPT_ID);
  });

  it("fails with actionable guidance when the department does not exist", async () => {
    const result = await runTool(ADMIN_ACTOR, "searchEmployees", {
      departmentId: "Nonexistent Department",
    });

    expect(result.status).toBe("FAILED");
    expect(result.error).toContain('No department found matching "Nonexistent Department"');
    expect(result.error).not.toContain("Invalid cuid");
  });

  it("forwards the status filter in searchEmployees", async () => {
    const result = await runTool(ADMIN_ACTOR, "searchEmployees", {
      status: "INACTIVE",
    });

    expect(result.status).toBe("SUCCESS");
    const findManyArgs = vi.mocked(prisma.employee.findMany).mock.calls[0][0] as any;
    expect(findManyArgs.where.status).toBe("INACTIVE");
  });

  it("resolves an employee code in getEmployeeDetails", async () => {
    vi.mocked(prisma.employee.findFirst)
      .mockResolvedValueOnce(null as any)
      .mockResolvedValueOnce({ id: EMP_ID } as any)
      .mockResolvedValueOnce(fullEmployee as any);

    const result = await runTool(ADMIN_ACTOR, "getEmployeeDetails", {
      idOrUserId: "EMP-0001",
    });

    expect(result.status).toBe("SUCCESS");
    expect((result.output as any).employeeCode).toBe("EMP-0001");
    expect((result.output as any).name).toBe("John Doe");
  });

  it("resolves an employee code to the canonical userId in assignEmployeeRole", async () => {
    vi.mocked(prisma.employee.findFirst).mockResolvedValueOnce({
      user: TARGET_USER,
    } as any);

    const result = await runTool(ADMIN_ACTOR, "assignEmployeeRole", {
      targetUserId: "EMP-0001",
      newRole: Role.MANAGER,
    });

    expect(result.status).toBe("CONFIRMATION_REQUIRED");
    expect(result.summary).toContain("Jane Smith");

    const created = vi.mocked(prisma.toolExecution.create).mock.calls.at(-1)![0] as any;
    expect(created.data.status).toBe(ToolStatus.CONFIRMATION_REQUIRED);
    expect(created.data.input.targetUserId).toBe(TARGET_USER_ID);
  });

  it("resolves a leave category name in manageLeavePolicy", async () => {
    vi.mocked(prisma.leaveType.findFirst).mockResolvedValueOnce({
      id: LEAVE_TYPE_ID,
      name: "Casual Leave",
      isActive: true,
      defaultDaysPerYear: { toNumber: () => 12 },
    } as any);

    const result = await runTool(ADMIN_ACTOR, "manageLeavePolicy", {
      action: "UPDATE",
      leaveTypeId: "Casual Leave",
      defaultDaysPerYear: 15,
    });

    expect(result.status).toBe("CONFIRMATION_REQUIRED");
    expect(result.summary).toContain("Casual Leave");

    const created = vi.mocked(prisma.toolExecution.create).mock.calls.at(-1)![0] as any;
    expect(created.data.input.leaveTypeId).toBe(LEAVE_TYPE_ID);
  });

  it("resolves a document title and target email in manageCompanyDocuments", async () => {
    vi.mocked(prisma.document.findFirst).mockResolvedValueOnce({
      id: DOC_ID,
      title: "Employee Handbook",
    } as any);
    vi.mocked(prisma.user.findFirst).mockResolvedValueOnce({
      id: "user-granted-1",
      name: "Granted User",
      email: "granted@example.com",
    } as any);

    const result = await runTool(ADMIN_ACTOR, "manageCompanyDocuments", {
      action: "GRANT_PERMISSION",
      documentId: "Employee Handbook",
      targetUserId: "granted@example.com",
    });

    expect(result.status).toBe("CONFIRMATION_REQUIRED");
    expect(result.summary).toContain("Employee Handbook");
    expect(result.summary).toContain("Granted User");

    const created = vi.mocked(prisma.toolExecution.create).mock.calls.at(-1)![0] as any;
    expect(created.data.input.documentId).toBe(DOC_ID);
    expect(created.data.input.targetUserId).toBe("user-granted-1");
  });

  it("returns the current date and time in the organization timezone", async () => {
    const result = await runTool(EMPLOYEE_ACTOR, "getCurrentDateTime", {});

    expect(result.status).toBe("SUCCESS");
    const output = result.output as any;
    expect(output.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(output.time).toMatch(/^\d{2}:\d{2}$/);
    expect(output.dayOfWeek.length).toBeGreaterThan(0);
    expect(output.timezone).toBeTruthy();
    expect(output.isoUtc).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("queries organization attendance for the requested org calendar date", async () => {
    const result = await runTool(ADMIN_ACTOR, "getOrganizationAttendance", { date: "2026-10-18" });

    expect(result.status).toBe("SUCCESS");
    expect((result.output as any).date).toBe("2026-10-18");

    const findManyArgs = vi.mocked(prisma.attendanceRecord.findMany).mock.calls[0][0] as any;
    expect(findManyArgs.where.date.toISOString()).toBe("2026-10-18T00:00:00.000Z");
  });

  it("defaults organization attendance to the org timezone's today", async () => {
    const result = await runTool(ADMIN_ACTOR, "getOrganizationAttendance", {});

    expect(result.status).toBe("SUCCESS");
    const expectedDate = getOrgDateTime().dateOnly.toISOString().split("T")[0];
    expect((result.output as any).date).toBe(expectedDate);

    const findManyArgs = vi.mocked(prisma.attendanceRecord.findMany).mock.calls[0][0] as any;
    expect(findManyArgs.where.date.toISOString()).toBe(`${expectedDate}T00:00:00.000Z`);
  });

  it("defaults the team leave summary to the org timezone's current month", async () => {
    vi.mocked(prisma.leaveRequest.findMany).mockResolvedValueOnce([] as any);

    const result = await runTool(ADMIN_ACTOR, "getTeamLeaveSummary", {});

    expect(result.status).toBe("SUCCESS");
    const org = getOrgDateTime();
    expect((result.output as any).month).toBe(org.month);
    expect((result.output as any).year).toBe(org.year);
  });

  it("treats empty-string filters as absent instead of failing validation", async () => {
    const result = await runTool(ADMIN_ACTOR, "searchEmployees", {
      search: "",
      departmentId: "",
    });

    expect(result.status).toBe("SUCCESS");
    const findManyArgs = vi.mocked(prisma.employee.findMany).mock.calls[0][0] as any;
    expect(findManyArgs.where.departmentId).toBeUndefined();
    expect(findManyArgs.where.OR).toBeUndefined();
  });

  it("returns an actionable failure (not a raw zod error) for a non-existent leave request", async () => {
    const result = await runTool(EMPLOYEE_ACTOR, "cancelLeaveRequest", {
      leaveRequestId: "not-a-real-id",
    });

    expect(result.status).toBe("FAILED");
    expect(result.error).toContain("Leave request not found");
    expect(result.error).not.toContain("Invalid input");
  });
});
