"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Clock, LogIn, LogOut, CheckCircle2, AlertTriangle } from "lucide-react";
import { checkInAction, checkOutAction } from "@/app/(dashboard)/attendance/actions";
import { useApp } from "@/context/app-context";

interface AttendanceRecordProp {
  id: string;
  checkInAt: Date | null;
  checkOutAt: Date | null;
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
  const { refreshDashboard } = useApp();

  const isCheckedIn = !!(todayRecord?.checkInAt && !todayRecord?.checkOutAt);
  const isCompleted = !!(todayRecord?.checkInAt && todayRecord?.checkOutAt);

  const handleCheckIn = async () => {
    setLoading(true);
    const res = await checkInAction();
    setLoading(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message);
      refreshDashboard();
    }
  };

  const handleCheckOut = async () => {
    setLoading(true);
    const res = await checkOutAction();
    setLoading(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message);
      refreshDashboard();
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div className="space-y-1">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            Today&apos;s Attendance
          </CardTitle>
          <CardDescription className="text-xs">
            Server-verified clock in & clock out
          </CardDescription>
        </div>
        {isCompleted ? (
          <Badge variant="outline" className="border-emerald-500/30 text-emerald-600 bg-emerald-500/10 text-xs">
            Completed
          </Badge>
        ) : isCheckedIn ? (
          <Badge variant="secondary" className="gap-1 text-xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Active Shift
          </Badge>
        ) : (
          <Badge variant="outline" className="text-xs text-muted-foreground">
            Not Checked In
          </Badge>
        )}
      </CardHeader>
      <CardContent className="space-y-4 pt-2">
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-lg bg-muted/40 p-2.5 border">
            <span className="text-muted-foreground block text-[11px]">Check-in Time</span>
            <span className="font-semibold text-sm text-foreground">
              {todayRecord?.checkInAt
                ? new Date(todayRecord.checkInAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "—"}
            </span>
            {todayRecord?.isLate && (
              <span className="text-[10px] text-amber-500 flex items-center gap-0.5 mt-0.5">
                <AlertTriangle className="h-2.5 w-2.5" /> Late Arrival
              </span>
            )}
          </div>

          <div className="rounded-lg bg-muted/40 p-2.5 border">
            <span className="text-muted-foreground block text-[11px]">Check-out Time</span>
            <span className="font-semibold text-sm text-foreground">
              {todayRecord?.checkOutAt
                ? new Date(todayRecord.checkOutAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "—"}
            </span>
            {todayRecord?.isEarlyDeparture && (
              <span className="text-[10px] text-amber-500 flex items-center gap-0.5 mt-0.5">
                <AlertTriangle className="h-2.5 w-2.5" /> Early Departure
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div>
          {!isCheckedIn && !isCompleted && (
            <Button
              onClick={handleCheckIn}
              disabled={loading}
              className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <LogIn className="h-4 w-4" />
              {loading ? "Recording..." : "Check In Now"}
            </Button>
          )}

          {isCheckedIn && (
            <Button
              onClick={handleCheckOut}
              disabled={loading}
              variant="destructive"
              className="w-full gap-2"
            >
              <LogOut className="h-4 w-4" />
              {loading ? "Recording..." : "Check Out"}
            </Button>
          )}

          {isCompleted && (
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-2.5 text-center text-xs text-emerald-600 font-medium flex items-center justify-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" />
              Day completed • {(todayRecord.workedMinutes / 60).toFixed(1)} hrs worked
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
