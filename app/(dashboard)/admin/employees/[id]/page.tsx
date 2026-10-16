import { notFound } from "next/navigation";
import { Role, EmploymentStatus } from "@prisma/client";
import { assertRole } from "@/lib/auth/session";
import { getEmployee } from "@/lib/services/employee-service";
import { listDepartments } from "@/lib/services/department-service";
import { prisma } from "@/lib/prisma";
import { EmployeeDetailsClient } from "./employee-details-client";

interface EmployeeDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function EmployeeDetailPage(props: EmployeeDetailPageProps) {
  const actor = await assertRole(Role.SYSTEM_ADMIN);
  const { id } = await props.params;

  let employee;
  try {
    employee = await getEmployee(actor, id);
  } catch {
    notFound();
  }

  // Potential managers: all active managers and admins
  const [departments, potentialManagers] = await Promise.all([
    listDepartments(),
    prisma.employee.findMany({
      where: {
        status: EmploymentStatus.ACTIVE,
        user: {
          isActive: true,
          role: { in: [Role.MANAGER, Role.SYSTEM_ADMIN] },
        },
      },
      include: {
        user: {
          select: {
            name: true,
            role: true,
          },
        },
      },
    }),
  ]);

  return (
    <EmployeeDetailsClient
      employee={employee as any}
      departments={departments.map((d) => ({ id: d.id, name: d.name }))}
      potentialManagers={potentialManagers.map((m) => ({
        id: m.id,
        name: m.user.name,
        role: m.user.role,
      }))}
      currentUserId={actor.id}
    />
  );
}
