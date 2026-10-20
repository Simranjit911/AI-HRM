import Link from "next/link"
import { getInviteByToken } from "@/lib/services/invite-service"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { AlertCircle, UserCheck } from "lucide-react"
import { AcceptInviteForm } from "./accept-invite-form"
import { ROLE_LABELS } from "@/lib/authorization/rbac"

export default async function AcceptInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const params = await searchParams
  const token = typeof params.token === "string" ? params.token : ""

  if (!token) {
    return (
      <Card className="border-muted shadow-lg">
        <CardHeader>
          <CardTitle className="text-xl font-semibold">
            Invitation link required
          </CardTitle>
          <CardDescription>
            Open the invitation link from your email to activate your account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>No invitation link found</AlertTitle>
            <AlertDescription className="text-xs">
              Use the link in your invitation email to continue.
            </AlertDescription>
          </Alert>
          <Button asChild className="w-full" variant="outline">
            <Link href="/login">Return to sign in</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  const { valid, reason, invite } = await getInviteByToken(token)

  if (!valid || !invite) {
    return (
      <Card className="border-muted shadow-lg">
        <CardHeader>
          <CardTitle className="text-xl font-semibold">
            Invitation unavailable
          </CardTitle>
          <CardDescription>
            This invitation link cannot be used.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Invitation link unavailable</AlertTitle>
            <AlertDescription className="text-xs">
              {reason || "The invitation link is invalid or has expired."}
            </AlertDescription>
          </Alert>
          <Button asChild className="w-full" variant="outline">
            <Link href="/login">Return to sign in</Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-muted shadow-lg">
      <CardHeader className="space-y-1">
        <div className="flex items-center space-x-2 text-primary">
          <UserCheck className="h-5 w-5" />
          <span className="text-xs font-semibold tracking-wider uppercase">
            Welcome
          </span>
        </div>
        <CardTitle className="text-xl font-semibold">
          Accept your invitation
        </CardTitle>
        <CardDescription>
          Set a password to activate your HR Portal account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Read-only profile details displayed as structured plain text */}
        <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Full name
              </p>
              <p className="text-sm font-semibold">{invite.name}</p>
            </div>
            <Badge variant="secondary">{ROLE_LABELS[invite.role]}</Badge>
          </div>

          <div className="grid grid-cols-1 gap-2 border-t pt-2 text-xs sm:grid-cols-2">
            <div>
              <p className="font-medium text-muted-foreground">Email</p>
              <p className="font-mono break-all text-foreground">
                {invite.email}
              </p>
            </div>
            {invite.department && (
              <div>
                <p className="font-medium text-muted-foreground">Department</p>
                <p className="text-foreground">{invite.department.name}</p>
              </div>
            )}
          </div>
        </div>

        <AcceptInviteForm token={token} />
      </CardContent>
    </Card>
  )
}
