"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { assertRole } from "@/lib/auth/session";
import {
  createDepartment,
  updateDepartment,
  deleteDepartment,
} from "@/lib/services/department-service";
import { ActionResult, fail, ok } from "@/lib/action-result";

export async function createDepartmentAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN);
    const name = formData.get("name") as string;
    const description = (formData.get("description") as string) || null;

    if (!name || !name.trim()) {
      return fail("Department name is required");
    }

    await createDepartment(actor, { name, description });
    revalidatePath("/departments");
    revalidatePath("/admin/departments");
    return ok(undefined, "Department created successfully");
  } catch (error: unknown) {
    return fail(error instanceof Error ? error.message : "Failed to create department");
  }
}

export async function updateDepartmentAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN);
    const id = formData.get("id") as string;
    const name = formData.get("name") as string;
    const description = (formData.get("description") as string) || null;

    if (!id) {
      return fail("Department ID is required");
    }

    await updateDepartment(actor, id, { name, description });
    revalidatePath("/departments");
    revalidatePath("/admin/departments");
    return ok(undefined, "Department updated successfully");
  } catch (error: unknown) {
    return fail(error instanceof Error ? error.message : "Failed to update department");
  }
}

export async function deleteDepartmentAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN);
    const id = formData.get("id") as string;
    if (!id) {
      return fail("Department ID is required");
    }

    await deleteDepartment(actor, id);
    revalidatePath("/departments");
    revalidatePath("/admin/departments");
    return ok(undefined, "Department deleted successfully");
  } catch (error: unknown) {
    return fail(error instanceof Error ? error.message : "Failed to delete department");
  }
}
