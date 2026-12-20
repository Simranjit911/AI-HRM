import { NotificationType, Prisma } from "@prisma/client";
import { cache } from "react";
import { prisma } from "@/lib/prisma";

export interface NotifyParams {
  recipientUserId: string;
  type: NotificationType;
  title: string;
  body: string;
  linkUrl?: string | null;
  actorUserId?: string | null;
  resourceType?: string | null;
  resourceId?: string | null;
  dedupeKey?: string | null;
}

/**
 * Dispatches an insert-only notification.
 * Handles dedupeKey collisions (P2002) as idempotent success.
 * Non-fatal: failures are logged so calling business mutations do not abort.
 */
export async function notify(
  params: NotifyParams,
  tx?: Prisma.TransactionClient
) {
  const db = tx ?? prisma;
  try {
    return await db.notification.create({
      data: {
        recipientUserId: params.recipientUserId,
        type: params.type,
        title: params.title,
        body: params.body,
        linkUrl: params.linkUrl ?? null,
        actorUserId: params.actorUserId ?? null,
        resourceType: params.resourceType ?? null,
        resourceId: params.resourceId ?? null,
        dedupeKey: params.dedupeKey ?? null,
      },
    });
  } catch (error: unknown) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code: string }).code === "P2002" &&
      params.dedupeKey
    ) {
      // Idempotent duplicate send
      return await db.notification.findUnique({
        where: { dedupeKey: params.dedupeKey },
      });
    }
    console.error("Failed to create notification:", error);
    return null;
  }
}

export async function listNotifications(userId: string, limit = 50) {
  return prisma.notification.findMany({
    where: { recipientUserId: userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export const getUnreadCount = cache(async function getUnreadCount(userId: string) {
  return prisma.notification.count({
    where: {
      recipientUserId: userId,
      isRead: false,
    },
  });
});

export async function markAsRead(userId: string, notificationId: string) {
  return prisma.notification.updateMany({
    where: {
      id: notificationId,
      recipientUserId: userId,
    },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });
}

export async function markAllAsRead(userId: string) {
  return prisma.notification.updateMany({
    where: {
      recipientUserId: userId,
      isRead: false,
    },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  });
}
