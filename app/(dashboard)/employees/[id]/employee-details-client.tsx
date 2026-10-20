"use client"

import { useState } from "react"
import Link from "next/link"
import { Role, EmploymentStatus } from "@prisma/client"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { DatePicker } from "@/components/ui/date-picker"
import { EmploymentStatusBadge } from "@/components/ui/status-badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ROLE_LABELS } from "@/lib/authorization/rbac"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
} from "lucide-react"
import {
  updateEmployeeAdminAction,
  setManagerAction,
  assignRoleAction,
  deactivateEmployeeAction,
  activateEmployeeAction,
} from "../actions"

interface EmployeeDetails {
  id: string
  userId: string
  employeeCode: string
  designation: string | null
  phone: string | null
  dateOfBirth: Date | null
  joinedAt: Date | null
  status: EmploymentStatus
  createdAt: Date
  user: {
    id: string
    name: string
    email: string
    role: Role
    isActive: boolean
    createdAt: Date
  }
  department: {
    id: string
    name: string
  } | null
  manager: {
    id: string
    user: {
      id: string
      name: string
      email: string
      role: Role
    }
  } | null
  directReports: Array<{
    id: string
    employeeCode: string
    designation: string | null
    user: {
      id: string
      name: string
      email: string
      role: Role
      isActive: boolean
    }
    department: {
      name: string
    } | null
  }>
}

interface OptionItem {
  id: string
  name: string
}

interface ManagerOption {
  id: string
  name: string
  role: Role
}

export function EmployeeDetailsClient({
  employee,
  departments,
  potentialManagers,
  currentUserId,
}: {
  employee: EmployeeDetails
  departments: OptionItem[]
  potentialManagers: ManagerOption[]
  currentUserId: string
}) {
  const isSelf = employee.userId === currentUserId
  const isAdmin = employee.user.role === Role.SYSTEM_ADMIN

  const [editProfileOpen, setEditProfileOpen] = useState(false)
  const [managerOpen, setManagerOpen] = useState(false)
  const [roleOpen, setRoleOpen] = useState(false)
  const [selectedRole, setSelectedRole] = useState<Role>(
    employee.user.role === Role.MANAGER ? Role.EMPLOYEE : Role.MANAGER
  )
  const [dateOfBirth, setDateOfBirth] = useState<Date | undefined>(
    employee.dateOfBirth ? new Date(employee.dateOfBirth) : undefined
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleUpdateProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsSubmitting(true)
    const formData = new FormData(e.currentTarget)
    formData.set("employeeId", employee.id)
    if (formData.get("departmentId") === "none") {
      formData.set("departmentId", "")
    }

    const res = await updateEmployeeAdminAction(undefined, formData)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Profile updated")
      setEditProfileOpen(false)
    }
  }

  const handleUpdateManager = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsSubmitting(true)
    const formData = new FormData(e.currentTarget)
    formData.set("employeeId", employee.id)
    if (formData.get("managerEmployeeId") === "none") {
      formData.set("managerEmployeeId", "")
    }

    const res = await setManagerAction(undefined, formData)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Manager updated")
      setManagerOpen(false)
    }
  }

  const handleRoleChange = async () => {
    setIsSubmitting(true)
    const formData = new FormData()
    formData.set("targetUserId", employee.userId)
    formData.set("employeeId", employee.id)
    formData.set("role", selectedRole)

    const res = await assignRoleAction(undefined, formData)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Role updated")
      setRoleOpen(false)
    }
  }

  const handleToggleStatus = async () => {
    setIsSubmitting(true)
    const formData = new FormData()
    formData.set("employeeId", employee.id)

    const res =
      employee.status === EmploymentStatus.ACTIVE
        ? await deactivateEmployeeAction(undefined, formData)
        : await activateEmployeeAction(undefined, formData)

    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Status updated")
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Breadcrumb & Action bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="sm">
            <Link href="/employees">
              <ArrowLeft data-icon="inline-start" />
              Employees
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {employee.user.name}
            </h1>
            <p className="text-xs text-muted-foreground">
              Code: <span className="font-mono">{employee.employeeCode}</span> •
              Joined:{" "}
              {employee.joinedAt
                ? new Date(employee.joinedAt).toLocaleDateString()
                : "—"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setDateOfBirth(
                employee.dateOfBirth
                  ? new Date(employee.dateOfBirth)
                  : undefined
              )
              setEditProfileOpen(true)
            }}
          >
            Edit profile
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setManagerOpen(true)}
          >
            Assign manager
          </Button>
          {!isAdmin && !isSelf && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRoleOpen(true)}
            >
              Change role
            </Button>
          )}
          {!isSelf && (
            <Button
              variant={
                employee.status === EmploymentStatus.ACTIVE
                  ? "destructive"
                  : "secondary"
              }
              size="sm"
              disabled={isSubmitting}
              onClick={handleToggleStatus}
            >
              {employee.status === EmploymentStatus.ACTIVE ? (
                <>
                  <UserX data-icon="inline-start" />
                  Deactivate
                </>
              ) : (
                <>
                  <UserCheck data-icon="inline-start" />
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
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <User className="size-4 text-primary" />
                Employee details
              </CardTitle>
              <EmploymentStatusBadge status={employee.status} />
            </div>
            <CardDescription>
              Employment information and account status
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Mail className="size-3.5" /> Work email
              </span>
              <p className="font-medium text-foreground">
                {employee.user.email}
              </p>
            </div>

            <div className="flex flex-col gap-1">
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Phone className="size-3.5" /> Contact phone
              </span>
              <p className="font-medium text-foreground">
                {employee.phone || "—"}
              </p>
            </div>

            <div className="flex flex-col gap-1">
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Building2 className="size-3.5" /> Department
              </span>
              <p className="font-medium text-foreground">
                {employee.department ? employee.department.name : "Unassigned"}
              </p>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Designation</span>
              <p className="font-medium text-foreground">
                {employee.designation || "—"}
              </p>
            </div>

            <div className="flex flex-col gap-1">
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Shield className="size-3.5" /> Role
              </span>
              <Badge variant="outline" className="w-fit font-medium">
                {ROLE_LABELS[employee.user.role]}
              </Badge>
            </div>

            <div className="flex flex-col gap-1">
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Calendar className="size-3.5" /> Date of birth
              </span>
              <p className="font-medium text-foreground">
                {employee.dateOfBirth
                  ? new Date(employee.dateOfBirth).toLocaleDateString()
                  : "—"}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Manager & Organization Column */}
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <Users className="size-4 text-primary" />
                Reporting line
              </CardTitle>
            </CardHeader>
            <CardContent>
              {employee.manager ? (
                <div className="flex flex-col gap-1 rounded-lg border border-border/60 bg-muted/20 p-3">
                  <div className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    Reports to
                  </div>
                  <div className="text-sm font-medium text-foreground">
                    {employee.manager.user.name}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {employee.manager.user.email}
                  </div>
                  <Badge variant="secondary" className="mt-1 w-fit">
                    {ROLE_LABELS[employee.manager.user.role]}
                  </Badge>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed p-3 text-center text-xs text-muted-foreground">
                  No reporting manager assigned.
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <Users className="size-4 text-primary" />
                Direct reports ({employee.directReports.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {employee.directReports.length === 0 ? (
                <div className="rounded-lg border border-dashed p-3 text-center text-xs text-muted-foreground">
                  No direct reports.
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {employee.directReports.map((report) => (
                    <div
                      key={report.id}
                      className="flex items-center justify-between rounded-md border p-2 text-xs"
                    >
                      <div>
                        <div className="font-medium text-foreground">
                          {report.user.name}
                        </div>
                        <div className="text-muted-foreground">
                          {report.designation || report.employeeCode}
                        </div>
                      </div>
                      <Badge variant="outline">
                        {ROLE_LABELS[report.user.role]}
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
              <DialogTitle>Edit employee details</DialogTitle>
              <DialogDescription>
                Update the employee record for {employee.user.name}.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4 py-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="designation">Designation</Label>
                <Input
                  id="designation"
                  name="designation"
                  defaultValue={employee.designation || ""}
                  placeholder="e.g. Senior Software Engineer"
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="departmentId">Department</Label>
                <Select
                  name="departmentId"
                  defaultValue={employee.department?.id || "none"}
                >
                  <SelectTrigger id="departmentId" className="w-full">
                    <SelectValue placeholder="No department" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No department</SelectItem>
                    {departments.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id}>
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="phone">Contact phone</Label>
                <Input
                  id="phone"
                  name="phone"
                  defaultValue={employee.phone || ""}
                  placeholder="+1 (555) 000-0000"
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="dateOfBirth">Date of birth</Label>
                <DatePicker
                  id="dateOfBirth"
                  name="dateOfBirth"
                  value={dateOfBirth ?? null}
                  onChange={setDateOfBirth}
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
                {isSubmitting ? "Saving..." : "Save changes"}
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
              <DialogTitle>Assign manager</DialogTitle>
              <DialogDescription>
                Set the manager for {employee.user.name}. Employees cannot
                report to themselves, and circular reporting lines are not
                allowed.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4 py-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="managerEmployeeId">Manager</Label>
                <Select
                  name="managerEmployeeId"
                  defaultValue={employee.manager?.id || "none"}
                >
                  <SelectTrigger id="managerEmployeeId" className="w-full">
                    <SelectValue placeholder="No manager" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No manager</SelectItem>
                    {potentialManagers
                      .filter((m) => m.id !== employee.id)
                      .map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name} ({ROLE_LABELS[m.role]})
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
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
                {isSubmitting ? "Saving..." : "Save manager"}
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
              <DialogTitle>Change role</DialogTitle>
              <DialogDescription>
                Update access for {employee.user.name}. You can switch between
                Employee and Manager roles; Administrator access cannot be
                assigned here.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4 py-4">
              <div className="flex flex-col gap-2">
                <Label>Current role</Label>
                <p className="text-sm font-semibold">
                  {ROLE_LABELS[employee.user.role]}
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="new-role">New role</Label>
                <Select
                  value={selectedRole}
                  onValueChange={(value) => setSelectedRole(value as Role)}
                >
                  <SelectTrigger id="new-role" className="w-full">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={Role.EMPLOYEE}>
                      Employee (standard access)
                    </SelectItem>
                    <SelectItem value={Role.MANAGER}>
                      Manager (team and approvals)
                    </SelectItem>
                  </SelectContent>
                </Select>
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
                {isSubmitting ? "Updating..." : "Confirm role"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
