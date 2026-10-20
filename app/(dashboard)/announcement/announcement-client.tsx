"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { AnnouncementAudience } from "@prisma/client"
import { toast } from "sonner"
import { PageHeader } from "@/components/layout/page-header"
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
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Archive,
  ArchiveRestore,
  Building2,
  CalendarDays,
  Megaphone,
  Pencil,
  Plus,
} from "lucide-react"
import { markAnnouncementReadAction } from "@/app/(dashboard)/notifications/actions"
import {
  createAnnouncementAction,
  updateAnnouncementAction,
  setAnnouncementActiveAction,
} from "./actions"

interface AnnouncementFeedItem {
  id: string
  title: string
  body: string
  audience: AnnouncementAudience
  departmentName: string | null
  authorName: string
  publishedAt: Date
  expiresAt: Date | null
  isRead: boolean
}

interface ManagedAnnouncementItem {
  id: string
  title: string
  body: string
  audience: AnnouncementAudience
  departmentId: string | null
  departmentName: string | null
  authorName: string
  publishedAt: Date
  expiresAt: Date | null
  isActive: boolean
}

interface DepartmentOption {
  id: string
  name: string
}

function formatDate(value: Date | string): string {
  return new Date(value).toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

function toDateInputValue(value: Date | string | null): string {
  if (!value) return ""
  const date = new Date(value)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function AnnouncementClient({
  canManage,
  isAdmin,
  announcements,
  managed,
  departments,
}: {
  canManage: boolean
  isAdmin: boolean
  announcements: AnnouncementFeedItem[]
  managed: ManagedAnnouncementItem[]
  departments: DepartmentOption[]
}) {
  const router = useRouter()

  const [readIds, setReadIds] = useState<string[]>(
    announcements.filter((item) => item.isRead).map((item) => item.id)
  )
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<ManagedAnnouncementItem | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [audience, setAudience] = useState<AnnouncementAudience>(
    AnnouncementAudience.ALL_EMPLOYEES
  )
  const [departmentId, setDepartmentId] = useState("")
  const [expiresAt, setExpiresAt] = useState("")

  const openCreateDialog = () => {
    setEditing(null)
    setTitle("")
    setBody("")
    setAudience(
      isAdmin
        ? AnnouncementAudience.ALL_EMPLOYEES
        : AnnouncementAudience.DEPARTMENT
    )
    setDepartmentId("")
    setExpiresAt("")
    setDialogOpen(true)
  }

  const openEditDialog = (announcement: ManagedAnnouncementItem) => {
    setEditing(announcement)
    setTitle(announcement.title)
    setBody(announcement.body)
    setAudience(announcement.audience)
    setDepartmentId(announcement.departmentId ?? "")
    setExpiresAt(toDateInputValue(announcement.expiresAt))
    setDialogOpen(true)
  }

  const handleMarkRead = async (id: string) => {
    setReadIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
    const res = await markAnnouncementReadAction(id)
    if (!res.success) {
      setReadIds((prev) => prev.filter((readId) => readId !== id))
      toast.error(res.error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    const formData = new FormData()
    formData.set("title", title)
    formData.set("body", body)
    formData.set("audience", audience)
    formData.set("departmentId", departmentId)
    formData.set("expiresAt", expiresAt)

    let res
    if (editing) {
      formData.set("id", editing.id)
      res = await updateAnnouncementAction(formData)
    } else {
      res = await createAnnouncementAction(undefined, formData)
    }

    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
      return
    }

    toast.success(res.message)
    setDialogOpen(false)
    router.refresh()
  }

  const handleSetActive = async (
    announcement: ManagedAnnouncementItem,
    isActive: boolean
  ) => {
    const formData = new FormData()
    formData.set("id", announcement.id)
    formData.set("isActive", String(isActive))

    const res = await setAnnouncementActiveAction(formData)
    if (!res.success) {
      toast.error(res.error)
      return
    }

    toast.success(res.message)
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Announcements"
        description="Organization updates and department notices."
        pageKey="announcement"
      >
        {canManage && (
          <Button onClick={openCreateDialog}>
            <Plus data-icon="inline-start" />
            Publish announcement
          </Button>
        )}
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Megaphone className="size-4 text-primary" />
            Recent announcements
          </CardTitle>
          <CardDescription>
            {isAdmin
              ? "Organization and department announcements."
              : "Announcements for you and your department."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {announcements.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Megaphone />
                </EmptyMedia>
                <EmptyTitle>No announcements yet</EmptyTitle>
                <EmptyDescription>
                  {canManage
                    ? "Publish an announcement to share updates with the team."
                    : "Organization and department announcements will appear here."}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="flex flex-col gap-3">
              {announcements.map((announcement) => {
                const isRead = readIds.includes(announcement.id)
                return (
                  <div
                    key={announcement.id}
                    className={`rounded-lg border p-4 transition-colors ${
                      isRead ? "bg-card" : "border-primary/20 bg-primary/5"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">
                            {announcement.title}
                          </span>
                          {!isRead && (
                            <span className="size-1.5 rounded-full bg-primary" />
                          )}
                          <Badge variant="outline" className="font-normal">
                            {announcement.audience ===
                            AnnouncementAudience.DEPARTMENT
                              ? (announcement.departmentName ?? "Department")
                              : "Organization"}
                          </Badge>
                        </div>
                        <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                          {announcement.body}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground/80">
                          <span>{announcement.authorName}</span>
                          <span className="flex items-center gap-1">
                            <CalendarDays className="size-3" />
                            {formatDate(announcement.publishedAt)}
                          </span>
                          {announcement.expiresAt && (
                            <span>
                              Expires {formatDate(announcement.expiresAt)}
                            </span>
                          )}
                        </div>
                      </div>
                      {!isRead && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleMarkRead(announcement.id)}
                        >
                          Mark read
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Building2 className="size-4 text-primary" />
              {isAdmin ? "Manage announcements" : "Your announcements"}
            </CardTitle>
            <CardDescription>
              Create, edit, archive, or restore announcements.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {managed.length === 0 ? (
              <Empty className="border border-dashed">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Megaphone />
                  </EmptyMedia>
                  <EmptyTitle>No announcements to manage</EmptyTitle>
                  <EmptyDescription>
                    Announcements you publish will appear here.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="overflow-hidden rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Audience</TableHead>
                      <TableHead>Published</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {managed.map((announcement) => (
                      <TableRow key={announcement.id}>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-xs font-semibold text-foreground">
                              {announcement.title}
                            </span>
                            <span className="max-w-md truncate text-[11px] text-muted-foreground">
                              {announcement.body}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="font-normal">
                            {announcement.audience ===
                            AnnouncementAudience.DEPARTMENT
                              ? (announcement.departmentName ?? "Department")
                              : "Organization"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatDate(announcement.publishedAt)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              announcement.isActive ? "success" : "secondary"
                            }
                          >
                            {announcement.isActive ? "Active" : "Archived"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditDialog(announcement)}
                            >
                              <Pencil data-icon="inline-start" />
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                handleSetActive(
                                  announcement,
                                  !announcement.isActive
                                )
                              }
                            >
                              {announcement.isActive ? (
                                <>
                                  <Archive data-icon="inline-start" />
                                  Archive
                                </>
                              ) : (
                                <>
                                  <ArchiveRestore data-icon="inline-start" />
                                  Restore
                                </>
                              )}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>
                {editing ? "Edit announcement" : "Publish announcement"}
              </DialogTitle>
              <DialogDescription>
                {editing
                  ? "Update the announcement content and audience."
                  : "Share an update with the selected audience."}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4 py-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="announcement-title">Title</Label>
                <Input
                  id="announcement-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Holiday schedule update"
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="announcement-body">Message</Label>
                <Textarea
                  id="announcement-body"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write the announcement details..."
                  rows={5}
                  required
                />
              </div>

              {isAdmin && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="announcement-audience">Audience</Label>
                    <Select
                      value={audience}
                      onValueChange={(value) =>
                        setAudience(value as AnnouncementAudience)
                      }
                    >
                      <SelectTrigger
                        id="announcement-audience"
                        className="w-full"
                      >
                        <SelectValue placeholder="Select audience" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={AnnouncementAudience.ALL_EMPLOYEES}>
                          All Employees
                        </SelectItem>
                        <SelectItem value={AnnouncementAudience.DEPARTMENT}>
                          Specific Department
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {audience === AnnouncementAudience.DEPARTMENT && (
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="announcement-department">
                        Department
                      </Label>
                      <Select
                        value={departmentId}
                        onValueChange={setDepartmentId}
                      >
                        <SelectTrigger
                          id="announcement-department"
                          className="w-full"
                        >
                          <SelectValue placeholder="Select department" />
                        </SelectTrigger>
                        <SelectContent>
                          {departments.map((department) => (
                            <SelectItem
                              key={department.id}
                              value={department.id}
                            >
                              {department.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-2">
                <Label htmlFor="announcement-expires">
                  Expires on (optional)
                </Label>
                <Input
                  id="announcement-expires"
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting
                  ? "Saving..."
                  : editing
                    ? "Save changes"
                    : "Publish announcement"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
