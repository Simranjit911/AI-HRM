import { Role } from "@prisma/client";
import { assertRole } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { HolidaysClient } from "./holidays-client";

export default async function HolidaysPage() {
  await assertRole(Role.SYSTEM_ADMIN);

  const holidays = await prisma.holiday.findMany({
    orderBy: { date: "asc" },
  });

  return <HolidaysClient holidays={holidays as any} />;
}
