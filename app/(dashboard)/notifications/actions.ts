"use server"

import { revalidatePath } from "next/cache"
import { assertAuth } from "@/lib/auth/session"
import { markAsRead, markAllAsRead } from "@/lib/services/notification-service"
import { markRead as markAnnouncementRead } from "@/lib/services/announcement-service"
import { ActionResult, fail, ok } from "@/lib/action-result"

export async function markNotificationReadAction(
  notificationId: string
): Promise<ActionResult> {
  try {
    const actor = await assertAuth()
    await markAsRead(actor.id, notificationId)

    revalidatePath("/notifications")
    revalidatePath("/dashboard")
    return ok(undefined)
  } catch (error: unknown) {
    return fail(
      error instanceof Error
        ? error.message
        : "Could not mark notification as read."
    )
  }
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  try {
    const actor = await assertAuth()
    await markAllAsRead(actor.id)

    revalidatePath("/notifications")
    revalidatePath("/dashboard")
    return ok(undefined, "All notifications marked as read")
  } catch (error: unknown) {
    return fail(
      error instanceof Error
        ? error.message
        : "Could not mark all notifications as read."
    )
  }
}

export async function markAnnouncementReadAction(
  announcementId: string
): Promise<ActionResult> {
  try {
    const actor = await assertAuth()
    await markAnnouncementRead(actor.id, announcementId)

    revalidatePath("/dashboard")
    revalidatePath("/announcement")
    return ok(undefined)
  } catch (error: unknown) {
    return fail(
      error instanceof Error
        ? error.message
        : "Could not mark announcement as read."
    )
  }
}
