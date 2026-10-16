import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getTodayAttendance } from "@/lib/services/attendance-service";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const record = await getTodayAttendance(user);

    return NextResponse.json({
      record,
      isCheckedIn: Boolean(record?.checkInAt && !record?.checkOutAt),
      hasCheckedOut: Boolean(record?.checkOutAt),
      checkInAt: record?.checkInAt ?? null,
      checkOutAt: record?.checkOutAt ?? null,
      workedMinutes: record?.workedMinutes ?? 0,
      events: record?.events ?? [],
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load attendance";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
