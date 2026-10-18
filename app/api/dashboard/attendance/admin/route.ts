import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getAdminAttendanceOverview } from "@/lib/services/dashboard-service";
import { parseOrgDateOnly } from "@/lib/services/attendance-service";

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseDateParam(value: string | null): Date | undefined {
  if (!value || !DATE_ONLY_PATTERN.test(value)) return undefined;
  const date = parseOrgDateOnly(value);
  return date.toISOString().slice(0, 10) === value ? date : undefined;
}

export async function GET(request: NextRequest) {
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

    const dateOnly = parseDateParam(request.nextUrl.searchParams.get("date"));

    const data = await getAdminAttendanceOverview(
      { id: user.id, role: user.role },
      dateOnly
    );
    return NextResponse.json(data);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load admin attendance data";
    const isForbidden = message.toLowerCase().includes("forbidden");
    return NextResponse.json({ error: message }, { status: isForbidden ? 403 : 500 });
  }
}
