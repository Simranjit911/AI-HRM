import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { assertAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { getLeaveSummary, listLeaveRequests } from "@/lib/services/leave-service";
import { LeaveClient } from "./leave-client";

export default async function LeavePage() {
  const actor = await assertAuth();

  const emp = await prisma.employee.findUnique({
    where: { userId: actor.id },
    select: { id: true },
  });

  // If a system administrator has no individual employee profile, direct them to approvals
  if (!emp && actor.role === Role.SYSTEM_ADMIN) {
    redirect("/leaves/approvals");
  }

  const [summary, requestsData, leaveTypes] = await Promise.all([
    getLeaveSummary(actor),
    listLeaveRequests(actor, { pageSize: 50 }),
    prisma.leaveType.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        halfDaySupported: true,
        requiresNote: true,
      },
      orderBy: { name: "asc" },
    }),
  ]);

  // Ensure plain objects across Server-to-Client boundary (converting any Prisma Decimal instances)
  const serializedRequests = requestsData.items.map((item) => ({
    ...item,
    days: Number(item.days),
    leaveType: {
      ...item.leaveType,
      defaultDaysPerYear: Number(item.leaveType.defaultDaysPerYear),
    },
  }));

  return (
    <LeaveClient
      balances={summary.balances}
      requests={serializedRequests as any}
      totalPendingDays={summary.totalPendingDays}
      leaveTypes={leaveTypes}
    />
  );
}
