import { Role, EmploymentStatus } from "@prisma/client"
import { assertRole } from "@/lib/auth/session"
import { listEmployees } from "@/lib/services/employee-service"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { StatCard } from "@/components/dashboard/stat-card"
import { EmploymentStatusBadge } from "@/components/ui/status-badge"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Users, Mail, Phone, Calendar, UserCheck } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"

export default async function MyTeamPage() {
  const actor = await assertRole(Role.MANAGER, Role.SYSTEM_ADMIN)

  const teamData = await listEmployees(actor, {
    pageSize: 100,
  })

  const activeReportsCount = teamData.items.filter(
    (e) => e.status === EmploymentStatus.ACTIVE
  ).length

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="My team"
        description="View your direct reports and their contact details."
        pageKey="my-team"
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          title="Direct reports"
          value={teamData.total}
          hint="Total direct reports"
          icon={Users}
        />
        <StatCard
          title="Active members"
          value={activeReportsCount}
          hint="Active employees"
          icon={UserCheck}
          tone="success"
          coloredValue
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Team members
          </CardTitle>
          <CardDescription>People who report directly to you.</CardDescription>
        </CardHeader>
        <CardContent>
          {teamData.items.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users />
                </EmptyMedia>
                <EmptyTitle>No direct reports yet</EmptyTitle>
                <EmptyDescription>
                  Direct reports will appear here once assigned.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Employee ID</TableHead>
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
                          <span className="font-medium text-foreground">
                            {emp.user.name}
                          </span>
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Mail className="size-3" />
                            {emp.user.email}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {emp.employeeCode}
                      </TableCell>
                      <TableCell>
                        {emp.department ? (
                          <Badge variant="outline" className="font-normal">
                            {emp.department.name}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        {emp.designation || "—"}
                      </TableCell>
                      <TableCell className="text-xs">
                        {emp.phone ? (
                          <span className="flex items-center gap-1">
                            <Phone className="size-3 text-muted-foreground" />
                            {emp.phone}
                          </span>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>
                        <EmploymentStatusBadge status={emp.status} />
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {emp.joinedAt ? (
                          <span className="flex items-center gap-1">
                            <Calendar className="size-3" />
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
  )
}
