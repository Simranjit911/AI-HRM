import { Role, EmploymentStatus } from "@prisma/client";
import { assertRole } from "@/lib/auth/session";
import { listEmployees } from "@/lib/services/employee-service";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Users, Mail, Phone, Calendar, UserCheck } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";

export default async function MyTeamPage() {
  const actor = await assertRole(Role.MANAGER, Role.SYSTEM_ADMIN);

  const teamData = await listEmployees(actor, {
    pageSize: 100,
  });

  const activeReportsCount = teamData.items.filter(
    (e) => e.status === EmploymentStatus.ACTIVE
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Team"
        description="View direct reporting team members, designations, and contact channels."
        badge="Manager Oversight"
        pageKey="my-team"
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Direct Reports</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamData.total}</div>
            <p className="text-xs text-muted-foreground mt-1">Total reporting members</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Members</CardTitle>
            <UserCheck className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">{activeReportsCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Currently active personnel</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">Team Members</CardTitle>
          <CardDescription>
            Direct reports currently assigned under your management line.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {teamData.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center border rounded-lg border-dashed">
              <Users className="h-10 w-10 text-muted-foreground/40 mb-3" />
              <h3 className="text-sm font-semibold text-foreground">No direct reports yet</h3>
              <p className="text-xs text-muted-foreground max-w-sm mt-1">
                When employees are invited or assigned to report to you, they will appear here.
              </p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Designation</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Joined</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teamData.items.map((emp) => (
                    <TableRow key={emp.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground">{emp.user.name}</span>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Mail className="h-3 w-3" />
                            {emp.user.email}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{emp.employeeCode}</TableCell>
                      <TableCell>
                        {emp.department ? (
                          <Badge variant="outline" className="font-normal text-xs">
                            {emp.department.name}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-xs">{emp.designation || "—"}</TableCell>
                      <TableCell className="text-xs">
                        {emp.phone ? (
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3 text-muted-foreground" />
                            {emp.phone}
                          </span>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={emp.status === EmploymentStatus.ACTIVE ? "outline" : "destructive"}
                          className={
                            emp.status === EmploymentStatus.ACTIVE
                              ? "border-emerald-500/30 text-emerald-600 bg-emerald-500/10 text-[10px]"
                              : "text-[10px]"
                          }
                        >
                          {emp.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {emp.joinedAt ? (
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {new Date(emp.joinedAt).toLocaleDateString()}
                          </span>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
