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

  let audience = input.audience ?? AnnouncementAudience.ALL_EMPLOYEES;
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
    audience = AnnouncementAudience.DEPARTMENT;
    departmentId = managerEmp.departmentId;
  }

  if (audience === AnnouncementAudience.DEPARTMENT && !departmentId) {
    throw new Error("Select a department for department-targeted announcements");
  }
  if (audience === AnnouncementAudience.ALL_EMPLOYEES) {
    departmentId = null;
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
      linkUrl: "/announcement",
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

export interface UpdateAnnouncementInput {
  title?: string;
  body?: string;
  audience?: AnnouncementAudience;
  departmentId?: string | null;
  expiresAt?: Date | string | null;
}

/**
 * Lists announcements the actor can manage:
 * - SYSTEM_ADMIN: all announcements (including archived).
 * - MANAGER: announcements they published.
 * - EMPLOYEE: none.
 */
export async function listManagedAnnouncements(actor: AnnouncementActor) {
  if (actor.role === Role.EMPLOYEE) {
    return [];
  }

  const where =
    actor.role === Role.SYSTEM_ADMIN ? {} : { createdById: actor.id };

  return prisma.announcement.findMany({
    where,
    include: {
      department: true,
      createdBy: { select: { name: true } },
    },
    orderBy: { publishedAt: "desc" },
    take: 50,
  });
}

async function assertCanManageAnnouncement(
  actor: AnnouncementActor,
  announcement: { createdById: string; departmentId: string | null }
) {
  if (actor.role === Role.SYSTEM_ADMIN) return;

  if (actor.role !== Role.MANAGER) {
    throw new Error("Only administrators and managers can manage announcements");
  }

  const managerEmp = await prisma.employee.findUnique({
    where: { userId: actor.id },
    select: { departmentId: true },
  });

  if (!managerEmp?.departmentId) {
    throw new Error("Managers without an assigned department cannot manage announcements");
  }

  const isOwn = announcement.createdById === actor.id;
  const isDepartmentScoped =
    announcement.departmentId === managerEmp.departmentId;

  if (!isOwn || !isDepartmentScoped) {
    throw new Error("You do not have permission to manage this announcement");
  }
}

/**
 * Updates an existing announcement. Managers are restricted to their own
 * department-scoped announcements; administrators may target any audience.
 */
export async function updateAnnouncement(
  actor: AnnouncementActor,
  announcementId: string,
  input: UpdateAnnouncementInput
) {
  const existing = await prisma.announcement.findUnique({
    where: { id: announcementId },
  });

  if (!existing) {
    throw new Error("Announcement not found");
  }

  await assertCanManageAnnouncement(actor, existing);

  const title = input.title !== undefined ? input.title.trim() : existing.title;
  const body = input.body !== undefined ? input.body.trim() : existing.body;

  if (!title || !body) {
    throw new Error("Title and body are required for an announcement");
  }

  let audience = input.audience ?? existing.audience;
  let departmentId =
    input.departmentId !== undefined
      ? input.departmentId
      : existing.departmentId;

  if (actor.role !== Role.SYSTEM_ADMIN) {
    const managerEmp = await prisma.employee.findUnique({
      where: { userId: actor.id },
      select: { departmentId: true },
    });
    if (!managerEmp?.departmentId) {
      throw new Error("Managers without an assigned department cannot manage announcements");
    }
    audience = AnnouncementAudience.DEPARTMENT;
    departmentId = managerEmp.departmentId;
  }

  if (audience === AnnouncementAudience.DEPARTMENT && !departmentId) {
    throw new Error("Select a department for department-targeted announcements");
  }
  if (audience === AnnouncementAudience.ALL_EMPLOYEES) {
    departmentId = null;
  }

  const expiresAt =
    input.expiresAt !== undefined
      ? input.expiresAt
        ? new Date(input.expiresAt)
        : null
      : existing.expiresAt;

  const updated = await prisma.announcement.update({
    where: { id: announcementId },
    data: {
      title,
      body,
      audience,
      departmentId,
      expiresAt,
    },
    include: {
      department: true,
      createdBy: { select: { name: true } },
    },
  });

  await recordAudit({
    actorUserId: actor.id,
    action: "announcement.updated",
    resourceType: "Announcement",
    resourceId: updated.id,
    changes: {
      title: existing.title !== title ? { from: existing.title, to: title } : undefined,
      audience:
        existing.audience !== audience
          ? { from: existing.audience, to: audience }
          : undefined,
      departmentId:
        existing.departmentId !== departmentId
          ? { from: existing.departmentId, to: departmentId }
          : undefined,
    },
  });

  return updated;
}

/**
 * Archives or restores an announcement without deleting audit/read history.
 */
export async function setAnnouncementActive(
  actor: AnnouncementActor,
  announcementId: string,
  isActive: boolean
) {
  const existing = await prisma.announcement.findUnique({
    where: { id: announcementId },
  });

  if (!existing) {
    throw new Error("Announcement not found");
  }

  await assertCanManageAnnouncement(actor, existing);

  const updated = await prisma.announcement.update({
    where: { id: announcementId },
    data: { isActive },
  });

  await recordAudit({
    actorUserId: actor.id,
    action: isActive ? "announcement.restored" : "announcement.archived",
    resourceType: "Announcement",
    resourceId: updated.id,
    changes: { isActive: { from: existing.isActive, to: isActive } },
  });

  return updated;
}
