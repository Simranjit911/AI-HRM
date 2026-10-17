import { EmploymentStatus, Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canAccessEmployee } from "@/lib/authorization/access";
import { recordAudit } from "./audit-service";

export interface EmployeeActor {
  id: string;
  role: Role;
  email?: string;
  name?: string;
}

export interface ListEmployeesFilters {
  search?: string;
  departmentId?: string;
  status?: EmploymentStatus;
  page?: number;
  pageSize?: number;
  sortBy?: "name" | "employeeCode" | "joinedAt" | "createdAt";
  sortOrder?: "asc" | "desc";
}

export interface UpdateEmployeeInput {
  phone?: string | null;
  designation?: string | null;
  departmentId?: string | null;
  dateOfBirth?: Date | null;
}

/**
 * Lists employees with role-scoped visibility, search, filtering, and pagination.
 */
export async function listEmployees(
  actor: EmployeeActor,
  filters: ListEmployeesFilters = {}
) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 10));
  const skip = (page - 1) * pageSize;

  const where: Prisma.EmployeeWhereInput = {};

  // Role scoping
  if (actor.role === Role.MANAGER) {
    where.manager = { userId: actor.id };
  } else if (actor.role === Role.EMPLOYEE) {
    where.userId = actor.id;
  }

  // Filters
  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.departmentId) {
    where.departmentId = filters.departmentId;
  }

  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { employeeCode: { contains: q, mode: "insensitive" } },
      { user: { name: { contains: q, mode: "insensitive" } } },
      { user: { email: { contains: q, mode: "insensitive" } } },
    ];
  }

  // Sorting
  const sortBy = filters.sortBy ?? "createdAt";
  const sortOrder = filters.sortOrder ?? "desc";
  let orderBy: Prisma.EmployeeOrderByWithRelationInput = { createdAt: sortOrder };

  if (sortBy === "name") {
    orderBy = { user: { name: sortOrder } };
  } else if (sortBy === "employeeCode") {
    orderBy = { employeeCode: sortOrder };
  } else if (sortBy === "joinedAt") {
    orderBy = { joinedAt: sortOrder };
  }

  const startPerf = process.env.NODE_ENV === "development" ? performance.now() : 0;

  const [items, total] = await Promise.all([
    prisma.employee.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isActive: true,
          },
        },
        department: {
          select: {
            id: true,
            name: true,
          },
        },
        manager: {
          select: {
            id: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        _count: {
          select: {
            directReports: true,
          },
        },
      },
      orderBy,
      skip,
      take: pageSize,
    }),
    prisma.employee.count({ where }),
  ]);

  if (process.env.NODE_ENV === "development") {
    console.log(
      `[DB Perf] listEmployees query took ${(performance.now() - startPerf).toFixed(1)}ms (${items.length} records, total: ${total})`
    );
  }

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

/**
 * Retrieves employee details after verifying access authorization.
 */
export async function getEmployee(actor: EmployeeActor, idOrUserId: string) {
  const allowed = await canAccessEmployee(actor, idOrUserId);
  if (!allowed) {
    throw new Error("You do not have permission to view this employee record");
  }

  const employee = await prisma.employee.findFirst({
    where: {
      OR: [{ id: idOrUserId }, { userId: idOrUserId }],
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      },
      department: true,
      manager: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
            },
          },
        },
      },
      directReports: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              isActive: true,
            },
          },
          department: true,
        },
      },
    },
  });

  if (!employee) {
    throw new Error("Employee not found");
  }

  return employee;
}

/**
 * Updates permitted employee fields based on role.
 * - Employees may edit only their own phone number.
 * - Administrators may edit designation, department, phone, and dateOfBirth.
 * - Managers have view-only access.
 */
export async function updateEmployee(
  actor: EmployeeActor,
  id: string,
  data: UpdateEmployeeInput
) {
  const employee = await prisma.employee.findUnique({
    where: { id },
    include: { user: true },
  });

  if (!employee) {
    throw new Error("Employee not found");
  }

  const isSelf = employee.userId === actor.id;
  const isAdmin = actor.role === Role.SYSTEM_ADMIN;

  if (!isSelf && !isAdmin) {
    throw new Error("You do not have permission to edit this employee record");
  }

  const updateData: Prisma.EmployeeUpdateInput = {};

  if (isSelf && !isAdmin) {
    // Self-service: phone number only
    if (data.designation !== undefined || data.departmentId !== undefined || data.dateOfBirth !== undefined) {
      throw new Error("Employees are only permitted to update their own contact phone number");
    }
    if (data.phone !== undefined) {
      updateData.phone = data.phone ? data.phone.trim() : null;
    }
  } else if (isAdmin) {
    // Admin update
    if (data.phone !== undefined) {
      updateData.phone = data.phone ? data.phone.trim() : null;
    }
    if (data.designation !== undefined) {
      updateData.designation = data.designation ? data.designation.trim() : null;
    }
    if (data.dateOfBirth !== undefined) {
      updateData.dateOfBirth = data.dateOfBirth;
    }
    if (data.departmentId !== undefined) {
      if (data.departmentId === null || data.departmentId === "") {
        updateData.department = { disconnect: true };
      } else {
        const dept = await prisma.department.findUnique({
          where: { id: data.departmentId },
        });
        if (!dept) {
          throw new Error("Specified department does not exist");
        }
        updateData.department = { connect: { id: data.departmentId } };
      }
    }
  }

  const updated = await prisma.employee.update({
    where: { id },
    data: updateData,
    include: {
      user: true,
      department: true,
    },
  });

  await recordAudit({
    actorUserId: actor.id,
    action: "employee.updated",
    resourceType: "Employee",
    resourceId: id,
    changes: { before: employee, after: updated },
  });

  return updated;
}

/**
 * Assigns or clears a manager for an employee.
 * - SYSTEM_ADMIN only.
 * - New manager must be active and have MANAGER or SYSTEM_ADMIN role.
 * - Rejects self-management and circular hierarchy loops.
 */
export async function setManager(
  actor: EmployeeActor,
  employeeId: string,
  managerEmployeeId: string | null
) {
  if (actor.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Only system administrators can assign managers");
  }

  const target = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: { user: true },
  });

  if (!target) {
    throw new Error("Target employee not found");
  }

  if (managerEmployeeId === null || managerEmployeeId === "") {
    // Clearing manager
    const updated = await prisma.employee.update({
      where: { id: employeeId },
      data: { manager: { disconnect: true } },
    });

    await recordAudit({
      actorUserId: actor.id,
      action: "employee.manager_removed",
      resourceType: "Employee",
      resourceId: employeeId,
      changes: { previousManagerId: target.managerId },
    });

    return updated;
  }

  // Reject self-management
  if (employeeId === managerEmployeeId) {
    throw new Error("An employee cannot be their own manager");
  }

  // Validate candidate manager
  const candidateManager = await prisma.employee.findUnique({
    where: { id: managerEmployeeId },
    include: { user: true },
  });

  if (!candidateManager) {
    throw new Error("Candidate manager not found");
  }

  if (candidateManager.status !== EmploymentStatus.ACTIVE || !candidateManager.user.isActive) {
    throw new Error("Manager must be an active employee");
  }

  if (
    candidateManager.user.role !== Role.MANAGER &&
    candidateManager.user.role !== Role.SYSTEM_ADMIN
  ) {
    throw new Error("Manager must have either the MANAGER or SYSTEM_ADMIN role");
  }

  // Cycle detection by walking the manager chain upwards
  let currentAncestorId: string | null = candidateManager.managerId;
  const visited = new Set<string>([candidateManager.id]);

  while (currentAncestorId) {
    if (currentAncestorId === employeeId) {
      throw new Error("Circular manager assignment detected: target employee is an ancestor of the candidate manager");
    }
    if (visited.has(currentAncestorId)) {
      break;
    }
    visited.add(currentAncestorId);

    const ancestor: { managerId: string | null } | null = await prisma.employee.findUnique({
      where: { id: currentAncestorId },
      select: { managerId: true },
    });
    currentAncestorId = ancestor?.managerId ?? null;
  }

  const updated = await prisma.employee.update({
    where: { id: employeeId },
    data: { manager: { connect: { id: managerEmployeeId } } },
  });

  await recordAudit({
    actorUserId: actor.id,
    action: "employee.manager_assigned",
    resourceType: "Employee",
    resourceId: employeeId,
    changes: {
      fromManagerId: target.managerId,
      toManagerId: managerEmployeeId,
    },
  });

  return updated;
}

/**
 * Assigns a new role (EMPLOYEE <-> MANAGER).
 * - SYSTEM_ADMIN only.
 * - Prevents self-role changes.
 * - Allows only EMPLOYEE <-> MANAGER transitions.
 * - Ensures operation cannot leave zero active system administrators.
 * - Transactional guard and update with audit log { changes: { from, to } }.
 */
export async function assignRole(
  actor: EmployeeActor,
  targetUserId: string,
  newRole: Role
) {
  if (actor.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Only system administrators can change user roles");
  }

  if (actor.id === targetUserId) {
    throw new Error("You cannot change your own role");
  }

  if (newRole !== Role.EMPLOYEE && newRole !== Role.MANAGER) {
    throw new Error("Only EMPLOYEE and MANAGER role transitions are permitted via this action");
  }

  return prisma.$transaction(async (tx) => {
    const targetUser = await tx.user.findUnique({
      where: { id: targetUserId },
    });

    if (!targetUser) {
      throw new Error("User not found");
    }

    if (targetUser.role === newRole) {
      return targetUser;
    }

    // Guard: transition must be between EMPLOYEE and MANAGER
    if (targetUser.role !== Role.EMPLOYEE && targetUser.role !== Role.MANAGER) {
      throw new Error("Cannot alter the role of a system administrator through this operation");
    }

    // Safety guard: ensure active admin count remains > 0
    const activeAdmins = await tx.user.count({
      where: { role: Role.SYSTEM_ADMIN, isActive: true },
    });
    if (activeAdmins < 1) {
      throw new Error("Cannot leave system without an active system administrator");
    }

    const updated = await tx.user.update({
      where: { id: targetUserId },
      data: { role: newRole },
    });

    await recordAudit(
      {
        actorUserId: actor.id,
        action: "employee.role_change",
        resourceType: "User",
        resourceId: targetUserId,
        changes: {
          from: targetUser.role,
          to: newRole,
        },
      },
      tx
    );

    return updated;
  });
}

/**
 * Atomically deactivates an employee and user.
 * - Prevents self-deactivation.
 * - Prevents deactivating the last active system administrator.
 */
export async function deactivateEmployee(actor: EmployeeActor, employeeId: string) {
  if (actor.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Only system administrators can deactivate employees");
  }

  return prisma.$transaction(async (tx) => {
    const employee = await tx.employee.findUnique({
      where: { id: employeeId },
      include: { user: true },
    });

    if (!employee) {
      throw new Error("Employee not found");
    }

    if (employee.userId === actor.id) {
      throw new Error("You cannot deactivate your own account");
    }

    if (employee.user.role === Role.SYSTEM_ADMIN) {
      const activeAdmins = await tx.user.count({
        where: { role: Role.SYSTEM_ADMIN, isActive: true },
      });
      if (activeAdmins <= 1) {
        throw new Error("Cannot deactivate the last active system administrator");
      }
    }

    await tx.employee.update({
      where: { id: employeeId },
      data: { status: EmploymentStatus.INACTIVE },
    });

    await tx.user.update({
      where: { id: employee.userId },
      data: { isActive: false },
    });

    await recordAudit(
      {
        actorUserId: actor.id,
        action: "employee.deactivated",
        resourceType: "Employee",
        resourceId: employeeId,
        changes: { status: { from: employee.status, to: EmploymentStatus.INACTIVE } },
      },
      tx
    );

    return { success: true };
  });
}

/**
 * Atomically activates an employee and user account.
 */
export async function activateEmployee(actor: EmployeeActor, employeeId: string) {
  if (actor.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Only system administrators can activate employees");
  }

  return prisma.$transaction(async (tx) => {
    const employee = await tx.employee.findUnique({
      where: { id: employeeId },
      include: { user: true },
    });

    if (!employee) {
      throw new Error("Employee not found");
    }

    await tx.employee.update({
      where: { id: employeeId },
      data: { status: EmploymentStatus.ACTIVE },
    });

    await tx.user.update({
      where: { id: employee.userId },
      data: { isActive: true },
    });

    await recordAudit(
      {
        actorUserId: actor.id,
        action: "employee.activated",
        resourceType: "Employee",
        resourceId: employeeId,
        changes: { status: { from: employee.status, to: EmploymentStatus.ACTIVE } },
      },
      tx
    );

    return { success: true };
  });
}

/**
 * Returns user IDs of direct reports for a manager.
 */
export async function getTeamEmployeeUserIds(managerUserId: string): Promise<string[]> {
  const managerEmployee = await prisma.employee.findUnique({
    where: { userId: managerUserId },
    select: { id: true },
  });

  if (!managerEmployee) {
    return [];
  }

  const directReports = await prisma.employee.findMany({
    where: { managerId: managerEmployee.id },
    select: { userId: true },
  });

  return directReports.map((r) => r.userId);
}
