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
import { getAdminAttendanceOverview, getAdminHRAnalytics } from "@/lib/services/dashboard-service";
import { EmployeeDashboard } from "@/components/dashboard/employee-dashboard";
import { ManagerDashboard } from "@/components/dashboard/manager-dashboard";
import { AdminHRAnalyticsDashboard } from "@/components/dashboard/admin-hr-analytics-dashboard";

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
    const [analytics, calEvents] = await Promise.all([
      getAdminHRAnalytics(user),
      getTeamLeaveCalendar(user, calMonth, calYear),
    ]);

    return (
      <AdminHRAnalyticsDashboard
        user={user}
        analytics={analytics}
        calMonth={calMonth}
        calYear={calYear}
        calEvents={calEvents as any}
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

    const serializedPending = pendingApprovalsData.items.map((item) => ({
      ...item,
      days: Number(item.days),
      leaveType: {
        ...item.leaveType,
        defaultDaysPerYear: Number(item.leaveType.defaultDaysPerYear),
      },
    }));

    return (
      <ManagerDashboard
        user={user}
        teamHeadcount={teamData.total}
        activeHeadcount={activeCount}
        pendingApprovals={serializedPending as any}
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

  const serializedRecent = recentLeavesData.items.map((item) => ({
    ...item,
    days: Number(item.days),
    leaveType: {
      ...item.leaveType,
      defaultDaysPerYear: Number(item.leaveType.defaultDaysPerYear),
    },
  }));

  return (
    <EmployeeDashboard
      user={user}
      todayRecord={todayRecord as any}
      leaveSummary={leaveSummary}
      recentLeaves={serializedRecent as any}
      announcements={announcements as any}
      recentNotifications={notifications as any}
    />
  );
}
