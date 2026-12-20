"use server"

import { revalidatePath } from "next/cache"
import { Role } from "@prisma/client"
import { assertRole } from "@/lib/auth/session"
import {
  updateEmployee,
  setManager,
  assignRole,
  deactivateEmployee,
  activateEmployee,
} from "@/lib/services/employee-service"
import { ActionResult, fail, ok } from "@/lib/action-result"
import { ROLE_LABELS } from "@/lib/authorization/rbac"

export async function updateEmployeeAdminAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN)
    const employeeId = formData.get("employeeId") as string
    const designation = (formData.get("designation") as string) || null
    const departmentId = (formData.get("departmentId") as string) || null
    const phone = (formData.get("phone") as string) || null
    const dobString = formData.get("dateOfBirth") as string

    const dateOfBirth = dobString ? new Date(dobString) : null

    await updateEmployee(actor, employeeId, {
      designation,
      departmentId,
      phone,
      dateOfBirth,
    })

    revalidatePath("/employees")
    revalidatePath(`/employees/${employeeId}`)
    revalidatePath("/admin/employees")
    revalidatePath(`/admin/employees/${employeeId}`)
    revalidatePath("/dashboard")
    return ok(undefined, "Employee profile updated")
  } catch (error: unknown) {
    return fail(
      error instanceof Error ? error.message : "Could not update employee."
    )
  }
}

export async function setManagerAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN)
    const employeeId = formData.get("employeeId") as string
    const managerEmployeeId =
      (formData.get("managerEmployeeId") as string) || null

    await setManager(actor, employeeId, managerEmployeeId)

    revalidatePath("/employees")
    revalidatePath(`/employees/${employeeId}`)
    revalidatePath("/admin/employees")
    revalidatePath(`/admin/employees/${employeeId}`)
    revalidatePath("/my-team")
    revalidatePath("/dashboard")
    return ok(undefined, "Manager updated")
  } catch (error: unknown) {
    return fail(
      error instanceof Error ? error.message : "Could not assign manager."
    )
  }
}

export async function assignRoleAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN)
    const employeeId = formData.get("employeeId") as string
    const newRole = formData.get("role") as Role

    if (!newRole || !["EMPLOYEE", "MANAGER"].includes(newRole)) {
      return fail("Choose Employee or Manager.")
    }

    await assignRole(actor, employeeId, newRole)

    revalidatePath("/employees")
    revalidatePath(`/employees/${employeeId}`)
    revalidatePath("/admin/employees")
    revalidatePath(`/admin/employees/${employeeId}`)
    revalidatePath("/dashboard")
    return ok(undefined, `Role updated to ${ROLE_LABELS[newRole]}`)
  } catch (error: unknown) {
    return fail(
      error instanceof Error ? error.message : "Could not update role."
    )
  }
}

export async function deactivateEmployeeAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN)
    const employeeId = formData.get("employeeId") as string

    await deactivateEmployee(actor, employeeId)

    revalidatePath("/employees")
    revalidatePath(`/employees/${employeeId}`)
    revalidatePath("/admin/employees")
    revalidatePath(`/admin/employees/${employeeId}`)
    revalidatePath("/dashboard")
    return ok(undefined, "Employee deactivated")
  } catch (error: unknown) {
    return fail(
      error instanceof Error ? error.message : "Could not deactivate employee."
    )
  }
}

export async function activateEmployeeAction(
  _prevState: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  try {
    const actor = await assertRole(Role.SYSTEM_ADMIN)
    const employeeId = formData.get("employeeId") as string

    await activateEmployee(actor, employeeId)

    revalidatePath("/employees")
    revalidatePath(`/employees/${employeeId}`)
    revalidatePath("/admin/employees")
    revalidatePath(`/admin/employees/${employeeId}`)
    revalidatePath("/dashboard")
    return ok(undefined, "Employee reactivated")
  } catch (error: unknown) {
    return fail(
      error instanceof Error ? error.message : "Could not reactivate employee."
    )
  }
}
