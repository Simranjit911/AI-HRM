import Link from "next/link"
import { Role } from "@prisma/client"
import { assertRole } from "@/lib/auth/session"
import { prisma } from "@/lib/prisma"
import { listInvites } from "@/lib/services/invite-service"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Trash2 } from "lucide-react"
import { InviteForm } from "./invite-form"
import { revokeInviteAction } from "./actions"
import { PageHeader } from "@/components/layout/page-header"
import { ROLE_LABELS } from "@/lib/authorization/rbac"

export default async function InviteEmployeePage() {
  const user = await assertRole(Role.SYSTEM_ADMIN, Role.MANAGER)

  const [invites, departments] = await Promise.all([
    listInvites(user),
    prisma.department.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ])

  return (
    <div className="space-y-8">
      <PageHeader
        title="Invite employee"
        description="Invite employees to create their HR Portal account. Registration is invite-only."
        pageKey="invites"
      >
        <Button asChild variant="outline" size="sm">
          <Link href="/employees">
            <ArrowLeft data-icon="inline-start" />
            Back to employees
          </Link>
        </Button>
      </PageHeader>

      <Card className="border shadow-sm">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            New invitation
          </CardTitle>
          <CardDescription>
            The invitation email includes a secure link that expires in 7 days.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <InviteForm actorRole={user.role} departments={departments} />
        </CardContent>
      </Card>

      <Card className="border shadow-sm">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Sent invitations
          </CardTitle>
          <CardDescription>
            Track pending, accepted, and expired invitations.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {invites.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-muted-foreground">
                No invitations yet. Send one above to get started.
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
                    <TableHead>Sent</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invites.map((invite) => {
                    const isAccepted = invite.acceptedAt !== null
                    const isExpired =
                      !isAccepted && invite.expiresAt < new Date()
                    const isPending = !isAccepted && !isExpired

                    return (
                      <TableRow key={invite.id}>
                        <TableCell>
                          <div className="text-sm font-medium">
                            {invite.name}
                          </div>
                          <div className="font-mono text-xs text-muted-foreground">
                            {invite.email}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {ROLE_LABELS[invite.role]}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {invite.department?.name || "—"}
                        </TableCell>
                        <TableCell>
                          {isAccepted ? (
                            <Badge className="border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              Accepted
                            </Badge>
                          ) : isExpired ? (
                            <Badge variant="destructive" className="opacity-75">
                              Expired
                            </Badge>
                          ) : (
                            <Badge
                              variant="secondary"
                              className="border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            >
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
                              <input
                                type="hidden"
                                name="inviteId"
                                value={invite.id}
                              />
                              <Button
                                type="submit"
                                variant="ghost"
                                size="sm"
                                className="h-8 text-destructive hover:text-destructive"
                              >
                                <Trash2 className="mr-1 h-3.5 w-3.5" />
                                Revoke
                              </Button>
                            </form>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
