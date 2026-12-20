import { Role, LeaveRequestStatus } from "@prisma/client"
import { requireAuth } from "@/lib/auth/session"
import {
  getLeaveSummary,
  getTeamLeaveCalendar,
  listLeaveRequests,
} from "@/lib/services/leave-service"
import {
  getTodayAttendance,
  getMyAttendance,
  getOrgDateTime,
} from "@/lib/services/attendance-service"
import { listForUser } from "@/lib/services/announcement-service"
import {
  getUnreadCount,
  listNotifications,
} from "@/lib/services/notification-service"
import {
  getAdminAttendanceOverview,
  getAdminHRAnalytics,
  getManagerAttendanceOverview,
  getRecentAuditActivity,
} from "@/lib/services/dashboard-service"
import { EmployeeDashboard } from "@/components/dashboard/employee-dashboard"
import { ManagerDashboard } from "@/components/dashboard/manager-dashboard"
import { AdminHRAnalyticsDashboard } from "@/components/dashboard/admin-hr-analytics-dashboard"
import { withReadRetry } from "@/lib/db/read-retry"

interface DashboardPageProps {
  searchParams: Promise<{
    calMonth?: string
    calYear?: string
  }>
}

export default async function DashboardPage(props: DashboardPageProps) {
  const user = await requireAuth()
  const searchParams = await props.searchParams

  const orgTime = getOrgDateTime()
  const parsedMonth = parseInt(searchParams.calMonth || "", 10)
  const parsedYear = parseInt(searchParams.calYear || "", 10)
  const calMonth =
    Number.isFinite(parsedMonth) && parsedMonth >= 1 && parsedMonth <= 12
      ? parsedMonth
      : orgTime.month
  const calYear =
    Number.isFinite(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100
      ? parsedYear
      : orgTime.year
  const todayIso = orgTime.dateOnly.toISOString().slice(0, 10)

  if (user.role === Role.SYSTEM_ADMIN) {
    const [
      analytics,
      attendanceOverview,
      calEvents,
      announcements,
      auditActivity,
    ] = await withReadRetry("dashboard:system-admin", () =>
      Promise.all([
        getAdminHRAnalytics(user),
        getAdminAttendanceOverview(user),
        getTeamLeaveCalendar(user, calMonth, calYear),
        listForUser(user),
        getRecentAuditActivity(user),
      ])
    )

    return (
      <AdminHRAnalyticsDashboard
        analytics={analytics}
        attendanceOverview={attendanceOverview}
        announcements={announcements}
        auditActivity={auditActivity}
        calMonth={calMonth}
        calYear={calYear}
        calEvents={calEvents}
        todayIso={todayIso}
      />
    )
  }

  if (user.role === Role.MANAGER) {
    const [attendanceOverview, pendingApprovalsData, calEvents, announcements] =
      await withReadRetry("dashboard:manager", () =>
        Promise.all([
          getManagerAttendanceOverview(user),
          listLeaveRequests(user, {
            status: LeaveRequestStatus.PENDING,
            pageSize: 10,
          }),
          getTeamLeaveCalendar(user, calMonth, calYear),
          listForUser(user),
        ])
      )

    const pendingApprovals = pendingApprovalsData.items.map((item) => ({
      id: item.id,
      startDate: item.startDate,
      endDate: item.endDate,
      days: Number(item.days),
      employee: {
        user: {
          name: item.employee.user.name,
          email: item.employee.user.email,
        },
      },
      leaveType: { name: item.leaveType.name },
    }))

    return (
      <ManagerDashboard
        user={user}
        attendanceOverview={attendanceOverview}
        pendingApprovals={pendingApprovals}
        pendingApprovalsTotal={pendingApprovalsData.total}
        announcements={announcements}
        calMonth={calMonth}
        calYear={calYear}
        calEvents={calEvents}
        todayIso={todayIso}
      />
    )
  }

  const [
    todayRecord,
    leaveSummary,
    recentLeavesData,
    attendanceHistoryData,
    announcements,
    notifications,
    unreadCount,
  ] = await withReadRetry("dashboard:employee", () =>
    Promise.all([
      getTodayAttendance(user),
      getLeaveSummary(user),
      listLeaveRequests(user, { pageSize: 5 }),
      getMyAttendance(user, { pageSize: 5 }),
      listForUser(user),
      listNotifications(user.id, 5),
      getUnreadCount(user.id),
    ])
  )

  const recentLeaves = recentLeavesData.items.map((item) => ({
    id: item.id,
    startDate: item.startDate,
    endDate: item.endDate,
    days: Number(item.days),
    status: item.status,
    leaveType: { name: item.leaveType.name },
  }))

  return (
    <EmployeeDashboard
      user={user}
      todayRecord={todayRecord}
      leaveSummary={leaveSummary}
      recentLeaves={recentLeaves}
      attendanceHistory={attendanceHistoryData.items}
      announcements={announcements}
      recentNotifications={notifications}
      unreadCount={unreadCount}
    />
  )
}
