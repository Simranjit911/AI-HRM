"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { assertRole } from "@/lib/auth/session";
import {
  updateEmployee,
  setManager,
  assignRole,
  deactivateEmployee,
  activateEmployee,
} from "@/lib/services/employee-service";
import { ActionResult, fail, ok } from "@/lib/action-result";

export async function updateEmployeeAdminAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN);
    const employeeId = formData.get("employeeId") as string;
    const designation = (formData.get("designation") as string) || null;
    const departmentId = (formData.get("departmentId") as string) || null;
    const phone = (formData.get("phone") as string) || null;
    const dobString = formData.get("dateOfBirth") as string;

    const dateOfBirth = dobString ? new Date(dobString) : null;

    await updateEmployee(actor, employeeId, {
      designation,
      departmentId,
      phone,
      dateOfBirth,
    });

    revalidatePath("/admin/employees");
    revalidatePath(`/admin/employees/${employeeId}`);
    revalidatePath("/dashboard");
    return ok(undefined, "Employee profile updated successfully");
  } catch (error: unknown) {
    return fail(error instanceof Error ? error.message : "Failed to update employee");
  }
}

export async function setManagerAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN);
    const employeeId = formData.get("employeeId") as string;
    const managerEmployeeId = (formData.get("managerEmployeeId") as string) || null;

    await setManager(actor, employeeId, managerEmployeeId);

    revalidatePath("/admin/employees");
    revalidatePath(`/admin/employees/${employeeId}`);
    revalidatePath("/my-team");
    revalidatePath("/dashboard");
    return ok(undefined, "Manager updated successfully");
  } catch (error: unknown) {
    return fail(error instanceof Error ? error.message : "Failed to assign manager");
  }
}

export async function assignRoleAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN);
    const targetUserId = formData.get("targetUserId") as string;
    const employeeId = formData.get("employeeId") as string;
    const newRole = formData.get("role") as Role;

    if (!targetUserId || !newRole) {
      return fail("Missing required fields");
    }

    await assignRole(actor, targetUserId, newRole);

    revalidatePath("/admin/employees");
    if (employeeId) {
      revalidatePath(`/admin/employees/${employeeId}`);
    }
    revalidatePath("/dashboard");
    return ok(undefined, `Role changed to ${newRole} successfully`);
  } catch (error: unknown) {
    return fail(error instanceof Error ? error.message : "Failed to change role");
  }
}

export async function deactivateEmployeeAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN);
    const employeeId = formData.get("employeeId") as string;

    await deactivateEmployee(actor, employeeId);

    revalidatePath("/admin/employees");
    revalidatePath(`/admin/employees/${employeeId}`);
    revalidatePath("/dashboard");
    return ok(undefined, "Employee deactivated successfully");
  } catch (error: unknown) {
    return fail(error instanceof Error ? error.message : "Failed to deactivate employee");
  }
}

export async function activateEmployeeAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN);
    const employeeId = formData.get("employeeId") as string;

    await activateEmployee(actor, employeeId);

    revalidatePath("/admin/employees");
    revalidatePath(`/admin/employees/${employeeId}`);
    revalidatePath("/dashboard");
    return ok(undefined, "Employee activated successfully");
  } catch (error: unknown) {
    return fail(error instanceof Error ? error.message : "Failed to activate employee");
  }
}
