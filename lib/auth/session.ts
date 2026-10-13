import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { auth } from "./index";
import { canAccessEmployee as rbacCanAccessEmployee } from "@/lib/authorization/rbac";

export class AuthenticationError extends Error {
  constructor(message = "Authentication required") {
    super(message);
    this.name = "AuthenticationError";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "Forbidden: insufficient permissions") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export async function getSessionUser() {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }
  return {
    id: session.user.id,
    email: session.user.email || "",
    name: session.user.name || "",
    role: session.user.role as Role,
  };
}

export async function requireAuth() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function assertAuth() {
  const user = await getSessionUser();
  if (!user) {
    throw new AuthenticationError();
  }
  return user;
}

export async function assertRole(...allowedRoles: Role[]) {
  const user = await assertAuth();
  if (!allowedRoles.includes(user.role)) {
    throw new ForbiddenError(`Role ${user.role} is not permitted for this action`);
  }
  return user;
}

export async function assertCanAccessEmployee(targetEmployeeId: string, employeeId?: string | null) {
  const user = await assertAuth();
  const allowed = rbacCanAccessEmployee(
    { id: user.id, role: user.role, employeeId },
    targetEmployeeId
  );
  if (!allowed) {
    throw new ForbiddenError("Cannot access this employee's data");
  }
  return user;
}
