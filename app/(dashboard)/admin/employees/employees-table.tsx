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
import { Badge } from "@/components/ui/badge";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { EmploymentStatusBadge } from "@/components/ui/status-badge";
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
  UserCheck,
  UserX,
  Shield,
  Eye,
  ChevronLeft,
  ChevronRight,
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

  const ALL = "all";

  return (
    <div className="flex flex-col gap-4">
      {/* Search and Filters Toolbar */}
      <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <form onSubmit={handleSearchSubmit} className="flex max-w-md flex-1 gap-2">
          <InputGroup className="flex-1">
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              placeholder="Search by name, email, code..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </InputGroup>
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

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={searchParams.get("department") || ALL}
            onValueChange={(value) => updateParam("department", value === ALL ? null : value)}
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="All Departments" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All Departments</SelectItem>
              {departments.map((dept) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={searchParams.get("status") || ALL}
            onValueChange={(value) => updateParam("status", value === ALL ? null : value)}
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All Statuses</SelectItem>
              <SelectItem value={EmploymentStatus.ACTIVE}>Active</SelectItem>
              <SelectItem value={EmploymentStatus.INACTIVE}>Inactive</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={searchParams.get("sortBy") || "createdAt"}
            onValueChange={(value) => updateParam("sortBy", value)}
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Sort" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt">Sort: Recent</SelectItem>
              <SelectItem value="name">Sort: Name</SelectItem>
              <SelectItem value="employeeCode">Sort: Code</SelectItem>
              <SelectItem value="joinedAt">Sort: Joined Date</SelectItem>
            </SelectContent>
          </Select>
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
                      <EmploymentStatusBadge status={emp.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button asChild variant="ghost" size="icon-sm" aria-label="View and edit details">
                              <Link href={`/admin/employees/${emp.id}`}>
                                <Eye />
                              </Link>
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>View & edit details</TooltipContent>
                        </Tooltip>

                        {!isAdmin && !isSelf && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => {
                                  setRoleModalUser(emp);
                                  setSelectedRole(
                                    emp.user.role === Role.MANAGER ? Role.EMPLOYEE : Role.MANAGER
                                  );
                                }}
                                aria-label="Change role"
                              >
                                <Shield />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Change role</TooltipContent>
                          </Tooltip>
                        )}

                        {!isSelf &&
                          (emp.status === EmploymentStatus.ACTIVE ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  className="text-destructive hover:text-destructive"
                                  onClick={() => setDeactivateTarget(emp)}
                                  aria-label="Deactivate employee"
                                >
                                  <UserX />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Deactivate employee</TooltipContent>
                            </Tooltip>
                          ) : (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  className="text-emerald-600 hover:text-emerald-600 dark:text-emerald-400"
                                  onClick={() => setActivateTarget(emp)}
                                  aria-label="Activate employee"
                                >
                                  <UserCheck />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Activate employee</TooltipContent>
                            </Tooltip>
                          ))}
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
          >
            <ChevronLeft data-icon="inline-start" />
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
          >
            Next
            <ChevronRight data-icon="inline-end" />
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

              <div className="flex flex-col gap-4 py-4">
                <div className="flex flex-col gap-2">
                  <Label>Current Role</Label>
                  <p className="text-sm font-semibold">{roleModalUser.user.role}</p>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="target-role">New Role</Label>
                  <Select
                    value={selectedRole}
                    onValueChange={(value) => setSelectedRole(value as Role)}
                  >
                    <SelectTrigger id="target-role" className="w-full">
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={Role.EMPLOYEE}>EMPLOYEE (Standard)</SelectItem>
                      <SelectItem value={Role.MANAGER}>MANAGER (Team Lead & Approvals)</SelectItem>
                    </SelectContent>
                  </Select>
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
                  variant="success"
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
