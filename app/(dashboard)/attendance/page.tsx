import { assertAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import {
  getTodayAttendance,
  getMyAttendance,
  getMonthlySummary,
  getOrgDateTime,
  parseOrgDateOnly,
} from "@/lib/services/attendance-service";
import {
  getAdminAttendanceOverview,
  getManagerAttendanceOverview,
} from "@/lib/services/dashboard-service";
import { AttendanceClient } from "./attendance-client";

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateOnly(value: string): boolean {
  if (!DATE_ONLY_PATTERN.test(value)) return false;
  const date = parseOrgDateOnly(value);
  return date.toISOString().slice(0, 10) === value;
}

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const actor = await assertAuth();
  const params = await searchParams;

  const employee = await prisma.employee.findUnique({
    where: { userId: actor.id },
  });

  const orgNow = getOrgDateTime();
  const month = orgNow.month;
  const year = orgNow.year;
  const orgDate = orgNow.dateOnly.toISOString().slice(0, 10);

  const selectedDate =
    params.date && isValidDateOnly(params.date) ? params.date : orgDate;

  const isSuperAdmin = actor.role === Role.SYSTEM_ADMIN;
  const isManager = actor.role === Role.MANAGER;

  const [todayRecord, myAttendanceData, summary, attendanceOverview] = await Promise.all([
    getTodayAttendance(actor),
    getMyAttendance(actor, { pageSize: 50 }),
    employee
      ? getMonthlySummary(employee.id, month, year)
      : {
          month,
          year,
          totalDays: 0,
          lateCount: 0,
          earlyDepartureCount: 0,
          missingCheckoutCount: 0,
          totalWorkedMinutes: 0,
          totalWorkedHours: "0.0",
        },
    isSuperAdmin
      ? getAdminAttendanceOverview(actor, parseOrgDateOnly(selectedDate)).catch((err) => {
          console.error("[Attendance Page] Admin attendance preload failed:", err);
          return null;
        })
      : isManager
        ? getManagerAttendanceOverview(actor, parseOrgDateOnly(selectedDate)).catch((err) => {
            console.error("[Attendance Page] Manager attendance preload failed:", err);
            return null;
          })
        : Promise.resolve(null),
  ]);

  return (
    <AttendanceClient
      role={actor.role}
      todayRecord={todayRecord as any}
      records={myAttendanceData.items as any}
      summary={summary}
      attendanceOverview={attendanceOverview}
      overviewScope={isSuperAdmin ? "organization" : isManager ? "team" : undefined}
      selectedDate={selectedDate}
    />
  );
}
