import { prisma } from "@/lib/prisma";
import { AuditOrigin, Prisma } from "@prisma/client";

export interface RecordAuditParams {
  actorUserId?: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  changes?: Prisma.InputJsonValue | null;
  origin?: AuditOrigin;
}

export async function recordAudit(
  params: RecordAuditParams,
  tx?: Prisma.TransactionClient
) {
  const db = tx ?? prisma;
  try {
    return await db.auditLog.create({
      data: {
        actorUserId: params.actorUserId ?? null,
        action: params.action,
        resourceType: params.resourceType,
        resourceId: params.resourceId,
        changes: params.changes ?? undefined,
        origin: params.origin ?? AuditOrigin.UI,
      },
    });
  } catch (error) {
    // Non-fatal logging for audit writes so business mutations don't crash if audit fails
    console.error("Failed to record audit log:", error);
    return null;
  }
}
