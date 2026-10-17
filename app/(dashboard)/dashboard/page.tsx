import { Role, EmploymentStatus, LeaveRequestStatus } from "@prisma/client";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { listDepartments } from "@/lib/services/department-service";
import { listEmployees } from "@/lib/services/employee-service";
import {
  getLeaveSummary,
  getTeamLeaveCalendar,
  listLeaveRequests,
} from "@/lib/services/leave-service";
import {
  getTodayAttendance,
  getTeamAttendance,
  getOrgDateTime,
} from "@/lib/services/attendance-service";
import { listForUser } from "@/lib/services/announcement-service";
import { listNotifications } from "@/lib/services/notification-service";
import { getAdminAttendanceOverview } from "@/lib/services/dashboard-service";
import { EmployeeDashboard } from "@/components/dashboard/employee-dashboard";
import { ManagerDashboard } from "@/components/dashboard/manager-dashboard";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";

interface DashboardPageProps {
  searchParams: Promise<{
    calMonth?: string;
    calYear?: string;
  }>;
}

export default async function DashboardPage(props: DashboardPageProps) {
  const user = await requireAuth();
  const searchParams = await props.searchParams;

  const now = new Date();
  const parsedMonth = parseInt(searchParams.calMonth || "", 10);
  const parsedYear = parseInt(searchParams.calYear || "", 10);
  const calMonth =
    Number.isFinite(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12
      ? parsedMonth
      : now.getMonth() + 1;
  const calYear =
    Number.isFinite(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100
      ? parsedYear
      : now.getFullYear();

  if (user.role === Role.SYSTEM_ADMIN) {
    const todayOrg = getOrgDateTime();

    const [
      totalEmployees,
      activeEmployees,
      departments,
      totalPendingLeaves,
      todayRecords,
      calEvents,
      attendanceData,
    ] = await Promise.all([
      prisma.employee.count(),
      prisma.employee.count({ where: { status: EmploymentStatus.ACTIVE } }),
      listDepartments(),
      prisma.leaveRequest.count({ where: { status: LeaveRequestStatus.PENDING } }),
      prisma.attendanceRecord.findMany({
        where: { date: todayOrg.dateOnly },
        select: { checkInAt: true, isLate: true },
      }),
      getTeamLeaveCalendar(user, calMonth, calYear),
      getAdminAttendanceOverview(user).catch((err) => {
        console.error("[Dashboard] Admin attendance preload failed:", err);
        return null;
      }),
    ]);

    const present = todayRecords.filter((r) => r.checkInAt !== null).length;
    const late = todayRecords.filter((r) => r.isLate).length;

    return (
      <AdminDashboard
        user={user}
        totalEmployees={totalEmployees}
        activeEmployees={activeEmployees}
        departments={departments as any}
        totalPendingLeaves={totalPendingLeaves}
        todayAttendance={{ present, late }}
        calMonth={calMonth}
        calYear={calYear}
        calEvents={calEvents as any}
        attendanceData={attendanceData}
      />
    );
  }

  if (user.role === Role.MANAGER) {
    const [
      teamData,
      pendingApprovalsData,
      todayTeamAttendance,
      calEvents,
    ] = await Promise.all([
      listEmployees(user, { pageSize: 100 }),
      listLeaveRequests(user, {
        status: LeaveRequestStatus.PENDING,
        pageSize: 10,
      }),
      getTeamAttendance(user),
      getTeamLeaveCalendar(user, calMonth, calYear),
    ]);

    const activeCount = teamData.items.filter(
      (e) => e.status === EmploymentStatus.ACTIVE
    ).length;

    return (
      <ManagerDashboard
        user={user}
        teamHeadcount={teamData.total}
        activeHeadcount={activeCount}
        pendingApprovals={pendingApprovalsData.items as any}
        todayTeamAttendance={todayTeamAttendance as any}
        calMonth={calMonth}
        calYear={calYear}
        calEvents={calEvents as any}
      />
    );
  }

  // Role.EMPLOYEE
  const [
    todayRecord,
    leaveSummary,
    recentLeavesData,
    announcements,
    notifications,
  ] = await Promise.all([
    getTodayAttendance(user),
    getLeaveSummary(user),
    listLeaveRequests(user, { pageSize: 5 }),
    listForUser(user),
    listNotifications(user.id, 5),
  ]);

  return (
    <EmployeeDashboard
      user={user}
      todayRecord={todayRecord as any}
      leaveSummary={leaveSummary}
      recentLeaves={recentLeavesData.items as any}
      announcements={announcements as any}
      recentNotifications={notifications as any}
    />
  );
}
