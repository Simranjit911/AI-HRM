"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Building2, Plus, Pencil, Trash2, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import {
  createDepartmentAction,
  updateDepartmentAction,
  deleteDepartmentAction,
} from "./actions";

interface DepartmentItem {
  id: string;
  name: string;
  description: string | null;
  createdAt: Date;
  _count: {
    employees: number;
  };
}

export function DepartmentClient({
  departments,
}: {
  departments: DepartmentItem[];
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [editDept, setEditDept] = useState<DepartmentItem | null>(null);
  const [deleteDept, setDeleteDept] = useState<DepartmentItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    const res = await createDepartmentAction(undefined, formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Department created");
      setCreateOpen(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editDept) return;
    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    formData.set("id", editDept.id);
    const res = await updateDepartmentAction(undefined, formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Department updated");
      setEditDept(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteDept) return;
    setIsSubmitting(true);
    const formData = new FormData();
    formData.set("id", deleteDept.id);
    const res = await deleteDepartmentAction(formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Department deleted");
      setDeleteDept(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Department Management"
        description="Configure organization units, functional teams, and organizational divisions."
        pageKey="departments"
      >
        <Button onClick={() => setCreateOpen(true)} className="gap-2 h-8 text-xs">
          <Plus className="h-4 w-4" />
          Add Department
        </Button>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" />
            Departments ({departments.length})
          </CardTitle>
          <CardDescription>
            All active organizational departments and their assigned headcount.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {departments.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center border rounded-lg border-dashed">
              <Building2 className="h-10 w-10 text-muted-foreground/40 mb-3" />
              <h3 className="text-sm font-semibold text-foreground">No departments yet</h3>
              <p className="text-xs text-muted-foreground max-w-sm mt-1 mb-4">
                Create your first department to begin grouping employees into functional teams.
              </p>
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Create Department
              </Button>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Department Name</TableHead>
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
                      <TableCell className="text-muted-foreground max-w-md truncate">
                        {dept.description || "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="gap-1 font-normal">
                          <Users className="h-3 w-3 text-muted-foreground" />
                          {dept._count.employees}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditDept(dept)}
                            title="Edit department"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => setDeleteDept(dept)}
                            title="Delete department"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <form onSubmit={handleCreate}>
            <DialogHeader>
              <DialogTitle>Create Department</DialogTitle>
              <DialogDescription>
                Add a new department to group organizational roles and permissions.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="create-name">Department Name</Label>
                <Input
                  id="create-name"
                  name="name"
                  placeholder="e.g. Engineering, Human Resources, Design"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="create-desc">Description (Optional)</Label>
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
                {isSubmitting ? "Creating..." : "Create Department"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editDept} onOpenChange={(open) => !open && setEditDept(null)}>
        <DialogContent>
          {editDept && (
            <form onSubmit={handleUpdate}>
              <DialogHeader>
                <DialogTitle>Edit Department</DialogTitle>
                <DialogDescription>
                  Update department details for {editDept.name}.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-name">Department Name</Label>
                  <Input
                    id="edit-name"
                    name="name"
                    defaultValue={editDept.name}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-desc">Description (Optional)</Label>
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
                  {isSubmitting ? "Saving..." : "Save Changes"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteDept} onOpenChange={(open) => !open && setDeleteDept(null)}>
        <DialogContent>
          {deleteDept && (
            <div>
              <DialogHeader>
                <DialogTitle>Delete Department</DialogTitle>
                <DialogDescription>
                  Are you sure you want to delete <strong>{deleteDept.name}</strong>?
                </DialogDescription>
              </DialogHeader>

              {deleteDept._count.employees > 0 ? (
                <div className="my-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                  ⚠️ This department has <strong>{deleteDept._count.employees}</strong> employee(s) assigned.
                  You must reassign or remove employees before this department can be deleted.
                </div>
              ) : (
                <p className="my-4 text-sm text-muted-foreground">
                  This action cannot be undone. Any references will be cleared.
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
                  {isSubmitting ? "Deleting..." : "Delete Department"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
