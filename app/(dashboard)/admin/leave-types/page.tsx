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
import { PageHeader } from "@/components/layout/page-header";

export default async function LeaveTypesPage() {
  await assertRole(Role.SYSTEM_ADMIN);

  const leaveTypes = await prisma.leaveType.findMany({
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leave Type Administration"
        description="Configured leave categories, annual day entitlements, and application constraints."
        pageKey="leave-types"
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-primary" />
            Configured Leave Types ({leaveTypes.length})
          </CardTitle>
          <CardDescription>
            System-wide leave categories provisioned for employee balances.
          </CardDescription>
        </CardHeader>
        <CardContent>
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
                    <TableCell className="text-sm">
                      {Number(lt.defaultDaysPerYear)} days / year
                    </TableCell>
                    <TableCell>
                      {lt.halfDaySupported ? (
                        <span className="flex items-center gap-1 text-xs text-emerald-600 font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Supported
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <XCircle className="h-3.5 w-3.5" />
                          No
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {lt.requiresNote ? (
                        <Badge variant="secondary" className="text-xs">
                          Required
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">Optional</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          lt.isActive
                            ? "border-emerald-500/30 text-emerald-600 bg-emerald-500/10 text-xs"
                            : "text-xs"
                        }
                      >
                        {lt.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
