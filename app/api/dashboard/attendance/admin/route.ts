import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getAdminAttendanceOverview } from "@/lib/services/dashboard-service";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "SYSTEM_ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Super Administrator access required" },
        { status: 403 }
      );
    }

    const data = await getAdminAttendanceOverview({ id: user.id, role: user.role });
    return NextResponse.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load admin attendance data";
    const isForbidden = message.toLowerCase().includes("forbidden");
    return NextResponse.json({ error: message }, { status: isForbidden ? 403 : 500 });
  }
}
