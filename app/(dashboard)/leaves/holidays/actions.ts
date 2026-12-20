"use server"

import { revalidatePath } from "next/cache"
import { Role } from "@prisma/client"
import { assertRole } from "@/lib/auth/session"
import { prisma } from "@/lib/prisma"
import { ActionResult, fail, ok } from "@/lib/action-result"
import { recordAudit } from "@/lib/services/audit-service"

export async function createHolidayAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN)
    const name = formData.get("name") as string
    const dateStr = formData.get("date") as string
    const isRecurringYearly = formData.get("isRecurringYearly") === "true"

    if (!name || !dateStr) {
      return fail("Enter a holiday name and date.")
    }

    const date = new Date(dateStr)
    date.setHours(0, 0, 0, 0)

    const holiday = await prisma.holiday.create({
      data: {
        name: name.trim(),
        date,
        isRecurringYearly,
      },
    })

    await recordAudit({
      actorUserId: actor.id,
      action: "holiday.created",
      resourceType: "Holiday",
      resourceId: holiday.id,
      changes: { name, date, isRecurringYearly },
    })

    revalidatePath("/leaves/holidays")
    revalidatePath("/admin/holidays")
    revalidatePath("/dashboard")
    return ok(undefined, "Holiday added")
  } catch (error: unknown) {
    return fail(
      error instanceof Error ? error.message : "Could not add holiday."
    )
  }
}

export async function deleteHolidayAction(
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN)
    const id = formData.get("id") as string

    if (!id) return fail("Select a holiday.")

    await prisma.holiday.delete({ where: { id } })

    await recordAudit({
      actorUserId: actor.id,
      action: "holiday.deleted",
      resourceType: "Holiday",
      resourceId: id,
    })

    revalidatePath("/leaves/holidays")
    revalidatePath("/admin/holidays")
    revalidatePath("/dashboard")
    return ok(undefined, "Holiday removed")
  } catch (error: unknown) {
    return fail(
      error instanceof Error ? error.message : "Could not delete holiday."
    )
  }
}
