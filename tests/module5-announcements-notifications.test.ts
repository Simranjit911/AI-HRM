import { describe, it, expect, vi, beforeEach } from "vitest";
import { AnnouncementAudience, NotificationType, Role } from "@prisma/client";
import {
  createAnnouncement,
  listForUser,
  markRead,
} from "@/lib/services/announcement-service";
import {
  notify,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
} from "@/lib/services/notification-service";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/prisma", () => {
  const mockPrisma = {
    announcement: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
    announcementRead: {
      upsert: vi.fn(),
    },
    notification: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      updateMany: vi.fn(),
    },
    employee: {
      findUnique: vi.fn(),
    },
    user: {
      findMany: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    $transaction: vi.fn((callback) => callback(mockPrisma)),
  };
  return { prisma: mockPrisma, default: mockPrisma };
});

describe("Module 5 — Announcements & Notifications", () => {
  const adminActor = { id: "u-admin", role: Role.SYSTEM_ADMIN };
  const managerActor = { id: "u-mgr", role: Role.MANAGER };
  const employeeActor = { id: "u-emp", role: Role.EMPLOYEE };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Announcement Publishing & Audience Rules", () => {
    it("prevents standard employees from publishing announcements", async () => {
      await expect(
        createAnnouncement(employeeActor, {
          title: "Party",
          body: "Office party tonight",
        })
      ).rejects.toThrow("Only administrators and managers can publish announcements");
    });

    it("publishes to all employees and dispatches notifications", async () => {
      vi.mocked(prisma.announcement.create).mockResolvedValueOnce({
        id: "ann-1",
        title: "All Hands",
        body: "All hands meeting at 3pm",
        audience: AnnouncementAudience.ALL_EMPLOYEES,
      } as any);

      vi.mocked(prisma.user.findMany).mockResolvedValueOnce([
        { id: "u-user-1" },
        { id: "u-user-2" },
      ] as any);

      const res = await createAnnouncement(adminActor, {
        title: "All Hands",
        body: "All hands meeting at 3pm",
        audience: AnnouncementAudience.ALL_EMPLOYEES,
      });

      expect(res.id).toBe("ann-1");
      expect(prisma.notification.create).toHaveBeenCalledTimes(2);
    });

    it("filters announcements by user's department or org-wide", async () => {
      vi.mocked(prisma.employee.findUnique).mockResolvedValueOnce({
        departmentId: "dept-engineering",
      } as any);

      vi.mocked(prisma.announcement.findMany).mockResolvedValueOnce([
        { id: "a1", title: "General Announcement" },
        { id: "a2", title: "Engineering Update" },
      ] as any);

      const announcements = await listForUser(employeeActor);
      expect(announcements).toHaveLength(2);
      expect(prisma.announcement.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isActive: true,
          }),
        })
      );
    });

    it("idempotently marks announcement as read", async () => {
      vi.mocked(prisma.announcementRead.upsert).mockResolvedValueOnce({
        id: "read-1",
        announcementId: "ann-1",
        userId: employeeActor.id,
        readAt: new Date(),
      } as any);

      await markRead(employeeActor.id, "ann-1");

      expect(prisma.announcementRead.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            announcementId_userId: {
              announcementId: "ann-1",
              userId: employeeActor.id,
            },
          },
        })
      );
    });
  });

  describe("Notification Deduplication & Read State", () => {
    it("handles Prisma P2002 deduplication gracefully", async () => {
      const p2002Error: any = new Error("Unique constraint failed");
      p2002Error.code = "P2002";

      vi.mocked(prisma.notification.create).mockRejectedValueOnce(p2002Error);
      vi.mocked(prisma.notification.findUnique).mockResolvedValueOnce({
        id: "existing-notif-1",
        dedupeKey: "key-123",
      } as any);

      const result = await notify({
        recipientUserId: "u-1",
        type: NotificationType.LEAVE_APPLIED,
        title: "Leave Applied",
        body: "Details",
        dedupeKey: "key-123",
      });

      expect(result?.id).toBe("existing-notif-1");
    });

    it("computes unread notification count accurately", async () => {
      vi.mocked(prisma.notification.count).mockResolvedValueOnce(4);

      const count = await getUnreadCount("u-1");
      expect(count).toBe(4);
      expect(prisma.notification.count).toHaveBeenCalledWith({
        where: {
          recipientUserId: "u-1",
          isRead: false,
        },
      });
    });

    it("marks a single notification as read", async () => {
      vi.mocked(prisma.notification.updateMany).mockResolvedValueOnce({ count: 1 });

      await markAsRead("u-1", "notif-1");

      expect(prisma.notification.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "notif-1", recipientUserId: "u-1" },
          data: expect.objectContaining({ isRead: true }),
        })
      );
    });

    it("marks all notifications as read for a user", async () => {
      vi.mocked(prisma.notification.updateMany).mockResolvedValueOnce({ count: 5 });

      await markAllAsRead("u-1");

      expect(prisma.notification.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { recipientUserId: "u-1", isRead: false },
          data: expect.objectContaining({ isRead: true }),
        })
      );
    });
  });
});
