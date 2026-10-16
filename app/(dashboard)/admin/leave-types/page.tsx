import { Role } from "@prisma/client";
import { assertRole } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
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
import { CalendarDays, CheckCircle2, XCircle } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { PageHeader } from "@/components/layout/page-header";

export default async function LeaveTypesPage() {
  await assertRole(Role.SYSTEM_ADMIN);

  const leaveTypes = await prisma.leaveType.findMany({
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Leave Type Administration"
        description="Configured leave categories, annual day entitlements, and application constraints."
        pageKey="leave-types"
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <CalendarDays className="size-4 text-primary" />
            Configured Leave Types ({leaveTypes.length})
          </CardTitle>
          <CardDescription>
            System-wide leave categories provisioned for employee balances.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {leaveTypes.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CalendarDays />
                </EmptyMedia>
                <EmptyTitle>No leave types configured</EmptyTitle>
                <EmptyDescription>
                  Leave categories provision employee balances and application rules.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Leave Type</TableHead>
                    <TableHead>Default Annual Entitlement</TableHead>
                    <TableHead>Half-Day Supported</TableHead>
                    <TableHead>Requires Note / Reason</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leaveTypes.map((lt) => (
                    <TableRow key={lt.id}>
                      <TableCell className="font-semibold text-foreground">
                        {lt.name}
                      </TableCell>
                      <TableCell>{Number(lt.defaultDaysPerYear)} days / year</TableCell>
                      <TableCell>
                        {lt.halfDaySupported ? (
                          <Badge variant="success" className="gap-1">
                            <CheckCircle2 className="size-3" />
                            Supported
                          </Badge>
                        ) : (
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <XCircle className="size-3.5" />
                            No
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {lt.requiresNote ? (
                          <Badge variant="secondary">Required</Badge>
                        ) : (
                          <span className="text-muted-foreground">Optional</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={lt.isActive ? "success" : "secondary"}>
                          {lt.isActive ? "Active" : "Inactive"}
                        </Badge>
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
