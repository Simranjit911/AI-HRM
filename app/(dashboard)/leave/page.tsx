import { assertAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { getLeaveSummary, listLeaveRequests } from "@/lib/services/leave-service";
import { LeaveClient } from "./leave-client";

export default async function LeavePage() {
  const actor = await assertAuth();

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

  return (
    <LeaveClient
      balances={summary.balances}
      requests={requestsData.items as any}
      totalPendingDays={summary.totalPendingDays}
      leaveTypes={leaveTypes}
    />
  );
}
