"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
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
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Building2,
  CircleAlert,
  Plus,
  Pencil,
  Trash2,
  Users,
} from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import {
  createDepartmentAction,
  updateDepartmentAction,
  deleteDepartmentAction,
} from "./actions"

interface DepartmentItem {
  id: string
  name: string
  description: string | null
  createdAt: Date
  _count: {
    employees: number
  }
}

export function DepartmentClient({
  departments,
}: {
  departments: DepartmentItem[]
}) {
  const [createOpen, setCreateOpen] = useState(false)
  const [editDept, setEditDept] = useState<DepartmentItem | null>(null)
  const [deleteDept, setDeleteDept] = useState<DepartmentItem | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsSubmitting(true)
    const formData = new FormData(e.currentTarget)
    const res = await createDepartmentAction(undefined, formData)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Department created")
      setCreateOpen(false)
    }
  }

  const handleUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!editDept) return
    setIsSubmitting(true)
    const formData = new FormData(e.currentTarget)
    formData.set("id", editDept.id)
    const res = await updateDepartmentAction(undefined, formData)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Department updated")
      setEditDept(null)
    }
  }

  const handleDelete = async () => {
    if (!deleteDept) return
    setIsSubmitting(true)
    const formData = new FormData()
    formData.set("id", deleteDept.id)
    const res = await deleteDepartmentAction(formData)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Department deleted")
      setDeleteDept(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Departments"
        description="Manage departments and the employees assigned to them."
        pageKey="departments"
      >
        <Button size="lg" onClick={() => setCreateOpen(true)}>
          <Plus data-icon="inline-start" />
          Add department
        </Button>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Building2 className="size-4 text-primary" />
            All departments ({departments.length})
          </CardTitle>
          <CardDescription>
            Departments group employees for reporting and announcements.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {departments.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Building2 />
                </EmptyMedia>
                <EmptyTitle>No departments yet</EmptyTitle>
                <EmptyDescription>
                  Create a department to group employees by function or team.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus data-icon="inline-start" />
                  Create department
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Department</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Employees</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {departments.map((dept) => (
                    <TableRow key={dept.id}>
                      <TableCell className="font-medium text-foreground">
                        {dept.name}
                      </TableCell>
                      <TableCell className="max-w-md truncate text-muted-foreground">
                        {dept.description || "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="gap-1 font-normal">
                          <Users className="size-3 text-muted-foreground" />
                          {dept._count.employees}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => setEditDept(dept)}
                                aria-label="Edit department"
                              >
                                <Pencil />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Edit department</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => setDeleteDept(dept)}
                                aria-label="Delete department"
                              >
                                <Trash2 />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Delete department</TooltipContent>
                          </Tooltip>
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

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <form onSubmit={handleCreate}>
            <DialogHeader>
              <DialogTitle>Create department</DialogTitle>
              <DialogDescription>
                Create a department to organize employees by function or team.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="create-name">Department name</Label>
                <Input
                  id="create-name"
                  name="name"
                  placeholder="e.g. Engineering, Human Resources, Design"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="create-desc">Description (optional)</Label>
                <Textarea
                  id="create-desc"
                  name="description"
                  placeholder="Purpose, responsibilities, or domain description..."
                  rows={3}
                />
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
                {isSubmitting ? "Creating..." : "Create department"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog
        open={!!editDept}
        onOpenChange={(open) => !open && setEditDept(null)}
      >
        <DialogContent>
          {editDept && (
            <form onSubmit={handleUpdate}>
              <DialogHeader>
                <DialogTitle>Edit department</DialogTitle>
                <DialogDescription>
                  Update department details for {editDept.name}.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-name">Department name</Label>
                  <Input
                    id="edit-name"
                    name="name"
                    defaultValue={editDept.name}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-desc">Description (optional)</Label>
                  <Textarea
                    id="edit-desc"
                    name="description"
                    defaultValue={editDept.description || ""}
                    rows={3}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditDept(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Saving..." : "Save changes"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!deleteDept}
        onOpenChange={(open) => !open && setDeleteDept(null)}
      >
        <DialogContent>
          {deleteDept && (
            <div>
              <DialogHeader>
                <DialogTitle>Delete department</DialogTitle>
                <DialogDescription>
                  Are you sure you want to delete{" "}
                  <strong>{deleteDept.name}</strong>?
                </DialogDescription>
              </DialogHeader>

              {deleteDept._count.employees > 0 ? (
                <Alert variant="destructive" className="my-4">
                  <CircleAlert />
                  <AlertDescription>
                    This department has{" "}
                    <strong>{deleteDept._count.employees}</strong>{" "}
                    {deleteDept._count.employees === 1
                      ? "employee"
                      : "employees"}{" "}
                    assigned. Reassign them before deleting the department.
                  </AlertDescription>
                </Alert>
              ) : (
                <p className="my-4 text-sm text-muted-foreground">
                  This action cannot be undone.
                </p>
              )}

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setDeleteDept(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={isSubmitting || deleteDept._count.employees > 0}
                >
                  {isSubmitting ? "Deleting..." : "Delete department"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
