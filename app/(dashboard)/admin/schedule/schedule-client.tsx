"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Clock, Save } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { updateScheduleAction } from "./actions";

interface ScheduleItem {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  breakMinutes: number;
  workingDays: number[];
  isActive: boolean;
}

export function ScheduleClient({ schedule }: { schedule: ScheduleItem | null }) {
  const [name, setName] = useState(schedule?.name || "Standard Work Hours");
  const [startTime, setStartTime] = useState(schedule?.startTime || "09:00");
  const [endTime, setEndTime] = useState(schedule?.endTime || "17:00");
  const [graceMinutes, setGraceMinutes] = useState(schedule?.graceMinutes ?? 10);
  const [breakMinutes, setBreakMinutes] = useState(schedule?.breakMinutes ?? 0);
  const [workingDays, setWorkingDays] = useState<number[]>(
    schedule?.workingDays || [1, 2, 3, 4, 5]
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const dayOptions = [
    { label: "Mon", value: 1 },
    { label: "Tue", value: 2 },
    { label: "Wed", value: 3 },
    { label: "Thu", value: 4 },
    { label: "Fri", value: 5 },
    { label: "Sat", value: 6 },
    { label: "Sun", value: 7 },
  ];

  const toggleDay = (day: number) => {
    setWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData();
    if (schedule?.id) formData.set("id", schedule.id);
    formData.set("name", name);
    formData.set("startTime", startTime);
    formData.set("endTime", endTime);
    formData.set("graceMinutes", String(graceMinutes));
    formData.set("breakMinutes", String(breakMinutes));
    workingDays.forEach((d) => formData.append("workingDays", String(d)));

    const res = await updateScheduleAction(undefined, formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message);
    }
  };

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader
        title="Active Work Schedule"
        description="Define standard organization working hours, grace periods, and weekly operating days."
        pageKey="schedule"
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Clock className="size-4 text-primary" />
            Working Hours & Lateness Grace
          </CardTitle>
          <CardDescription>
            Used for automatic lateness detection, working day calculations, and early departure checks.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="schedule-name">Schedule Title</Label>
              <Input
                id="schedule-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="startTime">Shift Start Time</Label>
                <Input
                  id="startTime"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="endTime">Shift End Time</Label>
                <Input
                  id="endTime"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="graceMinutes">Lateness Grace Period (Minutes)</Label>
                <Input
                  id="graceMinutes"
                  type="number"
                  min="0"
                  max="120"
                  value={graceMinutes}
                  onChange={(e) => setGraceMinutes(parseInt(e.target.value || "0", 10))}
                  required
                />
                <span className="block text-xs text-muted-foreground">
                  Arrivals after start + grace will be tagged as Late.
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="breakMinutes">Default Break (Minutes)</Label>
                <Input
                  id="breakMinutes"
                  type="number"
                  min="0"
                  max="120"
                  value={breakMinutes}
                  onChange={(e) => setBreakMinutes(parseInt(e.target.value || "0", 10))}
                  required
                />
                <span className="block text-xs text-muted-foreground">
                  Deducted from elapsed check-in to check-out duration.
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label>Working Operating Days</Label>
              <div className="flex gap-2">
                {dayOptions.map((opt) => {
                  const isSelected = workingDays.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleDay(opt.value)}
                      aria-pressed={isSelected}
                      className={`h-8 w-11 rounded-md border text-xs font-semibold transition-colors ${
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <Button type="submit" disabled={isSubmitting} className="w-fit">
              <Save data-icon="inline-start" />
              {isSubmitting ? "Saving..." : "Save Schedule Settings"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
