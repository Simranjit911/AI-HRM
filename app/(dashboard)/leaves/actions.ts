"use server"

import { revalidatePath } from "next/cache"
import { HalfDay, Role } from "@prisma/client"
import { assertAuth, assertRole } from "@/lib/auth/session"
import {
  createLeaveRequest,
  decideLeaveRequest,
  decideManyLeaveRequests,
  cancelLeaveRequest,
  calculateLeaveDays,
} from "@/lib/services/leave-service"
import { ActionResult, fail, ok } from "@/lib/action-result"

export async function createLeaveAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertAuth()
    const leaveTypeId = formData.get("leaveTypeId") as string
    const startDate = formData.get("startDate") as string
    const endDate = formData.get("endDate") as string
    const halfDay = (formData.get("halfDay") as HalfDay) || HalfDay.NONE
    const reason = (formData.get("reason") as string) || null

    if (!leaveTypeId || !startDate || !endDate) {
      return fail("Choose a leave type and enter the start and end dates.")
    }

    await createLeaveRequest(actor, {
      leaveTypeId,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      halfDay,
      reason,
    })

    revalidatePath("/leaves")
    revalidatePath("/leaves/approvals")
    revalidatePath("/leave")
    revalidatePath("/approvals")
    revalidatePath("/dashboard")
    return ok(undefined, "Leave request submitted")
  } catch (error: unknown) {
    return fail(
      error instanceof Error ? error.message : "Could not submit leave request."
    )
  }
}

export async function decideLeaveAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.MANAGER, Role.SYSTEM_ADMIN)
    const id = formData.get("id") as string
    const decision = formData.get("decision") as "APPROVED" | "REJECTED"
    const comment = (formData.get("comment") as string) || null

    if (!id || !decision) {
      return fail("Select a leave request and a decision.")
    }

    await decideLeaveRequest(actor, id, decision, comment)

    revalidatePath("/leaves/approvals")
    revalidatePath("/leaves")
    revalidatePath("/approvals")
    revalidatePath("/leave")
    revalidatePath("/dashboard")
    return ok(
      undefined,
      decision === "APPROVED"
        ? "Leave request approved"
        : "Leave request rejected"
    )
  } catch (error: unknown) {
    return fail(
      error instanceof Error ? error.message : "Could not review leave request."
    )
  }
}

export async function decideManyLeaveAction(
  ids: string[],
  decision: "APPROVED" | "REJECTED",
  comment?: string
): Promise<ActionResult<{ successCount: number; failureCount: number }>> {
  try {
    const actor = await assertRole(Role.MANAGER, Role.SYSTEM_ADMIN)
    const results = await decideManyLeaveRequests(actor, ids, decision, comment)

    const successCount = results.filter((r) => r.success).length
    const failureCount = results.filter((r) => !r.success).length

    revalidatePath("/leaves/approvals")
    revalidatePath("/leaves")
    revalidatePath("/approvals")
    revalidatePath("/leave")
    revalidatePath("/dashboard")

    const processed = `${successCount} ${successCount === 1 ? "request" : "requests"} processed`
    return ok(
      { successCount, failureCount },
      failureCount === 0
        ? processed
        : `${processed}. ${failureCount} ${failureCount === 1 ? "request" : "requests"} could not be processed.`
    )
  } catch (error: unknown) {
    return fail(
      error instanceof Error
        ? error.message
        : "Could not process leave requests."
    )
  }
}

export async function cancelLeaveAction(
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertAuth()
    const id = formData.get("id") as string
    if (!id) {
      return fail("Select a leave request.")
    }

    await cancelLeaveRequest(actor, id)

    revalidatePath("/leaves")
    revalidatePath("/leaves/approvals")
    revalidatePath("/leave")
    revalidatePath("/approvals")
    revalidatePath("/dashboard")
    return ok(undefined, "Leave request cancelled")
  } catch (error: unknown) {
    return fail(
      error instanceof Error ? error.message : "Could not cancel leave request."
    )
  }
}

export async function previewLeaveDaysAction(
  startDateStr: string,
  endDateStr: string,
  halfDay: HalfDay = HalfDay.NONE
): Promise<{ days: number }> {
  try {
    if (!startDateStr || !endDateStr) return { days: 0 }
    const start = new Date(startDateStr)
    const end = new Date(endDateStr)
    if (end < start) return { days: 0 }

    const days = await calculateLeaveDays(start, end, halfDay)
    return { days }
  } catch {
    return { days: 0 }
  }
}
