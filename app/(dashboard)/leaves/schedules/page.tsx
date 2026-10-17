import { Role } from "@prisma/client";
import { assertRole } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { ScheduleClient } from "./schedule-client";

export default async function SchedulePage() {
  await assertRole(Role.SYSTEM_ADMIN);

  const schedule = await prisma.workSchedule.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });

  return <ScheduleClient schedule={schedule as any} />;
}
