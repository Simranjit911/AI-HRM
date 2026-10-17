import { Role } from "@prisma/client";
import { assertRole } from "@/lib/auth/session";
import { getTeamLeaveCalendar } from "@/lib/services/leave-service";
import { LeaveCalendarClient } from "./calendar-client";

interface CalendarPageProps {
  searchParams: Promise<{
    month?: string;
    year?: string;
  }>;
}

export default async function LeaveCalendarPage(props: CalendarPageProps) {
  const actor = await assertRole(Role.MANAGER, Role.SYSTEM_ADMIN);
  const searchParams = await props.searchParams;

  const now = new Date();
  const month = parseInt(searchParams.month || String(now.getMonth() + 1), 10);
  const year = parseInt(searchParams.year || String(now.getFullYear()), 10);

  const events = await getTeamLeaveCalendar(actor, month, year);

  return (
    <LeaveCalendarClient
      events={events as any}
      initialMonth={month}
      initialYear={year}
    />
  );
}
