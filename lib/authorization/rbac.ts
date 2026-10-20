import { Role } from "@prisma/client";

export const ROLES = Role;

export const ROLE_LABELS: Record<Role, string> = {
  [Role.SYSTEM_ADMIN]: "Administrator",
  [Role.MANAGER]: "Manager",
  [Role.EMPLOYEE]: "Employee",
};

export function hasRole(userRole: Role, allowedRoles: Role[]): boolean {
  return allowedRoles.includes(userRole);
}

export function canAccessEmployee(
  actor: { id: string; role: Role; employeeId?: string | null },
  targetEmployeeId: string
): boolean {
  if (actor.role === Role.SYSTEM_ADMIN) {
    return true;
  }
  if (actor.employeeId && actor.employeeId === targetEmployeeId) {
    return true;
  }
  // Phase 1: Manager access for other employees is widened in Phase 2 with real reporting lines
  return false;
}
