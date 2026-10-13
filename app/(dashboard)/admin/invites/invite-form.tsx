"use client";

import { useActionState, useEffect, useRef } from "react";
import { Role } from "@prisma/client";
import { createInviteAction } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CheckCircle2, Copy, Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";

interface InviteFormProps {
  actorRole: Role;
  departments: Array<{ id: string; name: string }>;
}

export function InviteForm({ actorRole, departments }: InviteFormProps) {
  const [state, formAction, isPending] = useActionState(createInviteAction, undefined);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.success) {
      toast.success(state.success);
      formRef.current?.reset();
    }
  }, [state?.success]);

  const copyInviteLink = () => {
    if (state?.inviteUrl) {
      navigator.clipboard.writeText(state.inviteUrl);
      toast.success("Invitation link copied to clipboard!");
    }
  };

  return (
    <div className="space-y-4">
      {state?.error && (
        <div className="rounded-md bg-destructive/15 p-3 text-sm text-destructive font-medium border border-destructive/20">
          {state.error}
        </div>
      )}

      {state?.inviteUrl && (
        <Alert className="border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <AlertTitle className="text-sm font-semibold">Invite link generated</AlertTitle>
          <AlertDescription className="mt-1 space-y-2">
            <p className="text-xs">
              The recipient will receive an email. You can also manually copy the link:
            </p>
            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={state.inviteUrl}
                className="bg-background text-xs font-mono select-all h-8"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={copyInviteLink}
                className="h-8 shrink-0"
              >
                <Copy className="h-3.5 w-3.5 mr-1" />
                Copy
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <form ref={formRef} action={formAction} className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="name">Full Name</Label>
          <Input
            id="name"
            name="name"
            placeholder="Jane Doe"
            required
            disabled={isPending}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email Address</Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="jane.doe@company.com"
            required
            disabled={isPending}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="role">Role</Label>
          {actorRole === Role.SYSTEM_ADMIN ? (
            <Select name="role" defaultValue={Role.EMPLOYEE} disabled={isPending}>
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
              <Input value="Employee (Team Member)" disabled className="bg-muted text-muted-foreground" />
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="departmentId">Department (Optional)</Label>
          <Select name="departmentId" defaultValue="" disabled={isPending}>
            <SelectTrigger id="departmentId">
              <SelectValue placeholder="Select department" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None / Unassigned</SelectItem>
              {departments.map((dept) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="md:col-span-2 pt-2">
          <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating Invitation...
              </>
            ) : (
              <>
                <UserPlus className="mr-2 h-4 w-4" />
                Dispatch Invitation
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
