"use client"

import { useState } from "react"
import { Role, EmploymentStatus } from "@prisma/client"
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
import { EmploymentStatusBadge } from "@/components/ui/status-badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  User,
  Mail,
  Phone,
  Building2,
  Calendar,
  Shield,
  Lock,
} from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import { ROLE_LABELS } from "@/lib/authorization/rbac"
import { updatePhoneSelfAction, changePasswordAction } from "./actions"

interface ProfileUser {
  id: string
  name: string
  email: string
  role: Role
  isActive: boolean
  createdAt: Date
  employee: {
    id: string
    employeeCode: string
    designation: string | null
    phone: string | null
    dateOfBirth: Date | null
    joinedAt: Date | null
    status: EmploymentStatus
    department: {
      name: string
    } | null
    manager: {
      user: {
        name: string
        email: string
      }
    } | null
  } | null
}

export function ProfileClient({ user }: { user: ProfileUser }) {
  const [phone, setPhone] = useState(user.employee?.phone || "")
  const [isUpdatingPhone, setIsUpdatingPhone] = useState(false)

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [isChangingPassword, setIsChangingPassword] = useState(false)

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsUpdatingPhone(true)
    const formData = new FormData()
    formData.set("phone", phone)

    const res = await updatePhoneSelfAction(undefined, formData)
    setIsUpdatingPhone(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Phone number updated")
    }
  }

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match")
      return
    }

    setIsChangingPassword(true)
    const formData = new FormData()
    formData.set("currentPassword", currentPassword)
    formData.set("newPassword", newPassword)
    formData.set("confirmPassword", confirmPassword)

    const res = await changePasswordAction(undefined, formData)
    setIsChangingPassword(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message || "Password changed")
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
    }
  }

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <PageHeader
        title="My profile"
        description="Manage your profile, contact information, and password."
        pageKey="profile"
      />

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full max-w-xs grid-cols-2">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 flex flex-col gap-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <User className="size-4 text-primary" />
                  Personal information
                </CardTitle>
                <EmploymentStatusBadge
                  status={user.employee?.status ?? "ACTIVE"}
                />
              </div>
              <CardDescription>Your employment details.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <User className="size-3.5" /> Full name
                  </span>
                  <p className="font-medium text-foreground">{user.name}</p>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Mail className="size-3.5" /> Work email
                  </span>
                  <p className="font-medium text-foreground">{user.email}</p>
                </div>

                {user.employee && (
                  <>
                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-muted-foreground">
                        Employee code
                      </span>
                      <p className="font-mono text-sm font-medium">
                        {user.employee.employeeCode}
                      </p>
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Building2 className="size-3.5" /> Department
                      </span>
                      <p className="font-medium text-foreground">
                        {user.employee.department
                          ? user.employee.department.name
                          : "Unassigned"}
                      </p>
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-muted-foreground">
                        Designation
                      </span>
                      <p className="font-medium text-foreground">
                        {user.employee.designation || "—"}
                      </p>
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Shield className="size-3.5" /> Role
                      </span>
                      <p className="font-medium text-foreground">
                        {ROLE_LABELS[user.role]}
                      </p>
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Calendar className="size-3.5" /> Joined
                      </span>
                      <p className="font-medium text-foreground">
                        {user.employee.joinedAt
                          ? new Date(
                              user.employee.joinedAt
                            ).toLocaleDateString()
                          : "—"}
                      </p>
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="text-xs text-muted-foreground">
                        Reporting manager
                      </span>
                      <p className="font-medium text-foreground">
                        {user.employee.manager
                          ? user.employee.manager.user.name
                          : "None assigned"}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Contact Self-Service Update */}
          {user.employee && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <Phone className="size-4 text-primary" />
                  Contact information
                </CardTitle>
                <CardDescription>
                  Keep your contact phone number up to date.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handlePhoneSubmit}
                  className="flex max-w-sm flex-col gap-4"
                >
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="phone">Phone number</Label>
                    <Input
                      id="phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 (555) 000-0000"
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={isUpdatingPhone}>
                    {isUpdatingPhone ? "Saving..." : "Save phone number"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="security" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Lock className="size-4 text-primary" />
                Change password
              </CardTitle>
              <CardDescription>
                Use at least 8 characters for your new password.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handlePasswordSubmit}
                className="flex max-w-sm flex-col gap-4"
              >
                <div className="flex flex-col gap-2">
                  <Label htmlFor="currentPassword">Current password</Label>
                  <Input
                    id="currentPassword"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="newPassword">New password</Label>
                  <Input
                    id="newPassword"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="confirmPassword">Confirm new password</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>

                <Button type="submit" size="sm" disabled={isChangingPassword}>
                  {isChangingPassword ? "Updating..." : "Update password"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
