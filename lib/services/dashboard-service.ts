import "server-only";
import {
  Role,
  EmploymentStatus,
  LeaveRequestStatus,
  AttendanceSource,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getOrgDateTime } from "@/lib/services/attendance-service";

export type AdminAttendanceStatus =
  | "PRESENT"
  | "LATE"
  | "CHECKED_OUT"
  | "MISSING_CHECKOUT"
  | "ON_LEAVE"
  | "NOT_CHECKED_IN";

export interface AdminAttendanceRecord {
  id: string;
  employeeId: string;
  userId: string;
  name: string;
  email: string;
  employeeCode: string;
  department: string;
  designation: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  workedMinutes: number;
  workedHours: string;
  isLate: boolean;
  isEarlyDeparture: boolean;
  missingCheckout: boolean;
  leaveType: string | null;
  status: AdminAttendanceStatus;
}

export interface AdminAttendanceStats {
  totalEmployees: number;
  presentTotal: number;
  onTimeCount: number;
  lateCount: number;
  checkedOutCount: number;
  onLeaveCount: number;
  notCheckedInCount: number;
  attendanceRate: number;
  onTimeRate: number;
}

export interface AdminAttendanceChartItem {
  name: string;
  count: number;
  percentage: number;
  color: string;
}

export interface AdminAttendanceData {
  date: string;
  records: AdminAttendanceRecord[];
  stats: AdminAttendanceStats;
  chartData: AdminAttendanceChartItem[];
}

/**
 * Builds the organization-wide attendance overview for the current day.
 * Restricted to SYSTEM_ADMIN actors; orchestrates the three parallel reads
 * (active employees, today's attendance records, approved leaves) and derives
 * status counts plus chart series for the dashboard.
 */
export async function getAdminAttendanceOverview(actor: {
  id: string;
  role: Role;
}): Promise<AdminAttendanceData> {
  if (actor.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Forbidden: Super Administrator access required");
  }

  const orgTime = getOrgDateTime();

  const [activeEmployees, todayRecords, todayLeaves] = await Promise.all([
    prisma.employee.findMany({
      where: { status: EmploymentStatus.ACTIVE },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
        department: {
          select: { id: true, name: true },
        },
      },
      orderBy: {
        user: { name: "asc" },
      },
    }),
    prisma.attendanceRecord.findMany({
      where: {
        date: orgTime.dateOnly,
        source: AttendanceSource.ORIGINAL,
      },
      include: {
        events: {
          orderBy: { occurredAt: "asc" },
        },
      },
    }),
    prisma.leaveRequest.findMany({
      where: {
        status: LeaveRequestStatus.APPROVED,
        startDate: { lte: orgTime.dateOnly },
        endDate: { gte: orgTime.dateOnly },
      },
      select: {
        employeeId: true,
        leaveType: { select: { name: true } },
      },
    }),
  ]);

  const recordsByEmpId = new Map(todayRecords.map((r) => [r.employeeId, r]));
  const leavesByEmpId = new Map(todayLeaves.map((l) => [l.employeeId, l.leaveType.name]));

  let onTimeCount = 0;
  let lateCount = 0;
  let onLeaveCount = 0;
  let notCheckedInCount = 0;
  let checkedOutCount = 0;

  const formattedRecords: AdminAttendanceRecord[] = activeEmployees.map((emp) => {
    const record = recordsByEmpId.get(emp.id);
    const leaveTypeName = leavesByEmpId.get(emp.id);

    let status: AdminAttendanceStatus = "NOT_CHECKED_IN";

    if (record && record.checkInAt) {
      if (record.checkOutAt) {
        status = "CHECKED_OUT";
        checkedOutCount++;
      } else if (record.missingCheckout) {
        status = "MISSING_CHECKOUT";
      } else if (record.isLate) {
        status = "LATE";
        lateCount++;
      } else {
        status = "PRESENT";
        onTimeCount++;
      }
    } else if (leaveTypeName) {
      status = "ON_LEAVE";
      onLeaveCount++;
    } else {
      status = "NOT_CHECKED_IN";
      notCheckedInCount++;
    }

    return {
      id: record?.id ?? `missing-${emp.id}`,
      employeeId: emp.id,
      userId: emp.userId,
      name: emp.user.name,
      email: emp.user.email,
      employeeCode: emp.employeeCode,
      department: emp.department?.name ?? "General",
      designation: emp.designation ?? "Employee",
      checkInAt: record?.checkInAt ? record.checkInAt.toISOString() : null,
      checkOutAt: record?.checkOutAt ? record.checkOutAt.toISOString() : null,
      workedMinutes: record?.workedMinutes ?? 0,
      workedHours: ((record?.workedMinutes ?? 0) / 60).toFixed(1),
      isLate: record?.isLate ?? false,
      isEarlyDeparture: record?.isEarlyDeparture ?? false,
      missingCheckout: record?.missingCheckout ?? false,
      leaveType: leaveTypeName ?? null,
      status,
    };
  });

  const totalActive = activeEmployees.length;
  const presentTotal = onTimeCount + lateCount + checkedOutCount;
  const attendanceRate = totalActive > 0 ? Math.round((presentTotal / totalActive) * 100) : 0;
  const onTimeRate = presentTotal > 0 ? Math.round((onTimeCount / presentTotal) * 100) : 0;

  const stats: AdminAttendanceStats = {
    totalEmployees: totalActive,
    presentTotal,
    onTimeCount,
    lateCount,
    checkedOutCount,
    onLeaveCount,
    notCheckedInCount,
    attendanceRate,
    onTimeRate,
  };

  const chartData: AdminAttendanceChartItem[] = [
    {
      name: "On Time",
      count: onTimeCount,
      percentage: totalActive > 0 ? Math.round((onTimeCount / totalActive) * 100) : 0,
      color: "chart-2",
    },
    {
      name: "Late Arrival",
      count: lateCount,
      percentage: totalActive > 0 ? Math.round((lateCount / totalActive) * 100) : 0,
      color: "chart-4",
    },
    {
      name: "Checked Out",
      count: checkedOutCount,
      percentage: totalActive > 0 ? Math.round((checkedOutCount / totalActive) * 100) : 0,
      color: "chart-3",
    },
    {
      name: "On Approved Leave",
      count: onLeaveCount,
      percentage: totalActive > 0 ? Math.round((onLeaveCount / totalActive) * 100) : 0,
      color: "chart-1",
    },
    {
      name: "Not Checked In",
      count: notCheckedInCount,
      percentage: totalActive > 0 ? Math.round((notCheckedInCount / totalActive) * 100) : 0,
      color: "muted",
    },
  ];

  return {
    date: orgTime.dateOnly.toISOString(),
    records: formattedRecords,
    stats,
    chartData,
  };
}
