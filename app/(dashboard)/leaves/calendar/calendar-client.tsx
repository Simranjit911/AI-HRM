"use client";

import { PageHeader } from "@/components/layout/page-header";
import {
  TeamCalendarCard,
  type TeamLeaveEvent,
} from "@/components/dashboard/team-leave-calendar";

export function LeaveCalendarClient({
  events,
  initialMonth,
  initialYear,
}: {
  events: TeamLeaveEvent[];
  initialMonth: number;
  initialYear: number;
}) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Team Leave Calendar"
        description="View approved and pending leave for your organization."
        pageKey="leave-calendar"
      />
      <TeamCalendarCard
        events={events}
        month={initialMonth}
        year={initialYear}
        heading="Monthly schedule"
        description="Approved and pending leave for the selected month."
      />
    </div>
  );
}
