"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Role, EmploymentStatus } from "@prisma/client";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Search,
  Filter,
  ArrowUpDown,
  UserCheck,
  UserX,
  Shield,
  Eye,
  ChevronLeft,
  ChevronRight,
  UserCog,
} from "lucide-react";
import {
  assignRoleAction,
  deactivateEmployeeAction,
  activateEmployeeAction,
} from "./actions";

interface EmployeeRow {
  id: string;
  userId: string;
  employeeCode: string;
  designation: string | null;
  status: EmploymentStatus;
  joinedAt: Date | null;
  createdAt: Date;
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
    isActive: boolean;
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
    };
  } | null;
  _count: {
    directReports: number;
  };
}

interface DepartmentOption {
  id: string;
  name: string;
}

interface EmployeesTableProps {
  employees: EmployeeRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  departments: DepartmentOption[];
  currentUserId: string;
}

export function EmployeesTable({
  employees,
  total,
  page,
  pageSize,
  totalPages,
  departments,
  currentUserId,
}: EmployeesTableProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  // Search input state
  const [searchInput, setSearchInput] = useState(searchParams.get("search") || "");

  // Modal dialog states
  const [roleModalUser, setRoleModalUser] = useState<EmployeeRow | null>(null);
  const [selectedRole, setSelectedRole] = useState<Role>(Role.EMPLOYEE);
  const [deactivateTarget, setDeactivateTarget] = useState<EmployeeRow | null>(null);
  const [activateTarget, setActivateTarget] = useState<EmployeeRow | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const updateParam = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value.trim()) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    // Reset to page 1 on search/filter changes
    if (key !== "page") {
      params.delete("page");
    }
    startTransition(() => {
      router.push(`/admin/employees?${params.toString()}`);
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParam("search", searchInput);
  };

  const handleRoleChange = async () => {
    if (!roleModalUser) return;
    setActionLoading(true);
    const formData = new FormData();
    formData.set("targetUserId", roleModalUser.user.id);
    formData.set("employeeId", roleModalUser.id);
    formData.set("role", selectedRole);

    const res = await assignRoleAction(undefined, formData);
    setActionLoading(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Role updated successfully");
      setRoleModalUser(null);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    setActionLoading(true);
    const formData = new FormData();
    formData.set("employeeId", deactivateTarget.id);

    const res = await deactivateEmployeeAction(formData);
    setActionLoading(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Employee deactivated");
      setDeactivateTarget(null);
    }
  };

  const handleActivate = async () => {
    if (!activateTarget) return;
    setActionLoading(true);
    const formData = new FormData();
    formData.set("employeeId", activateTarget.id);

    const res = await activateEmployeeAction(formData);
    setActionLoading(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Employee activated");
      setActivateTarget(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search and Filters Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="flex gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, email, code..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-8 text-sm"
            />
          </div>
          <Button type="submit" variant="secondary" size="sm">
            Search
          </Button>
          {searchParams.get("search") && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchInput("");
                updateParam("search", null);
              }}
            >
              Clear
            </Button>
          )}
        </form>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span>Department:</span>
          </div>
          <select
            className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            value={searchParams.get("department") || ""}
            onChange={(e) => updateParam("department", e.target.value || null)}
          >
            <option value="">All Departments</option>
            {departments.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name}
              </option>
            ))}
          </select>

          <select
            className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            value={searchParams.get("status") || ""}
            onChange={(e) => updateParam("status", e.target.value || null)}
          >
            <option value="">All Statuses</option>
            <option value={EmploymentStatus.ACTIVE}>Active</option>
            <option value={EmploymentStatus.INACTIVE}>Inactive</option>
          </select>

          <select
            className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            value={searchParams.get("sortBy") || "createdAt"}
            onChange={(e) => updateParam("sortBy", e.target.value)}
          >
            <option value="createdAt">Sort: Recent</option>
            <option value="name">Sort: Name</option>
            <option value="employeeCode">Sort: Code</option>
            <option value="joinedAt">Sort: Joined Date</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Designation</TableHead>
              <TableHead>Manager</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {employees.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                  No employee records matched the selected query or filters.
                </TableCell>
              </TableRow>
            ) : (
              employees.map((emp) => {
                const isSelf = emp.user.id === currentUserId;
                const isAdmin = emp.user.role === Role.SYSTEM_ADMIN;

                return (
                  <TableRow key={emp.id} className={!emp.user.isActive ? "opacity-60" : ""}>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium text-foreground">{emp.user.name}</span>
                        <span className="text-xs text-muted-foreground">{emp.user.email}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-xs">{emp.employeeCode}</span>
                    </TableCell>
                    <TableCell>
                      {emp.department ? (
                        <Badge variant="outline" className="font-normal text-xs">
                          {emp.department.name}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">Unassigned</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-foreground">
                      {emp.designation || "—"}
                    </TableCell>
                    <TableCell className="text-xs">
                      {emp.manager ? (
                        <span className="text-foreground">{emp.manager.user.name}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          emp.user.role === Role.SYSTEM_ADMIN
                            ? "default"
                            : emp.user.role === Role.MANAGER
                            ? "secondary"
                            : "outline"
                        }
                        className="text-[11px] font-medium"
                      >
                        {emp.user.role === Role.SYSTEM_ADMIN
                          ? "Admin"
                          : emp.user.role === Role.MANAGER
                          ? "Manager"
                          : "Employee"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={emp.status === EmploymentStatus.ACTIVE ? "outline" : "destructive"}
                        className={
                          emp.status === EmploymentStatus.ACTIVE
                            ? "border-emerald-500/30 text-emerald-600 bg-emerald-500/10 text-[10px]"
                            : "text-[10px]"
                        }
                      >
                        {emp.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button asChild variant="ghost" size="sm" title="View & Edit Details">
                          <Link href={`/admin/employees/${emp.id}`}>
                            <Eye className="h-3.5 w-3.5 mr-1" />
                            View
                          </Link>
                        </Button>

                        {!isAdmin && !isSelf && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setRoleModalUser(emp);
                              setSelectedRole(
                                emp.user.role === Role.MANAGER ? Role.EMPLOYEE : Role.MANAGER
                              );
                            }}
                            title="Change Role"
                          >
                            <Shield className="h-3.5 w-3.5" />
                          </Button>
                        )}

                        {!isSelf && (
                          emp.status === EmploymentStatus.ACTIVE ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:bg-destructive/10"
                              onClick={() => setDeactivateTarget(emp)}
                              title="Deactivate Employee"
                            >
                              <UserX className="h-3.5 w-3.5" />
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-emerald-600 hover:bg-emerald-500/10"
                              onClick={() => setActivateTarget(emp)}
                              title="Activate Employee"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                            </Button>
                          )
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination Controls */}
      <div className="flex items-center justify-between px-2 text-xs text-muted-foreground">
        <div>
          Showing {employees.length} of {total} employees
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1 || isPending}
            onClick={() => updateParam("page", String(page - 1))}
            className="h-8 gap-1"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Previous
          </Button>
          <span className="px-2">
            Page {page} of {Math.max(1, totalPages)}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages || isPending}
            onClick={() => updateParam("page", String(page + 1))}
            className="h-8 gap-1"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Role Transition Dialog */}
      <Dialog open={!!roleModalUser} onOpenChange={(open) => !open && setRoleModalUser(null)}>
        <DialogContent>
          {roleModalUser && (
            <div>
              <DialogHeader>
                <DialogTitle>Change Role</DialogTitle>
                <DialogDescription>
                  Modify role permissions for <strong>{roleModalUser.user.name}</strong>.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Current Role</Label>
                  <p className="text-sm font-semibold">{roleModalUser.user.role}</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="target-role">New Role</Label>
                  <select
                    id="target-role"
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value as Role)}
                  >
                    <option value={Role.EMPLOYEE}>EMPLOYEE (Standard)</option>
                    <option value={Role.MANAGER}>MANAGER (Team Lead & Approvals)</option>
                  </select>
                  <p className="text-xs text-muted-foreground">
                    Note: SYSTEM_ADMIN transitions are restricted from self-service UI for system integrity.
                  </p>
                </div>
              </div>

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setRoleModalUser(null)}
                  disabled={actionLoading}
                >
                  Cancel
                </Button>
                <Button onClick={handleRoleChange} disabled={actionLoading}>
                  {actionLoading ? "Updating..." : "Confirm Role Change"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Deactivate Dialog */}
      <Dialog open={!!deactivateTarget} onOpenChange={(open) => !open && setDeactivateTarget(null)}>
        <DialogContent>
          {deactivateTarget && (
            <div>
              <DialogHeader>
                <DialogTitle>Deactivate Employee</DialogTitle>
                <DialogDescription>
                  Are you sure you want to deactivate <strong>{deactivateTarget.user.name}</strong> ({deactivateTarget.employeeCode})?
                </DialogDescription>
              </DialogHeader>
              <div className="py-4 text-sm text-muted-foreground">
                Deactivating an employee immediately disables user login and marks their profile as INACTIVE.
                Historical leave, attendance, and audit records will remain preserved.
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setDeactivateTarget(null)}
                  disabled={actionLoading}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDeactivate}
                  disabled={actionLoading}
                >
                  {actionLoading ? "Deactivating..." : "Deactivate Account"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Activate Dialog */}
      <Dialog open={!!activateTarget} onOpenChange={(open) => !open && setActivateTarget(null)}>
        <DialogContent>
          {activateTarget && (
            <div>
              <DialogHeader>
                <DialogTitle>Activate Employee</DialogTitle>
                <DialogDescription>
                  Reactivate <strong>{activateTarget.user.name}</strong> ({activateTarget.employeeCode})?
                </DialogDescription>
              </DialogHeader>
              <div className="py-4 text-sm text-muted-foreground">
                This will restore active login privileges and set their employment status back to ACTIVE.
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setActivateTarget(null)}
                  disabled={actionLoading}
                >
                  Cancel
                </Button>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={handleActivate}
                  disabled={actionLoading}
                >
                  {actionLoading ? "Activating..." : "Activate Account"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
