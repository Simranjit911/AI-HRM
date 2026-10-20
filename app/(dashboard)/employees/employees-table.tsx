"use client"

import { useState, useTransition } from "react"
import { useRouter, useSearchParams, usePathname } from "next/navigation"
import Link from "next/link"
import { Role, EmploymentStatus } from "@prisma/client"
import { toast } from "sonner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ROLE_LABELS } from "@/lib/authorization/rbac"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { EmploymentStatusBadge } from "@/components/ui/status-badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Search,
  UserCheck,
  UserX,
  Shield,
  Eye,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import {
  assignRoleAction,
  deactivateEmployeeAction,
  activateEmployeeAction,
} from "./actions"

interface EmployeeRow {
  id: string
  employeeCode: string
  designation: string | null
  status: EmploymentStatus
  user: {
    id: string
    name: string
    email: string
    role: Role
    isActive: boolean
  }
  department: {
    id: string
    name: string
  } | null
  manager: {
    id: string
    user: {
      name: string
    }
  } | null
}

interface EmployeesTableProps {
  employees: EmployeeRow[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  departments: Array<{ id: string; name: string }>
  currentUserId: string
}

export function EmployeesTable({
  employees,
  total,
  page,
  totalPages,
  departments,
  currentUserId,
}: EmployeesTableProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [, startTransition] = useTransition()

  // Search input state
  const [searchInput, setSearchInput] = useState(
    searchParams.get("search") || ""
  )

  // Modal dialog states
  const [roleModalUser, setRoleModalUser] = useState<EmployeeRow | null>(null)
  const [selectedRole, setSelectedRole] = useState<Role>(Role.EMPLOYEE)
  const [deactivateTarget, setDeactivateTarget] = useState<EmployeeRow | null>(
    null
  )
  const [activateTarget, setActivateTarget] = useState<EmployeeRow | null>(null)
  const [actionLoading, setActionLoading] = useState(false)

  const updateParam = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value && value.trim()) {
      params.set(key, value)
    } else {
      params.delete(key)
    }
    // Reset to page 1 on search/filter changes
    if (key !== "page") {
      params.delete("page")
    }
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`)
    })
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    updateParam("search", searchInput)
  }

  const handleRoleChange = async () => {
    if (!roleModalUser) return
    setActionLoading(true)
    const formData = new FormData()
    formData.set("targetUserId", roleModalUser.user.id)
    formData.set("employeeId", roleModalUser.id)
    formData.set("role", selectedRole)

    const res = await assignRoleAction(undefined, formData)
    setActionLoading(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Role updated")
      setRoleModalUser(null)
    }
  }

  const handleDeactivate = async () => {
    if (!deactivateTarget) return
    setActionLoading(true)
    const formData = new FormData()
    formData.set("employeeId", deactivateTarget.id)

    const res = await deactivateEmployeeAction(undefined, formData)
    setActionLoading(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Employee deactivated")
      setDeactivateTarget(null)
    }
  }

  const handleActivate = async () => {
    if (!activateTarget) return
    setActionLoading(true)
    const formData = new FormData()
    formData.set("employeeId", activateTarget.id)

    const res = await activateEmployeeAction(undefined, formData)
    setActionLoading(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Employee activated")
      setActivateTarget(null)
    }
  }

  const ALL = "all"

  return (
    <div className="flex flex-col gap-4">
      {/* Search and Filters Toolbar */}
      <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <form
          onSubmit={handleSearchSubmit}
          className="flex max-w-md flex-1 gap-2"
        >
          <InputGroup className="flex-1">
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
            <InputGroupInput
              placeholder="Search by name, email, or ID..."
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
                setSearchInput("")
                updateParam("search", null)
              }}
            >
              Clear
            </Button>
          )}
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={searchParams.get("department") || ALL}
            onValueChange={(value) =>
              updateParam("department", value === ALL ? null : value)
            }
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="All departments" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All departments</SelectItem>
              {departments.map((dept) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={searchParams.get("status") || ALL}
            onValueChange={(value) =>
              updateParam("status", value === ALL ? null : value)
            }
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              <SelectItem value={EmploymentStatus.ACTIVE}>Active</SelectItem>
              <SelectItem value={EmploymentStatus.INACTIVE}>
                Inactive
              </SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={searchParams.get("sortBy") || "createdAt"}
            onValueChange={(value) => updateParam("sortBy", value)}
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt">Newest first</SelectItem>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="employeeCode">Employee ID</SelectItem>
              <SelectItem value="joinedAt">Joined date</SelectItem>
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
              <TableHead>Employee ID</TableHead>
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
                <TableCell
                  colSpan={8}
                  className="py-8 text-center text-muted-foreground"
                >
                  No employees match these filters.
                </TableCell>
              </TableRow>
            ) : (
              employees.map((emp) => {
                const isSelf = emp.user.id === currentUserId
                const isAdmin = emp.user.role === Role.SYSTEM_ADMIN

                return (
                  <TableRow
                    key={emp.id}
                    className={!emp.user.isActive ? "opacity-60" : ""}
                  >
                    <TableCell>
                      <div>
                        <div className="font-medium text-foreground">
                          {emp.user.name}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {emp.user.email}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {emp.employeeCode}
                    </TableCell>
                    <TableCell>
                      {emp.department?.name || (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {emp.designation || (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {emp.manager ? (
                        emp.manager.user.name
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
                      >
                        {ROLE_LABELS[emp.user.role]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <EmploymentStatusBadge status={emp.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              asChild
                              variant="ghost"
                              size="icon-sm"
                              aria-label="View and edit details"
                            >
                              <Link href={`/employees/${emp.id}`}>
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
                                  setRoleModalUser(emp)
                                  setSelectedRole(emp.user.role)
                                }}
                                aria-label="Change role"
                              >
                                <Shield />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Change role</TooltipContent>
                          </Tooltip>
                        )}

                        {!isAdmin && !isSelf && emp.user.isActive && (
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
                        )}

                        {!isAdmin && !isSelf && !emp.user.isActive && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-emerald-600 hover:text-emerald-700"
                                onClick={() => setActivateTarget(emp)}
                                aria-label="Activate employee"
                              >
                                <UserCheck />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Reactivate employee</TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <div>
          Showing {employees.length} of {total} employees
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => updateParam("page", String(page - 1))}
          >
            <ChevronLeft data-icon="inline-start" />
            Previous
          </Button>
          <span className="text-xs">
            Page {page} of {totalPages || 1}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => updateParam("page", String(page + 1))}
          >
            Next
            <ChevronRight data-icon="inline-end" />
          </Button>
        </div>
      </div>

      {/* Role Change Modal */}
      <Dialog
        open={!!roleModalUser}
        onOpenChange={(open) => !open && setRoleModalUser(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change role: {roleModalUser?.user.name}</DialogTitle>
            <DialogDescription>
              Switch this employee between Employee and Manager access.
              Administrator access cannot be assigned here.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Select Role</Label>
              <Select
                value={selectedRole}
                onValueChange={(val) => setSelectedRole(val as Role)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={Role.EMPLOYEE}>Employee</SelectItem>
                  <SelectItem value={Role.MANAGER}>Manager</SelectItem>
                </SelectContent>
              </Select>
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
              {actionLoading ? "Updating..." : "Confirm role"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Deactivate Confirmation Modal */}
      <Dialog
        open={!!deactivateTarget}
        onOpenChange={(open) => !open && setDeactivateTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Deactivate employee</DialogTitle>
            <DialogDescription>
              Deactivate <strong>{deactivateTarget?.user.name}</strong>? They
              will lose access immediately.
            </DialogDescription>
          </DialogHeader>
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
              {actionLoading ? "Deactivating..." : "Deactivate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Activate Confirmation Modal */}
      <Dialog
        open={!!activateTarget}
        onOpenChange={(open) => !open && setActivateTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reactivate employee</DialogTitle>
            <DialogDescription>
              Reactivate <strong>{activateTarget?.user.name}</strong>? Their
              login access and active status will be restored.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setActivateTarget(null)}
              disabled={actionLoading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleActivate}
              disabled={actionLoading}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {actionLoading ? "Reactivating..." : "Reactivate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
