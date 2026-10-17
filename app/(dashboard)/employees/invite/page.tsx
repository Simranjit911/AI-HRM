import Link from "next/link";
import { Role } from "@prisma/client";
import { assertRole } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { listInvites } from "@/lib/services/invite-service";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Trash2 } from "lucide-react";
import { InviteForm } from "./invite-form";
import { revokeInviteAction } from "./actions";
import { PageHeader } from "@/components/layout/page-header";

export default async function InviteEmployeePage() {
  const user = await assertRole(Role.SYSTEM_ADMIN, Role.MANAGER);

  const [invites, departments] = await Promise.all([
    listInvites(user),
    prisma.department.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Invite Employee"
        description="Send secure invitations to onboard new employees. Registration is strictly invite-only."
        pageKey="invites"
      >
        <Button asChild variant="outline" size="sm">
          <Link href="/employees">
            <ArrowLeft data-icon="inline-start" />
            Employees Directory
          </Link>
        </Button>
      </PageHeader>

      <Card className="border shadow-sm">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Send New Invitation</CardTitle>
          <CardDescription>
            The invite link will be emailed to the recipient and remains valid for 7 days.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <InviteForm actorRole={user.role} departments={departments} />
        </CardContent>
      </Card>

      <Card className="border shadow-sm">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Sent Invitations</CardTitle>
          <CardDescription>
            Track status of pending, accepted, and expired invitations.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {invites.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-muted-foreground">
                No pending invites — send your first one above.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Recipient</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Sent Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invites.map((invite) => {
                    const isAccepted = invite.acceptedAt !== null;
                    const isExpired = !isAccepted && invite.expiresAt < new Date();
                    const isPending = !isAccepted && !isExpired;

                    return (
                      <TableRow key={invite.id}>
                        <TableCell>
                          <div className="font-medium text-sm">{invite.name}</div>
                          <div className="text-xs text-muted-foreground font-mono">
                            {invite.email}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize text-xs">
                            {invite.role.replace("_", " ").toLowerCase()}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {invite.department?.name || "—"}
                        </TableCell>
                        <TableCell>
                          {isAccepted ? (
                            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                              Accepted
                            </Badge>
                          ) : isExpired ? (
                            <Badge variant="destructive" className="opacity-75">
                              Expired
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
                              Pending
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(invite.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          {isPending && (
                            <form action={revokeInviteAction}>
                              <input type="hidden" name="inviteId" value={invite.id} />
                              <Button
                                type="submit"
                                variant="ghost"
                                size="sm"
                                className="h-8 text-destructive hover:text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5 mr-1" />
                                Revoke
                              </Button>
                            </form>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
