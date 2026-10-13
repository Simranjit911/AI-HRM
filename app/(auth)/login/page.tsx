import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CheckCircle2 } from "lucide-react";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const isInvited = params.invited === "1";
  const isReset = params.reset === "1";
  const isVerified = params.verified === "1";

  return (
    <Card className="shadow-lg border-muted">
      <CardHeader className="space-y-1">
        <CardTitle className="text-xl font-semibold">Sign in to your account</CardTitle>
        <CardDescription>
          Enter your credentials to access the HR platform
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isInvited && (
          <Alert className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <AlertTitle className="font-medium">Invitation accepted!</AlertTitle>
            <AlertDescription className="text-xs">
              Your profile has been created. Please sign in with your password.
            </AlertDescription>
          </Alert>
        )}

        {isReset && (
          <Alert className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <AlertTitle className="font-medium">Password updated</AlertTitle>
            <AlertDescription className="text-xs">
              Your password has been reset successfully. Please log in with your new credentials.
            </AlertDescription>
          </Alert>
        )}

        {isVerified && (
          <Alert className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <AlertTitle className="font-medium">Email verified</AlertTitle>
            <AlertDescription className="text-xs">
              Your email address has been verified. You may now sign in.
            </AlertDescription>
          </Alert>
        )}

        <LoginForm />
      </CardContent>
    </Card>
  );
}
