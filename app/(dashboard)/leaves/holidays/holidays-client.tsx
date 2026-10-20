"use client"

import { useState } from "react"
import { toast } from "sonner"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { DatePicker } from "@/components/ui/date-picker"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Calendar, Plus, Trash2, Repeat } from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { createHolidayAction, deleteHolidayAction } from "./actions"

interface HolidayItem {
  id: string
  name: string
  date: Date
  isRecurringYearly: boolean
}

function toDateString(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function HolidaysClient({ holidays }: { holidays: HolidayItem[] }) {
  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState("")
  const [date, setDate] = useState<Date | undefined>(undefined)
  const [isRecurring, setIsRecurring] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<HolidayItem | null>(null)

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!date) {
      toast.error("Select a holiday date.")
      return
    }
    setIsSubmitting(true)
    const formData = new FormData()
    formData.set("name", name)
    formData.set("date", toDateString(date))
    formData.set("isRecurringYearly", String(isRecurring))

    const res = await createHolidayAction(undefined, formData)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message)
      setCreateOpen(false)
      setName("")
      setDate(undefined)
      setIsRecurring(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setIsSubmitting(true)
    const formData = new FormData()
    formData.set("id", deleteTarget.id)
    const res = await deleteHolidayAction(formData)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message)
      setDeleteTarget(null)
    }
  }

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <PageHeader
        title="Holidays"
        description="Manage public holidays and non-working days for the organization."
        pageKey="holidays"
      >
        <Button size="lg" onClick={() => setCreateOpen(true)}>
          <Plus data-icon="inline-start" />
          Add holiday
        </Button>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Calendar className="size-4 text-primary" />
            Holidays ({holidays.length})
          </CardTitle>
          <CardDescription>
            Holiday dates are excluded from attendance and leave calculations.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {holidays.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Calendar />
                </EmptyMedia>
                <EmptyTitle>No holidays added</EmptyTitle>
                <EmptyDescription>
                  Add public holidays so they are excluded from leave
                  calculations.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus data-icon="inline-start" />
                  Add holiday
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Holiday</TableHead>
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
                      <TableCell>
                        {new Date(h.date).toLocaleDateString([], {
                          month: "long",
                          day: "numeric",
                          year: h.isRecurringYearly ? undefined : "numeric",
                        })}
                      </TableCell>
                      <TableCell>
                        {h.isRecurringYearly ? (
                          <Badge variant="info" className="gap-1">
                            <Repeat className="size-3" />
                            Annual recurring
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">
                            One-time
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget(h)}
                          disabled={isSubmitting}
                          aria-label="Delete holiday"
                        >
                          <Trash2 />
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
              <DialogTitle>Add holiday</DialogTitle>
              <DialogDescription>
                Add a public holiday to the organization calendar.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4 py-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="h-name">Holiday name</Label>
                <Input
                  id="h-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Independence Day, Thanksgiving"
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="h-date">Holiday date</Label>
                <DatePicker
                  id="h-date"
                  value={date ?? null}
                  onChange={setDate}
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <Checkbox
                  id="h-recurring"
                  checked={isRecurring}
                  onCheckedChange={(checked) =>
                    setIsRecurring(checked === true)
                  }
                />
                <Label htmlFor="h-recurring" className="cursor-pointer text-xs">
                  Repeats every year on this date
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
                {isSubmitting ? "Adding..." : "Add holiday"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          {deleteTarget && (
            <>
              <DialogHeader>
                <DialogTitle>Delete holiday</DialogTitle>
                <DialogDescription>
                  Are you sure you want to delete{" "}
                  <strong>{deleteTarget.name}</strong>? Leave requests that
                  previously excluded this date are not affected.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setDeleteTarget(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Deleting..." : "Delete holiday"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
