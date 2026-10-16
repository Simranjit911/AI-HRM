"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Calendar, Plus, Trash2, Repeat, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { createHolidayAction, deleteHolidayAction } from "./actions";

interface HolidayItem {
  id: string;
  name: string;
  date: Date;
  isRecurringYearly: boolean;
}

export function HolidaysClient({ holidays }: { holidays: HolidayItem[] }) {
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData();
    formData.set("name", name);
    formData.set("date", date);
    formData.set("isRecurringYearly", String(isRecurring));

    const res = await createHolidayAction(undefined, formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message);
      setCreateOpen(false);
      setName("");
      setDate("");
      setIsRecurring(false);
    }
  };

  const handleDelete = async (id: string) => {
    setIsSubmitting(true);
    const formData = new FormData();
    formData.set("id", id);
    const res = await deleteHolidayAction(formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message);
      setDeleteId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Organization Holidays"
        description="Configure statutory holidays, public closures, and annual non-working dates."
        pageKey="holidays"
      >
        <Button onClick={() => setCreateOpen(true)} className="gap-2 h-8 text-xs">
          <Plus className="h-4 w-4" />
          Add Holiday
        </Button>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            Configured Holidays ({holidays.length})
          </CardTitle>
          <CardDescription>
            Dates excluded from leave balance day deductions and attendance schedules.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {holidays.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center border rounded-lg border-dashed">
              <Calendar className="h-10 w-10 text-muted-foreground/40 mb-3" />
              <h3 className="text-sm font-semibold text-foreground">No holidays defined</h3>
              <p className="text-xs text-muted-foreground max-w-sm mt-1 mb-4">
                Add organization public holidays to automatically exclude them from PTO deductions.
              </p>
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Add Holiday
              </Button>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Holiday Name</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Frequency</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {holidays.map((h) => (
                    <TableRow key={h.id}>
                      <TableCell className="font-medium text-foreground">
                        {h.name}
                      </TableCell>
                      <TableCell className="text-xs">
                        {new Date(h.date).toLocaleDateString([], {
                          month: "long",
                          day: "numeric",
                          year: h.isRecurringYearly ? undefined : "numeric",
                        })}
                      </TableCell>
                      <TableCell>
                        {h.isRecurringYearly ? (
                          <Badge variant="secondary" className="gap-1 text-[11px]">
                            <Repeat className="h-3 w-3" />
                            Annual Recurring
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">One-time</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:bg-destructive/10 h-7"
                          onClick={() => handleDelete(h.id)}
                          disabled={isSubmitting}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Holiday Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <form onSubmit={handleCreate}>
            <DialogHeader>
              <DialogTitle>Add Holiday</DialogTitle>
              <DialogDescription>
                Add a new public or organization-wide holiday date.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="h-name">Holiday Name</Label>
                <Input
                  id="h-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Independence Day, Thanksgiving"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="h-date">Holiday Date</Label>
                <Input
                  id="h-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="h-recurring"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="rounded border-input text-primary"
                />
                <Label htmlFor="h-recurring" className="text-xs cursor-pointer">
                  Recurring Yearly (Repeats automatically each year on this month/day)
                </Label>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Adding..." : "Add Holiday"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
