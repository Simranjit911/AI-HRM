import { LeaveRequestStatus, Role } from "@prisma/client";
import { assertRole } from "@/lib/auth/session";
import { listLeaveRequests } from "@/lib/services/leave-service";
import { ApprovalsClient } from "./approvals-client";

export default async function ApprovalsPage() {
  const actor = await assertRole(Role.MANAGER, Role.SYSTEM_ADMIN);

  const pendingData = await listLeaveRequests(actor, {
    status: LeaveRequestStatus.PENDING,
    pageSize: 100,
  });

  return <ApprovalsClient requests={pendingData.items as any} />;
}
