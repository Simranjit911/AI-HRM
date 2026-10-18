"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { StatusBadge } from "@/components/ui/status-badge";
import { Clock, LogIn, LogOut, CheckCircle2, AlertTriangle } from "lucide-react";
import { checkInAction, checkOutAction } from "@/app/(dashboard)/attendance/actions";

interface AttendanceRecordProp {
  id: string;
  checkInAt: Date | string | null;
  checkOutAt: Date | string | null;
  workedMinutes: number;
  isLate: boolean;
  isEarlyDeparture: boolean;
}

export function AttendanceWidget({
  todayRecord,
}: {
  todayRecord: AttendanceRecordProp | null;
}) {
  const [loading, setLoading] = useState(false);

  const isCheckedIn = !!(todayRecord?.checkInAt && !todayRecord?.checkOutAt);
  const isCompleted = !!(todayRecord?.checkInAt && todayRecord?.checkOutAt);

  const handleCheckIn = async () => {
    setLoading(true);
    const res = await checkInAction();
    setLoading(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message ?? "Checked in successfully!");
    }
  };

  const handleCheckOut = async () => {
    setLoading(true);
    const res = await checkOutAction();
    setLoading(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message ?? "Checked out successfully!");
    }
  };

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-start justify-between pb-2">
        <div>
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Clock className="size-4 text-primary" />
            Today&apos;s Attendance
          </CardTitle>
          <CardDescription className="text-xs">
            Server-verified clock in &amp; clock out
          </CardDescription>
        </div>
        {isCompleted ? (
          <StatusBadge tone="success">Completed</StatusBadge>
        ) : isCheckedIn ? (
          <StatusBadge tone="success" className="gap-1.5">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
            Active Shift
          </StatusBadge>
        ) : (
          <StatusBadge tone="neutral">Not Checked In</StatusBadge>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-4 pt-2">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-border/60 bg-muted/20 p-2.5">
            <span className="block text-xs text-muted-foreground">Check-in</span>
            <span className="text-sm font-semibold tabular-nums text-foreground">
              {todayRecord?.checkInAt
                ? new Date(todayRecord.checkInAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "—"}
            </span>
            {todayRecord?.isLate ? (
              <span className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                <AlertTriangle className="size-3" /> Late Arrival
              </span>
            ) : null}
          </div>

          <div className="rounded-lg border border-border/60 bg-muted/20 p-2.5">
            <span className="block text-xs text-muted-foreground">Check-out</span>
            <span className="text-sm font-semibold tabular-nums text-foreground">
              {todayRecord?.checkOutAt
                ? new Date(todayRecord.checkOutAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "—"}
            </span>
            {todayRecord?.isEarlyDeparture ? (
              <span className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                <AlertTriangle className="size-3" /> Early Departure
              </span>
            ) : null}
          </div>
        </div>

        {!isCheckedIn && !isCompleted ? (
          <Button
            onClick={handleCheckIn}
            disabled={loading}
            variant="success"
            className="w-full"
          >
            {loading ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <LogIn data-icon="inline-start" />
            )}
            {loading ? "Recording..." : "Check In Now"}
          </Button>
        ) : null}

        {isCheckedIn ? (
          <Button
            onClick={handleCheckOut}
            disabled={loading}
            variant="destructive"
            className="w-full"
          >
            {loading ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <LogOut data-icon="inline-start" />
            )}
            {loading ? "Recording..." : "Check Out"}
          </Button>
        ) : null}

        {isCompleted ? (
          <Alert variant="success">
            <CheckCircle2 />
            <AlertDescription className="font-medium">
              Day completed • {(todayRecord.workedMinutes / 60).toFixed(1)} hrs worked
            </AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}
