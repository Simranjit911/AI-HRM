import Link from "next/link"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { AlertCircle } from "lucide-react"
import { ResetPasswordForm } from "./reset-password-form"

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const params = await searchParams
  const token = typeof params.token === "string" ? params.token : ""

  return (
    <Card className="border-muted shadow-lg">
      <CardHeader className="space-y-1">
        <CardTitle className="text-xl font-semibold">Reset password</CardTitle>
        <CardDescription>
          Choose a new password for your account.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {token ? (
          <ResetPasswordForm token={token} />
        ) : (
          <div className="space-y-4">
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Reset link unavailable</AlertTitle>
              <AlertDescription className="text-xs">
                This password reset link is invalid. Request a new link.
              </AlertDescription>
            </Alert>
            <Button asChild className="w-full" variant="outline">
              <Link href="/forgot-password">Request a new link</Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
