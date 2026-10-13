import Link from "next/link";
import { getInviteByToken } from "@/lib/services/invite-service";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertCircle, UserCheck } from "lucide-react";
import { AcceptInviteForm } from "./accept-invite-form";

export default async function AcceptInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";

  if (!token) {
    return (
      <Card className="shadow-lg border-muted">
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Invitation Required</CardTitle>
          <CardDescription>
            A valid invitation link is required to access account activation.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Missing Invitation Token</AlertTitle>
            <AlertDescription className="text-xs">
              Please click the link directly from the invitation email sent to you.
            </AlertDescription>
          </Alert>
          <Button asChild className="w-full" variant="outline">
            <Link href="/login">Return to Sign In</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { valid, reason, invite } = await getInviteByToken(token);

  if (!valid || !invite) {
    return (
      <Card className="shadow-lg border-muted">
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Invalid Invitation</CardTitle>
          <CardDescription>We could not process this invitation link.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Invitation Error</AlertTitle>
            <AlertDescription className="text-xs">
              {reason || "The invitation link is invalid or has expired."}
            </AlertDescription>
          </Alert>
          <Button asChild className="w-full" variant="outline">
            <Link href="/login">Return to Sign In</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-lg border-muted">
      <CardHeader className="space-y-1">
        <div className="flex items-center space-x-2 text-primary">
          <UserCheck className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-wider">Welcome</span>
        </div>
        <CardTitle className="text-xl font-semibold">Accept Your Invitation</CardTitle>
        <CardDescription>
          Set up your password to activate your HR portal account
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Read-only profile details displayed as structured plain text */}
        <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Full Name</p>
              <p className="text-sm font-semibold">{invite.name}</p>
            </div>
            <Badge variant="secondary" className="capitalize">
              {invite.role.replace("_", " ").toLowerCase()}
            </Badge>
          </div>

          <div className="border-t pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div>
              <p className="font-medium text-muted-foreground">Email</p>
              <p className="font-mono text-foreground break-all">{invite.email}</p>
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
  );
}
