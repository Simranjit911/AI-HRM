import { Role } from "@prisma/client";
import { assertAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import {
  listForUser,
  listManagedAnnouncements,
} from "@/lib/services/announcement-service";
import { AnnouncementClient } from "./announcement-client";

export default async function AnnouncementPage() {
  const actor = await assertAuth();

  const canManage =
    actor.role === Role.MANAGER || actor.role === Role.SYSTEM_ADMIN;
  const isAdmin = actor.role === Role.SYSTEM_ADMIN;

  const [announcements, managed, departments] = await Promise.all([
    listForUser(actor),
    canManage ? listManagedAnnouncements(actor) : Promise.resolve([]),
    isAdmin
      ? prisma.department.findMany({
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
  ]);

  return (
    <AnnouncementClient
      canManage={canManage}
      isAdmin={isAdmin}
      announcements={announcements.map((announcement) => ({
        id: announcement.id,
        title: announcement.title,
        body: announcement.body,
        audience: announcement.audience,
        departmentName: announcement.department?.name ?? null,
        authorName: announcement.createdBy.name,
        publishedAt: announcement.publishedAt,
        expiresAt: announcement.expiresAt,
        isRead: announcement.reads.length > 0,
      }))}
      managed={managed.map((announcement) => ({
        id: announcement.id,
        title: announcement.title,
        body: announcement.body,
        audience: announcement.audience,
        departmentId: announcement.departmentId,
        departmentName: announcement.department?.name ?? null,
        authorName: announcement.createdBy.name,
        publishedAt: announcement.publishedAt,
        expiresAt: announcement.expiresAt,
        isActive: announcement.isActive,
      }))}
      departments={departments}
    />
  );
}
