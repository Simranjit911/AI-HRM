import { AnnouncementAudience, NotificationType, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAudit } from "./audit-service";
import { notify } from "./notification-service";

export interface AnnouncementActor {
  id: string;
  role: Role;
  name?: string;
  email?: string;
}

export interface CreateAnnouncementInput {
  title: string;
  body: string;
  audience?: AnnouncementAudience;
  departmentId?: string | null;
  expiresAt?: Date | string | null;
}

/**
 * Creates an announcement and broadcasts notifications to the target audience.
 */
export async function createAnnouncement(
  actor: AnnouncementActor,
  input: CreateAnnouncementInput
) {
  const isAdmin = actor.role === Role.SYSTEM_ADMIN;
  const isManager = actor.role === Role.MANAGER;

  if (!isAdmin && !isManager) {
    throw new Error("Only administrators and managers can publish announcements");
  }

  const title = input.title.trim();
  const body = input.body.trim();
  if (!title || !body) {
    throw new Error("Title and body are required for an announcement");
  }

  const audience = input.audience ?? AnnouncementAudience.ALL_EMPLOYEES;
  let departmentId = input.departmentId ?? null;

  // If manager, enforce that audience is their department only
  if (isManager && !isAdmin) {
    const managerEmp = await prisma.employee.findUnique({
      where: { userId: actor.id },
      select: { departmentId: true },
    });
    if (!managerEmp?.departmentId) {
      throw new Error("Managers without an assigned department cannot publish announcements");
    }
    departmentId = managerEmp.departmentId;
  }

  const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;

  const announcement = await prisma.announcement.create({
    data: {
      title,
      body,
      audience,
      departmentId,
      expiresAt,
      createdById: actor.id,
      isActive: true,
    },
    include: {
      department: true,
      createdBy: { select: { name: true } },
    },
  });

  await recordAudit({
    actorUserId: actor.id,
    action: "announcement.created",
    resourceType: "Announcement",
    resourceId: announcement.id,
    changes: { title, audience, departmentId },
  });

  // Target recipients for notification broadcast
  const recipientUsers = await prisma.user.findMany({
    where: {
      isActive: true,
      NOT: { id: actor.id },
      ...(audience === AnnouncementAudience.DEPARTMENT && departmentId
        ? { employee: { departmentId } }
        : {}),
    },
    select: { id: true },
  });

  for (const recipient of recipientUsers) {
    await notify({
      recipientUserId: recipient.id,
      type: NotificationType.ANNOUNCEMENT,
      title: "New Announcement",
      body: title,
      linkUrl: "/dashboard",
      actorUserId: actor.id,
      resourceType: "Announcement",
      resourceId: announcement.id,
      dedupeKey: `announcement_${announcement.id}_${recipient.id}`,
    });
  }

  return announcement;
}

/**
 * Lists active announcements filtered by user's authorized audience.
 */
export async function listForUser(user: { id: string; role: Role }) {
  const employee = await prisma.employee.findUnique({
    where: { userId: user.id },
    select: { departmentId: true },
  });

  const now = new Date();

  return prisma.announcement.findMany({
    where: {
      isActive: true,
      OR: [
        { expiresAt: null },
        { expiresAt: { gt: now } },
      ],
      AND: [
        {
          OR: [
            { audience: AnnouncementAudience.ALL_EMPLOYEES },
            ...(employee?.departmentId
              ? [
                  {
                    audience: AnnouncementAudience.DEPARTMENT,
                    departmentId: employee.departmentId,
                  },
                ]
              : []),
          ],
        },
      ],
    },
    include: {
      department: true,
      createdBy: { select: { name: true } },
      reads: {
        where: { userId: user.id },
      },
    },
    orderBy: { publishedAt: "desc" },
    take: 20,
  });
}

/**
 * Idempotently marks an announcement as read by the user.
 */
export async function markRead(userId: string, announcementId: string) {
  return prisma.announcementRead.upsert({
    where: {
      announcementId_userId: {
        announcementId,
        userId,
      },
    },
    update: {
      readAt: new Date(),
    },
    create: {
      announcementId,
      userId,
      readAt: new Date(),
    },
  });
}
