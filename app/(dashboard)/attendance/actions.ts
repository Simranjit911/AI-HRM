"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { assertAuth, assertRole } from "@/lib/auth/session";
import {
  checkIn,
  checkOut,
  createCorrectionRequest,
  decideCorrectionRequest,
} from "@/lib/services/attendance-service";
import { ActionResult, fail, ok } from "@/lib/action-result";

export async function checkInAction(): Promise<ActionResult> {
  try {
    const actor = await assertAuth();
    await checkIn(actor);

    revalidatePath("/attendance");
    revalidatePath("/dashboard");
    return ok(undefined, "Checked in successfully!");
  } catch (error: unknown) {
    return fail(error instanceof Error ? error.message : "Failed to check in");
  }
}

export async function checkOutAction(): Promise<ActionResult> {
  try {
    const actor = await assertAuth();
    await checkOut(actor);

    revalidatePath("/attendance");
    revalidatePath("/dashboard");
    return ok(undefined, "Checked out successfully!");
  } catch (error: unknown) {
    return fail(error instanceof Error ? error.message : "Failed to check out");
  }
}

export async function createCorrectionAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertAuth();
    const attendanceRecordId = formData.get("attendanceRecordId") as string;
    const requestedCheckIn = (formData.get("requestedCheckIn") as string) || null;
    const requestedCheckOut = (formData.get("requestedCheckOut") as string) || null;
    const reason = formData.get("reason") as string;

    if (!attendanceRecordId || !reason) {
      return fail("Missing required fields for correction request");
    }

    await createCorrectionRequest(actor, {
      attendanceRecordId,
      requestedCheckIn,
      requestedCheckOut,
      reason,
    });

    revalidatePath("/attendance");
    return ok(undefined, "Correction request submitted successfully");
  } catch (error: unknown) {
    return fail(error instanceof Error ? error.message : "Failed to submit correction request");
  }
}

export async function decideCorrectionAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.MANAGER, Role.SYSTEM_ADMIN);
    const correctionId = formData.get("correctionId") as string;
    const decision = formData.get("decision") as "APPROVED" | "REJECTED";
    const comment = (formData.get("comment") as string) || null;

    if (!correctionId || !decision) {
      return fail("Missing correction decision parameters");
    }

    await decideCorrectionRequest(actor, correctionId, decision, comment);

    revalidatePath("/attendance");
    revalidatePath("/approvals");
    revalidatePath("/dashboard");
    return ok(undefined, `Correction request ${decision.toLowerCase()} successfully`);
  } catch (error: unknown) {
    return fail(error instanceof Error ? error.message : "Failed to review correction request");
  }
}
