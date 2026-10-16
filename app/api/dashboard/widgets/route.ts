import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { listForUser } from "@/lib/services/announcement-service";
import { getOrgDateTime } from "@/lib/services/attendance-service";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const orgTime = getOrgDateTime();

    const [schedule, nextHoliday, announcements] = await Promise.all([
      prisma.workSchedule.findFirst({
        where: { isActive: true },
        select: {
          name: true,
          startTime: true,
          endTime: true,
          workingDays: true,
          graceMinutes: true,
        },
      }),
      prisma.holiday.findFirst({
        where: { date: { gte: orgTime.dateOnly } },
        orderBy: { date: "asc" },
        select: { name: true, date: true },
      }),
      listForUser(user),
    ]);

    return NextResponse.json({
      schedule,
      nextHoliday,
      latestAnnouncement: announcements[0] ?? null,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load dashboard widgets";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
