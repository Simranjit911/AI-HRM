"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";

interface CalendarEvent {
  id: string;
  startDate: Date;
  endDate: Date;
  days: any;
  employee: {
    user: {
      name: string;
      email: string;
    };
    department: {
      name: string;
    } | null;
  };
  leaveType: {
    name: string;
  };
}

export function LeaveCalendarClient({
  events,
  initialMonth,
  initialYear,
}: {
  events: CalendarEvent[];
  initialMonth: number;
  initialYear: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [month, setMonth] = useState(initialMonth);
  const [year, setYear] = useState(initialYear);

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  const navigateMonth = (delta: number) => {
    let nextMonth = month + delta;
    let nextYear = year;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    setMonth(nextMonth);
    setYear(nextYear);

    startTransition(() => {
      router.push(`/leave/calendar?month=${nextMonth}&year=${nextYear}`);
    });
  };

  const daysInMonth = new Date(year, month, 0).getDate();
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay(); // 0 is Sun

  const calendarDays = [];
  // Empty padding cells
  for (let i = 0; i < firstDayOfWeek; i++) {
    calendarDays.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarDays.push(d);
  }

  const getEventsForDay = (day: number) => {
    const targetDate = new Date(year, month - 1, day);
    targetDate.setHours(0, 0, 0, 0);

    return events.filter((e) => {
      const start = new Date(e.startDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(e.endDate);
      end.setHours(0, 0, 0, 0);
      return targetDate >= start && targetDate <= end;
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Leave Calendar"
        description="Monthly visibility into planned and approved time-off schedules."
        badge="Calendar View"
        pageKey="leave-calendar"
      >
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigateMonth(-1)}
            disabled={isPending}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-36 text-center text-sm font-semibold">
            {monthNames[month - 1]} {year}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigateMonth(1)}
            disabled={isPending}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </PageHeader>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-primary" />
              {monthNames[month - 1]} Schedule
            </CardTitle>
            <Badge variant="outline" className="gap-1 font-normal text-xs">
              <Users className="h-3 w-3" />
              {events.length} Approved Requests
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {/* Day of Week Headers */}
          <div className="grid grid-cols-7 gap-px border-b pb-2 text-center text-xs font-semibold text-muted-foreground">
            <div>Sun</div>
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div>Sat</div>
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 pt-2">
            {calendarDays.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} className="min-h-24 rounded-md bg-muted/20" />;
              }

              const dayEvents = getEventsForDay(day);
              const isToday =
                new Date().getDate() === day &&
                new Date().getMonth() === month - 1 &&
                new Date().getFullYear() === year;

              return (
                <div
                  key={`day-${day}`}
                  className={`min-h-24 rounded-md border p-1.5 flex flex-col transition-colors ${
                    isToday ? "border-primary/60 bg-primary/5" : "bg-card"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-xs font-semibold ${
                        isToday
                          ? "flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground text-[11px]"
                          : "text-foreground"
                      }`}
                    >
                      {day}
                    </span>
                  </div>

                  <div className="space-y-1 overflow-y-auto max-h-20">
                    {dayEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded px-1.5 py-0.5 text-[10px] bg-primary/10 text-primary border border-primary/20 truncate"
                        title={`${ev.employee.user.name} - ${ev.leaveType.name}`}
                      >
                        <span className="font-semibold">{ev.employee.user.name}</span>
                        <span className="text-muted-foreground block truncate">
                          {ev.leaveType.name}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
