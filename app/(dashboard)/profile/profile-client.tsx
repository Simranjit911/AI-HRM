"use client";

import { useState } from "react";
import { Role, EmploymentStatus } from "@prisma/client";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { User, Mail, Phone, Building2, Calendar, Shield, Lock } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { updatePhoneSelfAction, changePasswordAction } from "./actions";

interface ProfileUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: Date;
  employee: {
    id: string;
    employeeCode: string;
    designation: string | null;
    phone: string | null;
    dateOfBirth: Date | null;
    joinedAt: Date | null;
    status: EmploymentStatus;
    department: {
      name: string;
    } | null;
    manager: {
      user: {
        name: string;
        email: string;
      };
    } | null;
  } | null;
}

export function ProfileClient({ user }: { user: ProfileUser }) {
  const [phone, setPhone] = useState(user.employee?.phone || "");
  const [isUpdatingPhone, setIsUpdatingPhone] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingPhone(true);
    const formData = new FormData();
    formData.set("phone", phone);

    const res = await updatePhoneSelfAction(undefined, formData);
    setIsUpdatingPhone(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Phone number updated successfully");
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }

    setIsChangingPassword(true);
    const formData = new FormData();
    formData.set("currentPassword", currentPassword);
    formData.set("newPassword", newPassword);
    formData.set("confirmPassword", confirmPassword);

    const res = await changePasswordAction(undefined, formData);
    setIsChangingPassword(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message || "Password changed successfully");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Account & Profile"
        description="View your employment details, configure your contact information, and manage credentials."
        badge="My Profile"
        pageKey="profile"
      />

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-xs">
          <TabsTrigger value="overview">Profile Overview</TabsTrigger>
          <TabsTrigger value="security">Security & Password</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6 mt-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <User className="h-4 w-4 text-primary" />
                  Personal Information
                </CardTitle>
                <Badge variant="outline" className="border-emerald-500/30 text-emerald-600 bg-emerald-500/10">
                  {user.employee?.status || "Active"}
                </Badge>
              </div>
              <CardDescription>Official employment data registered in your HR file</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <User className="h-3.5 w-3.5" /> Full Name
                  </span>
                  <p className="font-medium text-foreground">{user.name}</p>
                </div>

                <div>
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" /> Work Email
                  </span>
                  <p className="font-medium text-foreground">{user.email}</p>
                </div>

                {user.employee && (
                  <>
                    <div>
                      <span className="text-xs text-muted-foreground">Employee Code</span>
                      <p className="font-mono text-sm font-medium">{user.employee.employeeCode}</p>
                    </div>

                    <div>
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5" /> Department
                      </span>
                      <p className="font-medium text-foreground">
                        {user.employee.department ? user.employee.department.name : "Unassigned"}
                      </p>
                    </div>

                    <div>
                      <span className="text-xs text-muted-foreground">Designation</span>
                      <p className="font-medium text-foreground">
                        {user.employee.designation || "—"}
                      </p>
                    </div>

                    <div>
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Shield className="h-3.5 w-3.5" /> Role
                      </span>
                      <p className="font-medium text-foreground">{user.role}</p>
                    </div>

                    <div>
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" /> Joined Date
                      </span>
                      <p className="font-medium text-foreground">
                        {user.employee.joinedAt
                          ? new Date(user.employee.joinedAt).toLocaleDateString()
                          : "—"}
                      </p>
                    </div>

                    <div>
                      <span className="text-xs text-muted-foreground">Reporting Manager</span>
                      <p className="font-medium text-foreground">
                        {user.employee.manager ? user.employee.manager.user.name : "None assigned"}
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
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Phone className="h-4 w-4 text-primary" />
                  Self-Service Contact Details
                </CardTitle>
                <CardDescription>
                  Keep your reachable contact phone number up-to-date.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handlePhoneSubmit} className="space-y-4 max-w-sm">
                  <div className="space-y-2">
                    <Label htmlFor="phone">Contact Phone Number</Label>
                    <Input
                      id="phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 (555) 000-0000"
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={isUpdatingPhone}>
                    {isUpdatingPhone ? "Saving..." : "Update Phone Number"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="security" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Lock className="h-4 w-4 text-primary" />
                Change Password
              </CardTitle>
              <CardDescription>
                Ensure your account is protected with a secure password at least 8 characters long.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-sm">
                <div className="space-y-2">
                  <Label htmlFor="currentPassword">Current Password</Label>
                  <Input
                    id="currentPassword"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="newPassword">New Password</Label>
                  <Input
                    id="newPassword"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm New Password</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>

                <Button type="submit" size="sm" disabled={isChangingPassword}>
                  {isChangingPassword ? "Updating..." : "Update Password"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
