"use client"

import { useActionState, useEffect, useRef } from "react"
import { Role } from "@prisma/client"
import { createInviteAction } from "./actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  CheckCircle2,
  CircleAlert,
  Copy,
  Loader2,
  UserPlus,
} from "lucide-react"
import { toast } from "sonner"

interface InviteFormProps {
  actorRole: Role
  departments: Array<{ id: string; name: string }>
}

export function InviteForm({ actorRole, departments }: InviteFormProps) {
  const [state, formAction, isPending] = useActionState(
    createInviteAction,
    undefined
  )
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state?.success) {
      toast.success(state.success)
      formRef.current?.reset()
    }
  }, [state])

  const copyInviteLink = () => {
    if (state?.inviteUrl) {
      navigator.clipboard.writeText(state.inviteUrl)
      toast.success("Invitation link copied")
    }
  }

  return (
    <div className="grid gap-4">
      {state?.error && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      {state?.inviteUrl && (
        <Alert className="border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="text-emerald-600 dark:text-emerald-400" />
          <AlertTitle className="font-semibold">
            Invitation link ready
          </AlertTitle>
          <AlertDescription className="mt-1 grid gap-2">
            <p className="text-xs">
              The recipient will receive an email. You can also copy the link
              directly.
            </p>
            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={state.inviteUrl}
                className="h-8 bg-background font-mono text-xs select-all"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={copyInviteLink}
                className="shrink-0"
              >
                <Copy data-icon="inline-start" />
                Copy
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <form
        ref={formRef}
        action={formAction}
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        <div className="grid gap-2">
          <Label htmlFor="name">Full name</Label>
          <Input
            id="name"
            name="name"
            placeholder="Jane Doe"
            required
            disabled={isPending}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="jane.doe@company.com"
            required
            disabled={isPending}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="role">Role</Label>
          {actorRole === Role.SYSTEM_ADMIN ? (
            <Select
              name="role"
              defaultValue={Role.EMPLOYEE}
              disabled={isPending}
            >
              <SelectTrigger id="role">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={Role.EMPLOYEE}>Employee</SelectItem>
                <SelectItem value={Role.MANAGER}>Manager</SelectItem>
              </SelectContent>
            </Select>
          ) : (
            <div>
              <input type="hidden" name="role" value={Role.EMPLOYEE} />
              <Input
                value="Employee"
                disabled
                className="bg-muted text-muted-foreground"
              />
            </div>
          )}
        </div>

        <div className="grid gap-2">
          <Label htmlFor="departmentId">Department (optional)</Label>
          <Select name="departmentId" defaultValue="none" disabled={isPending}>
            <SelectTrigger id="departmentId">
              <SelectValue placeholder="Select department" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Unassigned</SelectItem>
              {departments.map((dept) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="pt-2 md:col-span-2">
          <Button
            type="submit"
            disabled={isPending}
            className="w-full sm:w-auto"
          >
            {isPending ? (
              <>
                <Loader2 data-icon="inline-start" className="animate-spin" />
                Sending invitation...
              </>
            ) : (
              <>
                <UserPlus data-icon="inline-start" />
                Send invitation
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
