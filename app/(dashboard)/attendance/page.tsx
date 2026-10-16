import { assertAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import {
  getTodayAttendance,
  getMyAttendance,
  getMonthlySummary,
} from "@/lib/services/attendance-service";
import { AttendanceClient } from "./attendance-client";

export default async function AttendancePage() {
  const actor = await assertAuth();

  const employee = await prisma.employee.findUnique({
    where: { userId: actor.id },
  });

  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const [todayRecord, myAttendanceData, summary] = await Promise.all([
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
  ]);

  return (
    <AttendanceClient
      role={actor.role}
      todayRecord={todayRecord as any}
      records={myAttendanceData.items as any}
      summary={summary}
    />
  );
}
