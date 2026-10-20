"use server"

import { revalidatePath } from "next/cache"
import { Role } from "@prisma/client"
import { assertRole } from "@/lib/auth/session"
import { inviteCreateSchema } from "@/lib/validations/auth"
import { createInvite, revokeInvite } from "@/lib/services/invite-service"

export type InviteActionState = {
  error?: string | null
  success?: string | null
  inviteUrl?: string | null
}

export async function createInviteAction(
  _prevState: InviteActionState | undefined,
  formData: FormData
): Promise<InviteActionState> {
  const actor = await assertRole(Role.SYSTEM_ADMIN, Role.MANAGER)

  const rawRole = formData.get("role") as string
  const rawDepartmentId = formData.get("departmentId") as string
  const parsed = inviteCreateSchema.safeParse({
    email: formData.get("email"),
    name: formData.get("name"),
    role: rawRole ? (rawRole as Role) : Role.EMPLOYEE,
    departmentId:
      rawDepartmentId && rawDepartmentId !== "none" ? rawDepartmentId : null,
  })

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ||
        "Check the invitation details and try again.",
    }
  }

  try {
    const { inviteUrl } = await createInvite({
      email: parsed.data.email,
      name: parsed.data.name,
      role: parsed.data.role,
      departmentId: parsed.data.departmentId,
      actor,
    })

    revalidatePath("/employees/invite")
    revalidatePath("/admin/invites")

    return {
      success: `Invitation created for ${parsed.data.name}`,
      inviteUrl,
    }
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Could not create invitation."
    return { error: message }
  }
}

export async function revokeInviteAction(formData: FormData) {
  const actor = await assertRole(Role.SYSTEM_ADMIN, Role.MANAGER)
  const inviteId = formData.get("inviteId") as string

  if (!inviteId) {
    throw new Error("Select an invitation.")
  }

  await revokeInvite(inviteId, actor)
  revalidatePath("/employees/invite")
  revalidatePath("/admin/invites")
}
