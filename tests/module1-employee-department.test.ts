import { describe, it, expect, vi, beforeEach } from "vitest"
import { Role, EmploymentStatus } from "@prisma/client"
import {
  createDepartment,
  updateDepartment,
  deleteDepartment,
} from "@/lib/services/department-service"
import {
  setManager,
  assignRole,
  deactivateEmployee,
  updateEmployee,
  getTeamEmployeeUserIds,
} from "@/lib/services/employee-service"
import { canAccessEmployee } from "@/lib/authorization/access"
import { prisma } from "@/lib/prisma"

vi.mock("@/lib/prisma", () => {
  const mockPrisma = {
    department: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    employee: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    $transaction: vi.fn((callback) => callback(mockPrisma)),
  }
  return { prisma: mockPrisma, default: mockPrisma }
})

describe("Module 1 — Department & Employee Rules", () => {
  const adminActor = { id: "admin-1", role: Role.SYSTEM_ADMIN }
  const managerActor = { id: "manager-1", role: Role.MANAGER }
  const employeeActor = { id: "employee-1", role: Role.EMPLOYEE }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe("Department Service", () => {
    it("prevents non-admins from creating departments", async () => {
      await expect(
        createDepartment(employeeActor, { name: "Sales" })
      ).rejects.toThrow("Only system administrators can create departments")
    })

    it("rejects duplicate department name", async () => {
      vi.mocked(prisma.department.findUnique).mockResolvedValueOnce({
        id: "d1",
        name: "Engineering",
        description: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })

      await expect(
        createDepartment(adminActor, { name: "Engineering" })
      ).rejects.toThrow("Department 'Engineering' already exists")
    })

    it("refuses department deletion if employees are assigned", async () => {
      vi.mocked(prisma.department.findUnique).mockResolvedValueOnce({
        id: "d1",
        name: "Engineering",
        description: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        _count: { employees: 3 },
      } as any)

      await expect(deleteDepartment(adminActor, "d1")).rejects.toThrow(
        "Cannot delete department 'Engineering' because 3 employee(s) are assigned to it"
      )
    })
  })

  describe("Employee Access Authorization (canAccessEmployee)", () => {
    it("allows user to access own record", async () => {
      const allowed = await canAccessEmployee(
        { id: "user-1", role: Role.EMPLOYEE },
        "user-1"
      )
      expect(allowed).toBe(true)
    })

    it("allows system admin to access any record", async () => {
      const allowed = await canAccessEmployee(
        { id: "admin-1", role: Role.SYSTEM_ADMIN },
        "target-user"
      )
      expect(allowed).toBe(true)
    })

    it("denies employee accessing another employee's record", async () => {
      vi.mocked(prisma.employee.findFirst).mockResolvedValueOnce({
        id: "emp-2",
        userId: "user-2",
        managerId: "mgr-1",
      } as any)

      const allowed = await canAccessEmployee(
        { id: "user-1", role: Role.EMPLOYEE },
        "user-2"
      )
      expect(allowed).toBe(false)
    })

    it("allows manager to access direct report", async () => {
      vi.mocked(prisma.employee.findFirst).mockResolvedValueOnce({
        id: "emp-report",
        userId: "report-user",
        managerId: "mgr-emp-1",
      } as any)

      vi.mocked(prisma.employee.findUnique).mockResolvedValueOnce({
        id: "mgr-emp-1",
      } as any)

      const allowed = await canAccessEmployee(
        { id: "mgr-user-1", role: Role.MANAGER },
        "report-user"
      )
      expect(allowed).toBe(true)
    })

    it("denies manager accessing non-direct report", async () => {
      vi.mocked(prisma.employee.findFirst).mockResolvedValueOnce({
        id: "emp-other",
        userId: "other-user",
        managerId: "another-mgr",
      } as any)

      vi.mocked(prisma.employee.findUnique).mockResolvedValueOnce({
        id: "mgr-emp-1",
      } as any)

      const allowed = await canAccessEmployee(
        { id: "mgr-user-1", role: Role.MANAGER },
        "other-user"
      )
      expect(allowed).toBe(false)
    })
  })

  describe("Manager Assignment Safeguards (setManager)", () => {
    it("rejects self-management", async () => {
      vi.mocked(prisma.employee.findUnique).mockResolvedValueOnce({
        id: "emp-1",
        userId: "user-1",
      } as any)

      await expect(setManager(adminActor, "emp-1", "emp-1")).rejects.toThrow(
        "An employee cannot be their own manager"
      )
    })

    it("rejects circular manager hierarchy", async () => {
      // emp-1 -> proposed manager emp-2.
      // But emp-2's manager is emp-3, and emp-3's manager is emp-1!
      vi.mocked(prisma.employee.findUnique)
        .mockResolvedValueOnce({ id: "emp-1", userId: "u1" } as any) // target
        .mockResolvedValueOnce({
          id: "emp-2",
          userId: "u2",
          status: EmploymentStatus.ACTIVE,
          user: { isActive: true, role: Role.MANAGER },
          managerId: "emp-3",
        } as any) // candidate manager
        .mockResolvedValueOnce({ managerId: "emp-1" } as any) // ancestor emp-3 points to emp-1

      await expect(setManager(adminActor, "emp-1", "emp-2")).rejects.toThrow(
        "circular manager assignment"
      )
    })
  })

  describe("Role Assignment & Safety Guards (assignRole)", () => {
    it("prevents self-role changes", async () => {
      await expect(
        assignRole(adminActor, adminActor.id, Role.MANAGER)
      ).rejects.toThrow("You cannot change your own role")
    })

    it("restricts role transitions to EMPLOYEE <-> MANAGER", async () => {
      await expect(
        assignRole(adminActor, "target-u", Role.SYSTEM_ADMIN)
      ).rejects.toThrow("Only Employee and Manager roles can be assigned here")
    })

    it("guards against leaving zero active system administrators", async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        id: "target-u",
        role: Role.MANAGER,
      } as any)

      vi.mocked(prisma.user.count).mockResolvedValueOnce(0) // 0 active admins

      await expect(
        assignRole(adminActor, "target-u", Role.EMPLOYEE)
      ).rejects.toThrow("At least one active administrator is required")
    })
  })

  describe("Deactivation Safeguards (deactivateEmployee)", () => {
    it("prevents self-deactivation", async () => {
      vi.mocked(prisma.employee.findUnique).mockResolvedValueOnce({
        id: "emp-admin",
        userId: adminActor.id,
        user: { role: Role.SYSTEM_ADMIN },
      } as any)

      await expect(deactivateEmployee(adminActor, "emp-admin")).rejects.toThrow(
        "You cannot deactivate your own account"
      )
    })

    it("prevents deactivating the last active system administrator", async () => {
      vi.mocked(prisma.employee.findUnique).mockResolvedValueOnce({
        id: "emp-admin-2",
        userId: "admin-2",
        user: { role: Role.SYSTEM_ADMIN },
      } as any)

      vi.mocked(prisma.user.count).mockResolvedValueOnce(1) // Only 1 active admin exists

      await expect(
        deactivateEmployee(adminActor, "emp-admin-2")
      ).rejects.toThrow(
        "Cannot deactivate the last active system administrator"
      )
    })
  })

  describe("Self-Service Phone Update", () => {
    it("allows employee to update only phone number", async () => {
      vi.mocked(prisma.employee.findUnique).mockResolvedValueOnce({
        id: "emp-1",
        userId: employeeActor.id,
      } as any)

      vi.mocked(prisma.employee.update).mockResolvedValueOnce({
        id: "emp-1",
        phone: "+1234567890",
      } as any)

      const res = await updateEmployee(employeeActor, "emp-1", {
        phone: "+1234567890",
      })
      expect(res.phone).toBe("+1234567890")
    })

    it("rejects employee attempting to change designation or department", async () => {
      vi.mocked(prisma.employee.findUnique).mockResolvedValueOnce({
        id: "emp-1",
        userId: employeeActor.id,
      } as any)

      await expect(
        updateEmployee(employeeActor, "emp-1", {
          designation: "VP of Engineering",
        })
      ).rejects.toThrow(
        "Employees are only permitted to update their own contact phone number"
      )
    })
  })
})
