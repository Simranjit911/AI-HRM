import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { Role, LeaveRequestStatus, AttendanceSource, EmploymentStatus } from "@prisma/client";
import { getLeaveSummary } from "@/lib/services/leave-service";
import { getOrgDateTime, getTodayAttendance } from "@/lib/services/attendance-service";
import { getTeamEmployeeUserIds } from "@/lib/services/employee-service";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const currentYear = new Date().getFullYear();
    const orgTime = getOrgDateTime();

    if (user.role === Role.SYSTEM_ADMIN) {
      const [activeEmployees, departmentsCount, pendingLeaves, totalDocuments] = await Promise.all([
        prisma.employee.count({ where: { status: EmploymentStatus.ACTIVE } }),
        prisma.department.count(),
        prisma.leaveRequest.count({ where: { status: LeaveRequestStatus.PENDING } }),
        prisma.document.count({ where: { isActive: true } }),
      ]);

      const todayAttendanceCount = await prisma.attendanceRecord.count({
        where: {
          date: orgTime.dateOnly,
          source: AttendanceSource.ORIGINAL,
        },
      });

      return NextResponse.json({
        role: user.role,
        activeEmployees,
        departmentsCount,
        pendingLeaves,
        totalDocuments,
        todayAttendanceCount,
      });
    }

    if (user.role === Role.MANAGER) {
      const directReportUserIds = await getTeamEmployeeUserIds(user.id);
      const teamEmployees = await prisma.employee.findMany({
        where: { userId: { in: directReportUserIds } },
        select: { id: true },
      });
      const teamEmployeeIds = teamEmployees.map((e) => e.id);

      const [pendingApprovals, todayTeamRecords] = await Promise.all([
        prisma.leaveRequest.count({
          where: {
            employeeId: { in: teamEmployeeIds },
            status: LeaveRequestStatus.PENDING,
          },
        }),
        prisma.attendanceRecord.findMany({
          where: {
            employeeId: { in: teamEmployeeIds },
            date: orgTime.dateOnly,
            source: AttendanceSource.ORIGINAL,
          },
          select: { checkInAt: true, checkOutAt: true },
        }),
      ]);

      const presentCount = todayTeamRecords.filter((r) => r.checkInAt !== null).length;

      return NextResponse.json({
        role: user.role,
        teamCount: teamEmployeeIds.length,
        pendingApprovals,
        teamPresentToday: presentCount,
      });
    }

    // Role.EMPLOYEE
    let leaveSummary = null;
    try {
      leaveSummary = await getLeaveSummary(user, undefined, currentYear);
    } catch {
      // Lazy balances provision error handling
    }

    const todayRecord = await getTodayAttendance(user);

    return NextResponse.json({
      role: user.role,
      leaveSummary,
      workedMinutesToday: todayRecord?.workedMinutes ?? 0,
      isCheckedIn: Boolean(todayRecord?.checkInAt && !todayRecord?.checkOutAt),
      hasCheckedOut: Boolean(todayRecord?.checkOutAt),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load dashboard stats";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
