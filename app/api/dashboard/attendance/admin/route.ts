import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import {
  Role,
  EmploymentStatus,
  LeaveRequestStatus,
  AttendanceSource,
} from "@prisma/client";
import { getOrgDateTime } from "@/lib/services/attendance-service";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user || user.role !== Role.SYSTEM_ADMIN) {
      return NextResponse.json(
        { error: "Forbidden: Super Administrator access required" },
        { status: 403 }
      );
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

    const recordsByEmpId = new Map(
      todayRecords.map((r) => [r.employeeId, r])
    );
    const leavesByEmpId = new Map(
      todayLeaves.map((l) => [l.employeeId, l.leaveType.name])
    );

    let onTimeCount = 0;
    let lateCount = 0;
    let onLeaveCount = 0;
    let notCheckedInCount = 0;
    let checkedOutCount = 0;

    const formattedRecords = activeEmployees.map((emp) => {
      const record = recordsByEmpId.get(emp.id);
      const leaveTypeName = leavesByEmpId.get(emp.id);

      let status: "PRESENT" | "LATE" | "CHECKED_OUT" | "MISSING_CHECKOUT" | "ON_LEAVE" | "NOT_CHECKED_IN" = "NOT_CHECKED_IN";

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

    const stats = {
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

    const chartData = [
      {
        name: "On Time",
        count: onTimeCount,
        percentage: totalActive > 0 ? Math.round((onTimeCount / totalActive) * 100) : 0,
        color: "emerald",
      },
      {
        name: "Late Arrival",
        count: lateCount,
        percentage: totalActive > 0 ? Math.round((lateCount / totalActive) * 100) : 0,
        color: "amber",
      },
      {
        name: "Checked Out",
        count: checkedOutCount,
        percentage: totalActive > 0 ? Math.round((checkedOutCount / totalActive) * 100) : 0,
        color: "teal",
      },
      {
        name: "On Approved Leave",
        count: onLeaveCount,
        percentage: totalActive > 0 ? Math.round((onLeaveCount / totalActive) * 100) : 0,
        color: "blue",
      },
      {
        name: "Not Checked In",
        count: notCheckedInCount,
        percentage: totalActive > 0 ? Math.round((notCheckedInCount / totalActive) * 100) : 0,
        color: "muted",
      },
    ];

    return NextResponse.json({
      date: orgTime.dateOnly.toISOString(),
      records: formattedRecords,
      stats,
      chartData,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load admin attendance data";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
