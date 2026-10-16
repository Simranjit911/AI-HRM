"use server";

import { revalidatePath } from "next/cache";
import { assertAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { verifyPassword, hashPassword } from "@/lib/auth/password";
import { updateEmployee } from "@/lib/services/employee-service";
import { ActionResult, fail, ok } from "@/lib/action-result";
import { recordAudit } from "@/lib/services/audit-service";

export async function updatePhoneSelfAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertAuth();
    const phone = formData.get("phone") as string;

    const employee = await prisma.employee.findUnique({
      where: { userId: actor.id },
    });

    if (!employee) {
      return fail("Employee profile not found for this user");
    }

    await updateEmployee(actor, employee.id, {
      phone: phone ? phone.trim() : null,
    });

    revalidatePath("/profile");
    return ok(undefined, "Phone number updated successfully");
  } catch (error: unknown) {
    return fail(error instanceof Error ? error.message : "Failed to update phone number");
  }
}

export async function changePasswordAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertAuth();
    const currentPassword = formData.get("currentPassword") as string;
    const newPassword = formData.get("newPassword") as string;
    const confirmPassword = formData.get("confirmPassword") as string;

    if (!currentPassword || !newPassword) {
      return fail("Current password and new password are required");
    }

    if (newPassword.length < 8) {
      return fail("New password must be at least 8 characters long");
    }

    if (newPassword !== confirmPassword) {
      return fail("New passwords do not match");
    }

    const user = await prisma.user.findUnique({
      where: { id: actor.id },
    });

    if (!user) {
      return fail("User not found");
    }

    const isValid = await verifyPassword(currentPassword, user.passwordHash);
    if (!isValid) {
      return fail("Current password is incorrect");
    }

    const newHash = await hashPassword(newPassword);

    await prisma.user.update({
      where: { id: actor.id },
      data: { passwordHash: newHash },
    });

    await recordAudit({
      actorUserId: actor.id,
      action: "user.password_changed",
      resourceType: "User",
      resourceId: actor.id,
    });

    return ok(undefined, "Password updated successfully");
  } catch (error: unknown) {
    return fail(error instanceof Error ? error.message : "Failed to change password");
  }
}
