import "server-only";
import { prisma } from "@/lib/prisma";

/**
 * Shared identifier resolvers for AI tools.
 *
 * LLM tool calls frequently pass human-readable identifiers (department names,
 * employee codes, emails, document titles) instead of canonical database IDs.
 * These helpers resolve either form to the real record so tools fail with
 * actionable messages instead of raw validation errors.
 */

export async function resolveDepartment(identifier: string) {
  const value = identifier.trim();
  if (!value) return null;

  const byId = await prisma.department?.findUnique?.({ where: { id: value } });
  if (byId) return byId;

  const byExactName = await prisma.department?.findFirst?.({
    where: { name: { equals: value, mode: "insensitive" } },
  });
  if (byExactName) return byExactName;

  return (
    (await prisma.department?.findFirst?.({
      where: { name: { contains: value, mode: "insensitive" } },
    })) ?? null
  );
}

export async function resolveEmployee(identifier: string) {
  const value = identifier.trim();
  if (!value) return null;

  const byIdOrUserId = await prisma.employee?.findFirst?.({
    where: { OR: [{ id: value }, { userId: value }] },
  });
  if (byIdOrUserId) return byIdOrUserId;

  const byCode = await prisma.employee?.findFirst?.({
    where: { employeeCode: { equals: value, mode: "insensitive" } },
  });
  if (byCode) return byCode;

  return (
    (await prisma.employee?.findFirst?.({
      where: { user: { email: { equals: value, mode: "insensitive" } } },
    })) ?? null
  );
}

export async function resolveUser(identifier: string) {
  const value = identifier.trim();
  if (!value) return null;

  const byId = await prisma.user?.findUnique?.({ where: { id: value } });
  if (byId) return byId;

  const byEmail = await prisma.user?.findFirst?.({
    where: { email: { equals: value, mode: "insensitive" } },
  });
  if (byEmail) return byEmail;

  const employee = await prisma.employee?.findFirst?.({
    where: {
      OR: [
        { id: value },
        { employeeCode: { equals: value, mode: "insensitive" } },
      ],
    },
    include: { user: true },
  });

  return employee?.user ?? null;
}

export async function resolveDocument(identifier: string) {
  const value = identifier.trim();
  if (!value) return null;

  const byId = await prisma.document?.findUnique?.({ where: { id: value } });
  if (byId) return byId;

  const byTitle = await prisma.document?.findFirst?.({
    where: { title: { equals: value, mode: "insensitive" }, isActive: true },
  });
  if (byTitle) return byTitle;

  return (
    (await prisma.document?.findFirst?.({
      where: { title: { contains: value, mode: "insensitive" }, isActive: true },
    })) ?? null
  );
}

/**
 * Resolves a leave category by canonical ID, linked leave-balance ID, or name
 * (exact or partial, case-insensitive).
 */
export async function resolveLeaveType(identifier: string) {
  const trimmed = identifier.trim();
  if (!trimmed) return null;

  // 1. Exact ID match
  let leaveType = await prisma.leaveType.findUnique({
    where: { id: trimmed },
  });
  if (leaveType) return leaveType;

  // 2. Check if identifier is actually a LeaveBalance ID
  if (prisma.leaveBalance?.findUnique) {
    const balance = await prisma.leaveBalance.findUnique({
      where: { id: trimmed },
      include: { leaveType: true },
    });
    if (balance?.leaveType) {
      return balance.leaveType;
    }
  }

  // 3. Exact case-insensitive match on category name
  if (prisma.leaveType?.findFirst) {
    leaveType = await prisma.leaveType.findFirst({
      where: {
        name: { equals: trimmed, mode: "insensitive" },
      },
    });
    if (leaveType) return leaveType;

    // 4. Partial / contains match on category name (e.g. "casual" -> "Casual Leave")
    leaveType = await prisma.leaveType.findFirst({
      where: {
        name: { contains: trimmed, mode: "insensitive" },
      },
    });
    if (leaveType) return leaveType;
  }

  return null;
}
