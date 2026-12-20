"use server"

import { revalidatePath } from "next/cache"
import { Role } from "@prisma/client"
import { assertRole } from "@/lib/auth/session"
import { prisma } from "@/lib/prisma"
import { ActionResult, fail, ok } from "@/lib/action-result"
import { recordAudit } from "@/lib/services/audit-service"

export async function updateScheduleAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN)
    const id = formData.get("id") as string
    const name = formData.get("name") as string
    const startTime = formData.get("startTime") as string
    const endTime = formData.get("endTime") as string
    const graceMinutes = parseInt(
      (formData.get("graceMinutes") as string) || "10",
      10
    )
    const breakMinutes = parseInt(
      (formData.get("breakMinutes") as string) || "0",
      10
    )

    // Parse working days array
    const rawWorkingDays = formData.getAll("workingDays")
    const workingDays = rawWorkingDays
      .map((d) => parseInt(d as string, 10))
      .filter((n) => !isNaN(n))

    if (!name || !startTime || !endTime) {
      return fail("Enter the schedule name, start time, and end time.")
    }

    const updated = await prisma.workSchedule.upsert({
      where: { id: id || "active-schedule" },
      update: {
        name,
        startTime,
        endTime,
        graceMinutes,
        breakMinutes,
        workingDays: workingDays.length > 0 ? workingDays : [1, 2, 3, 4, 5],
      },
      create: {
        name,
        startTime,
        endTime,
        graceMinutes,
        breakMinutes,
        workingDays: workingDays.length > 0 ? workingDays : [1, 2, 3, 4, 5],
        isActive: true,
      },
    })

    await recordAudit({
      actorUserId: actor.id,
      action: "schedule.updated",
      resourceType: "WorkSchedule",
      resourceId: updated.id,
      changes: { startTime, endTime, graceMinutes, workingDays },
    })

    revalidatePath("/leaves/schedules")
    revalidatePath("/admin/schedule")
    revalidatePath("/dashboard")
    return ok(undefined, "Work schedule updated")
  } catch (error: unknown) {
    return fail(
      error instanceof Error ? error.message : "Could not update work schedule."
    )
  }
}
