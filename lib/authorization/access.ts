import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface AccessUser {
  id: string;
  role: Role;
}

/**
 * Asynchronous, database-backed access checker for employee data.
 * Supports targetIdentifier as either User.id or Employee.id.
 * - Self-access: allowed
 * - SYSTEM_ADMIN: allowed
 * - MANAGER: allowed only for direct reports
 * - Others: denied
 */
export async function canAccessEmployee(
  user: AccessUser,
  targetIdentifier: string
): Promise<boolean> {
  // 1. Immediate self check
  if (user.id === targetIdentifier) {
    return true;
  }

  // 2. System administrators have full access
  if (user.role === Role.SYSTEM_ADMIN) {
    return true;
  }

  // Find target employee by either userId or employeeId
  const targetEmployee = await prisma.employee.findFirst({
    where: {
      OR: [
        { userId: targetIdentifier },
        { id: targetIdentifier },
      ],
    },
    select: {
      id: true,
      userId: true,
      managerId: true,
    },
  });

  if (!targetEmployee) {
    return false;
  }

  if (targetEmployee.userId === user.id) {
    return true;
  }

  // 3. Manager direct reports check
  if (user.role === Role.MANAGER) {
    const managerEmployee = await prisma.employee.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });

    if (!managerEmployee) {
      return false;
    }

    if (targetEmployee.managerId === managerEmployee.id) {
      return true;
    }
  }

  return false;
}
