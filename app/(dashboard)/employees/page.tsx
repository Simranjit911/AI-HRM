import Link from "next/link";
import { Role, EmploymentStatus } from "@prisma/client";
import { assertRole } from "@/lib/auth/session";
import { listEmployees } from "@/lib/services/employee-service";
import { listDepartments } from "@/lib/services/department-service";
import { EmployeesTable } from "./employees-table";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { UserPlus } from "lucide-react";

interface EmployeesPageProps {
  searchParams: Promise<{
    search?: string;
    department?: string;
    status?: string;
    page?: string;
    sortBy?: string;
  }>;
}

export default async function EmployeesPage(props: EmployeesPageProps) {
  const actor = await assertRole(Role.SYSTEM_ADMIN);
  const searchParams = await props.searchParams;

  const page = parseInt(searchParams.page || "1", 10);
  const status =
    searchParams.status === "ACTIVE"
      ? EmploymentStatus.ACTIVE
      : searchParams.status === "INACTIVE"
      ? EmploymentStatus.INACTIVE
      : undefined;

  const [employeesData, departments] = await Promise.all([
    listEmployees(actor, {
      search: searchParams.search,
      departmentId: searchParams.department,
      status,
      page,
      pageSize: 10,
      sortBy: (searchParams.sortBy as any) || "createdAt",
    }),
    listDepartments(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees Directory"
        description="Manage organization members, reporting structures, role assignments, and account statuses."
        pageKey="employees"
      >
        <Button asChild size="sm">
          <Link href="/employees/invite">
            <UserPlus data-icon="inline-start" />
            Invite Employee
          </Link>
        </Button>
      </PageHeader>

      <EmployeesTable
        employees={employeesData.items}
        total={employeesData.total}
        page={employeesData.page}
        pageSize={employeesData.pageSize}
        totalPages={employeesData.totalPages}
        departments={departments.map((d) => ({ id: d.id, name: d.name }))}
        currentUserId={actor.id}
      />
    </div>
  );
}
