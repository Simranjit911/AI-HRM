import { LeaveRequestStatus } from "@prisma/client";
import { assertAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { getLeaveSummary, listLeaveRequests } from "@/lib/services/leave-service";
import { LeaveClient } from "./leave-client";

const LEAVE_STATUSES = new Set<string>(Object.values(LeaveRequestStatus));

interface LeavePageProps {
  searchParams: Promise<{
    status?: string;
    page?: string;
    q?: string;
  }>;
}

export default async function LeavePage({ searchParams }: LeavePageProps) {
  const actor = await assertAuth();
  const params = await searchParams;

  const emp = await prisma.employee.findUnique({
    where: { userId: actor.id },
    select: { id: true },
  });

  const statusFilter =
    params.status && LEAVE_STATUSES.has(params.status)
      ? (params.status as LeaveRequestStatus)
      : undefined;
  const parsedPage = Math.max(1, parseInt(params.page ?? "1", 10) || 1);
  const search = (params.q ?? "").trim();

  const [summary, requestsData, leaveTypes] = await Promise.all([
    getLeaveSummary(actor),
    listLeaveRequests(actor, {
      page: parsedPage,
      pageSize: 10,
      status: statusFilter,
      search: search || undefined,
    }),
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

  // Ensure plain objects across the Server-to-Client boundary (converting Prisma Decimal instances)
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
      role={actor.role}
      hasEmployeeProfile={Boolean(emp)}
      balances={summary.balances}
      requests={serializedRequests as any}
      totalPendingDays={summary.totalPendingDays}
      leaveTypes={leaveTypes}
      filters={{ status: statusFilter ?? "", q: search }}
      pagination={{
        page: requestsData.page,
        pageSize: requestsData.pageSize,
        total: requestsData.total,
        totalPages: requestsData.totalPages,
      }}
    />
  );
}
