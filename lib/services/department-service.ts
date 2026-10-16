import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAudit } from "./audit-service";

export interface DepartmentActor {
  id: string;
  role: Role;
}

export interface CreateDepartmentInput {
  name: string;
  description?: string | null;
}

export interface UpdateDepartmentInput {
  name?: string;
  description?: string | null;
}

export async function createDepartment(
  actor: DepartmentActor,
  input: CreateDepartmentInput
) {
  if (actor.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Only system administrators can create departments");
  }

  const name = input.name.trim();
  if (!name) {
    throw new Error("Department name is required");
  }

  const existing = await prisma.department.findUnique({
    where: { name },
  });
  if (existing) {
    throw new Error(`Department '${name}' already exists`);
  }

  const department = await prisma.department.create({
    data: {
      name,
      description: input.description?.trim() || null,
    },
  });

  await recordAudit({
    actorUserId: actor.id,
    action: "department.created",
    resourceType: "Department",
    resourceId: department.id,
    changes: { name: department.name, description: department.description },
  });

  return department;
}

export async function updateDepartment(
  actor: DepartmentActor,
  id: string,
  input: UpdateDepartmentInput
) {
  if (actor.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Only system administrators can update departments");
  }

  const existing = await prisma.department.findUnique({
    where: { id },
  });
  if (!existing) {
    throw new Error("Department not found");
  }

  const data: { name?: string; description?: string | null } = {};
  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name) {
      throw new Error("Department name cannot be empty");
    }
    const duplicate = await prisma.department.findFirst({
      where: { name, NOT: { id } },
    });
    if (duplicate) {
      throw new Error(`Department with name '${name}' already exists`);
    }
    data.name = name;
  }

  if (input.description !== undefined) {
    data.description = input.description?.trim() || null;
  }

  const updated = await prisma.department.update({
    where: { id },
    data,
  });

  await recordAudit({
    actorUserId: actor.id,
    action: "department.updated",
    resourceType: "Department",
    resourceId: id,
    changes: { from: existing, to: updated },
  });

  return updated;
}

export async function listDepartments() {
  return prisma.department.findMany({
    include: {
      _count: {
        select: { employees: true },
      },
    },
    orderBy: { name: "asc" },
  });
}

export async function deleteDepartment(actor: DepartmentActor, id: string) {
  if (actor.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Only system administrators can delete departments");
  }

  const department = await prisma.department.findUnique({
    where: { id },
    include: {
      _count: {
        select: { employees: true },
      },
    },
  });

  if (!department) {
    throw new Error("Department not found");
  }

  if (department._count.employees > 0) {
    throw new Error(
      `Cannot delete department '${department.name}' because ${department._count.employees} employee(s) are assigned to it. Reassign employees first.`
    );
  }

  await prisma.department.delete({
    where: { id },
  });

  await recordAudit({
    actorUserId: actor.id,
    action: "department.deleted",
    resourceType: "Department",
    resourceId: id,
    changes: { name: department.name },
  });

  return { success: true };
}
