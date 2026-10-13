import { describe, it, expect } from "vitest";
import { Role } from "@prisma/client";
import { hasRole, canAccessEmployee } from "@/lib/authorization/rbac";

describe("RBAC Authorization", () => {
  it("should verify allowed roles correctly", () => {
    expect(hasRole(Role.SYSTEM_ADMIN, [Role.SYSTEM_ADMIN, Role.MANAGER])).toBe(true);
    expect(hasRole(Role.MANAGER, [Role.SYSTEM_ADMIN, Role.MANAGER])).toBe(true);
    expect(hasRole(Role.EMPLOYEE, [Role.SYSTEM_ADMIN, Role.MANAGER])).toBe(false);
  });

  it("SYSTEM_ADMIN should have access to any employee", () => {
    const adminActor = { id: "user-1", role: Role.SYSTEM_ADMIN, employeeId: "emp-1" };
    expect(canAccessEmployee(adminActor, "emp-99")).toBe(true);
  });

  it("an employee should have access to their own record", () => {
    const employeeActor = { id: "user-2", role: Role.EMPLOYEE, employeeId: "emp-2" };
    expect(canAccessEmployee(employeeActor, "emp-2")).toBe(true);
    expect(canAccessEmployee(employeeActor, "emp-3")).toBe(false);
  });

  it("MANAGER in Phase 1 without hierarchy should be restricted for other employees", () => {
    const managerActor = { id: "user-3", role: Role.MANAGER, employeeId: "emp-3" };
    expect(canAccessEmployee(managerActor, "emp-3")).toBe(true);
    expect(canAccessEmployee(managerActor, "emp-4")).toBe(false);
  });
});
