"use client";

import { useState } from "react";
import Link from "next/link";
import { Role, EmploymentStatus } from "@prisma/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  Building2,
  Calendar,
  Mail,
  Phone,
  Shield,
  User,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import {
  updateEmployeeAdminAction,
  setManagerAction,
  assignRoleAction,
  deactivateEmployeeAction,
  activateEmployeeAction,
} from "../actions";

interface EmployeeDetails {
  id: string;
  userId: string;
  employeeCode: string;
  designation: string | null;
  phone: string | null;
  dateOfBirth: Date | null;
  joinedAt: Date | null;
  status: EmploymentStatus;
  createdAt: Date;
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
    isActive: boolean;
    createdAt: Date;
  };
  department: {
    id: string;
    name: string;
  } | null;
  manager: {
    id: string;
    user: {
      id: string;
      name: string;
      email: string;
      role: Role;
    };
  } | null;
  directReports: Array<{
    id: string;
    employeeCode: string;
    designation: string | null;
    user: {
      id: string;
      name: string;
      email: string;
      role: Role;
      isActive: boolean;
    };
    department: {
      name: string;
    } | null;
  }>;
}

interface OptionItem {
  id: string;
  name: string;
}

interface ManagerOption {
  id: string;
  name: string;
  role: Role;
}

export function EmployeeDetailsClient({
  employee,
  departments,
  potentialManagers,
  currentUserId,
}: {
  employee: EmployeeDetails;
  departments: OptionItem[];
  potentialManagers: ManagerOption[];
  currentUserId: string;
}) {
  const isSelf = employee.userId === currentUserId;
  const isAdmin = employee.user.role === Role.SYSTEM_ADMIN;

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role>(
    employee.user.role === Role.MANAGER ? Role.EMPLOYEE : Role.MANAGER
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleUpdateProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    formData.set("employeeId", employee.id);

    const res = await updateEmployeeAdminAction(undefined, formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Profile updated");
      setEditProfileOpen(false);
    }
  };

  const handleUpdateManager = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    formData.set("employeeId", employee.id);

    const res = await setManagerAction(undefined, formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Manager updated");
      setManagerOpen(false);
    }
  };

  const handleRoleChange = async () => {
    setIsSubmitting(true);
    const formData = new FormData();
    formData.set("targetUserId", employee.userId);
    formData.set("employeeId", employee.id);
    formData.set("role", selectedRole);

    const res = await assignRoleAction(undefined, formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Role updated");
      setRoleOpen(false);
    }
  };

  const handleToggleStatus = async () => {
    setIsSubmitting(true);
    const formData = new FormData();
    formData.set("employeeId", employee.id);

    const res =
      employee.status === EmploymentStatus.ACTIVE
        ? await deactivateEmployeeAction(formData)
        : await activateEmployeeAction(formData);

    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Status updated");
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/employees">
              <ArrowLeft className="h-4 w-4 mr-1.5" />
              Employees
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{employee.user.name}</h1>
            <p className="text-xs text-muted-foreground">
              Code: <span className="font-mono">{employee.employeeCode}</span> • Joined:{" "}
              {employee.joinedAt ? new Date(employee.joinedAt).toLocaleDateString() : "—"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditProfileOpen(true)}>
            Edit Profile
          </Button>
          <Button variant="outline" size="sm" onClick={() => setManagerOpen(true)}>
            Assign Manager
          </Button>
          {!isAdmin && !isSelf && (
            <Button variant="outline" size="sm" onClick={() => setRoleOpen(true)}>
              Change Role
            </Button>
          )}
          {!isSelf && (
            <Button
              variant={employee.status === EmploymentStatus.ACTIVE ? "destructive" : "secondary"}
              size="sm"
              disabled={isSubmitting}
              onClick={handleToggleStatus}
            >
              {employee.status === EmploymentStatus.ACTIVE ? (
                <>
                  <UserX className="h-3.5 w-3.5 mr-1.5" />
                  Deactivate
                </>
              ) : (
                <>
                  <UserCheck className="h-3.5 w-3.5 mr-1.5" />
                  Activate
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Profile Card */}
        <Card className="md:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <User className="h-4 w-4 text-primary" />
                Employee Profile Details
              </CardTitle>
              <Badge
                variant={employee.status === EmploymentStatus.ACTIVE ? "outline" : "destructive"}
                className={
                  employee.status === EmploymentStatus.ACTIVE
                    ? "border-emerald-500/30 text-emerald-600 bg-emerald-500/10"
                    : ""
                }
              >
                {employee.status}
              </Badge>
            </div>
            <CardDescription>Official employment information and credentials</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" /> Work Email
                </span>
                <p className="font-medium text-foreground">{employee.user.email}</p>
              </div>

              <div className="space-y-1">
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" /> Contact Phone
                </span>
                <p className="font-medium text-foreground">{employee.phone || "—"}</p>
              </div>

              <div className="space-y-1">
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5" /> Department
                </span>
                <p className="font-medium text-foreground">
                  {employee.department ? employee.department.name : "Unassigned"}
                </p>
              </div>

              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">Designation</span>
                <p className="font-medium text-foreground">{employee.designation || "—"}</p>
              </div>

              <div className="space-y-1">
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Shield className="h-3.5 w-3.5" /> System Role
                </span>
                <Badge variant="outline" className="font-medium">
                  {employee.user.role}
                </Badge>
              </div>

              <div className="space-y-1">
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> Date of Birth
                </span>
                <p className="font-medium text-foreground">
                  {employee.dateOfBirth
                    ? new Date(employee.dateOfBirth).toLocaleDateString()
                    : "—"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Manager & Organization Column */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                Reporting Line
              </CardTitle>
            </CardHeader>
            <CardContent>
              {employee.manager ? (
                <div className="rounded-lg border p-3 space-y-1">
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Reports To
                  </div>
                  <div className="font-medium text-sm text-foreground">
                    {employee.manager.user.name}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {employee.manager.user.email}
                  </div>
                  <Badge variant="secondary" className="text-[10px] mt-1">
                    {employee.manager.user.role}
                  </Badge>
                </div>
              ) : (
                <div className="text-xs text-muted-foreground p-3 border border-dashed rounded-lg text-center">
                  No reporting manager assigned.
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                Direct Reports ({employee.directReports.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {employee.directReports.length === 0 ? (
                <div className="text-xs text-muted-foreground p-3 border border-dashed rounded-lg text-center">
                  No direct reports.
                </div>
              ) : (
                <div className="space-y-2">
                  {employee.directReports.map((report) => (
                    <div
                      key={report.id}
                      className="flex items-center justify-between p-2 rounded-md border text-xs"
                    >
                      <div>
                        <div className="font-medium text-foreground">{report.user.name}</div>
                        <div className="text-muted-foreground">{report.designation || report.employeeCode}</div>
                      </div>
                      <Badge variant="outline" className="text-[10px]">
                        {report.user.role}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Edit Profile Dialog */}
      <Dialog open={editProfileOpen} onOpenChange={setEditProfileOpen}>
        <DialogContent>
          <form onSubmit={handleUpdateProfile}>
            <DialogHeader>
              <DialogTitle>Edit Profile Information</DialogTitle>
              <DialogDescription>
                Update organizational profile data for {employee.user.name}.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="designation">Designation / Title</Label>
                <Input
                  id="designation"
                  name="designation"
                  defaultValue={employee.designation || ""}
                  placeholder="e.g. Senior Software Engineer"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="departmentId">Department</Label>
                <select
                  id="departmentId"
                  name="departmentId"
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                  defaultValue={employee.department?.id || ""}
                >
                  <option value="">No Department Assigned</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Contact Phone</Label>
                <Input
                  id="phone"
                  name="phone"
                  defaultValue={employee.phone || ""}
                  placeholder="+1 (555) 000-0000"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="dateOfBirth">Date of Birth</Label>
                <Input
                  id="dateOfBirth"
                  name="dateOfBirth"
                  type="date"
                  defaultValue={
                    employee.dateOfBirth
                      ? new Date(employee.dateOfBirth).toISOString().split("T")[0]
                      : ""
                  }
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditProfileOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Assign Manager Dialog */}
      <Dialog open={managerOpen} onOpenChange={setManagerOpen}>
        <DialogContent>
          <form onSubmit={handleUpdateManager}>
            <DialogHeader>
              <DialogTitle>Assign Reporting Manager</DialogTitle>
              <DialogDescription>
                Assign or change reporting line for {employee.user.name}. Cycles and self-management are strictly guarded.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="managerEmployeeId">Manager</Label>
                <select
                  id="managerEmployeeId"
                  name="managerEmployeeId"
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                  defaultValue={employee.manager?.id || ""}
                >
                  <option value="">No Manager (Unassigned)</option>
                  {potentialManagers
                    .filter((m) => m.id !== employee.id)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.role})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setManagerOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saving..." : "Update Manager"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Role Transition Dialog */}
      <Dialog open={roleOpen} onOpenChange={setRoleOpen}>
        <DialogContent>
          <div>
            <DialogHeader>
              <DialogTitle>Change Role</DialogTitle>
              <DialogDescription>
                Change permissions for {employee.user.name}. Only EMPLOYEE and MANAGER roles are changeable here.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Current Role</Label>
                <p className="text-sm font-semibold">{employee.user.role}</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="new-role">New Role</Label>
                <select
                  id="new-role"
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as Role)}
                >
                  <option value={Role.EMPLOYEE}>EMPLOYEE (Standard)</option>
                  <option value={Role.MANAGER}>MANAGER (Team Lead & Approvals)</option>
                </select>
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setRoleOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button onClick={handleRoleChange} disabled={isSubmitting}>
                {isSubmitting ? "Updating..." : "Confirm Role"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
