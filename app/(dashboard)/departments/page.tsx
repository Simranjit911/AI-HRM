import { Role } from "@prisma/client";
import { assertRole } from "@/lib/auth/session";
import { listDepartments } from "@/lib/services/department-service";
import { DepartmentClient } from "./department-client";

export default async function DepartmentsPage() {
  await assertRole(Role.SYSTEM_ADMIN);
  const departments = await listDepartments();

  return <DepartmentClient departments={departments} />;
}
