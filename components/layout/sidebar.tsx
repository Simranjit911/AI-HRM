"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Role } from "@prisma/client";
import { NAV_GROUPS, NavItem } from "./nav-items";
import { cn } from "@/lib/utils";
import {
  Sidebar as ShadcnSidebar,
  SidebarHeader,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuBadge,
  SidebarFooter,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { ThemeToggle } from "./theme-toggle";
import { LogoutDialog } from "./logout-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard,
  UserPlus,
  Users,
  Calendar,
  FileText,
  Bell,
  ShieldCheck,
  Clock,
  Sparkles,
  LogOut,
  Layers,
  Shield,
  Briefcase,
  User as UserIcon,
} from "lucide-react";

interface SidebarProps {
  user?: {
    id?: string;
    name?: string;
    email?: string;
    role: Role;
  };
  role?: Role;
}

export function Sidebar({ user, role: propRole }: SidebarProps) {
  const pathname = usePathname();
  const [logoutOpen, setLogoutOpen] = React.useState(false);
  const { state } = useSidebar();
  const isCollapsed = state === "collapsed";

  const effectiveRole = user?.role || propRole || Role.EMPLOYEE;
  const groups = NAV_GROUPS[effectiveRole] || [];

  const renderIcon = (name: NavItem["iconName"]) => {
    const iconProps = { className: "h-4 w-4 shrink-0 transition-transform duration-200 group-hover/menu-button:scale-105" };
    switch (name) {
      case "LayoutDashboard":
        return <LayoutDashboard {...iconProps} />;
      case "UserPlus":
        return <UserPlus {...iconProps} />;
      case "Users":
        return <Users {...iconProps} />;
      case "Calendar":
        return <Calendar {...iconProps} />;
      case "FileText":
        return <FileText {...iconProps} />;
      case "Bell":
        return <Bell {...iconProps} />;
      case "Clock":
        return <Clock {...iconProps} />;
      case "Sparkles":
        return <Sparkles {...iconProps} />;
      case "ShieldCheck":
        return <ShieldCheck {...iconProps} />;
      default:
        return <LayoutDashboard {...iconProps} />;
    }
  };

  const userInitials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "HR";

  const roleMeta = {
    [Role.SYSTEM_ADMIN]: {
      label: "Admin",
      badgeClass: "bg-primary/15 text-primary border-primary/20",
      icon: Shield,
    },
    [Role.MANAGER]: {
      label: "Manager",
      badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
      icon: Briefcase,
    },
    [Role.EMPLOYEE]: {
      label: "Employee",
      badgeClass: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20",
      icon: UserIcon,
    },
  }[effectiveRole];

  return (
    <>
      <ShadcnSidebar collapsible="icon" className="border-r border-border/60 bg-card/40 backdrop-blur-sm">
        {/* Brand Header */}
        <SidebarHeader className="border-b border-border/60 p-3">
          <Link
            href="/dashboard"
            className="flex items-center gap-3 px-1 py-1.5 transition-opacity hover:opacity-90"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 border border-primary/20 text-primary shadow-xs">
              <Layers className="h-5 w-5" />
            </div>
            <div className="flex flex-col min-w-0 group-data-[collapsible=icon]:hidden">
              <span className="text-sm font-bold tracking-tight text-foreground truncate">
                AI HR Portal
              </span>
              <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5 leading-tight mt-0.5">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Enterprise Hub
              </span>
            </div>
          </Link>
        </SidebarHeader>

        {/* Navigation Content */}
        <SidebarContent className="px-2 py-3">
          {groups.map((group, groupIdx) => (
            <SidebarGroup key={groupIdx} className="py-1">
              {group.label && (
                <SidebarGroupLabel className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70 px-2">
                  {group.label}
                </SidebarGroupLabel>
              )}
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => {
                    const isActive =
                      pathname === item.href ||
                      (item.href !== "/dashboard" && pathname.startsWith(item.href));

                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          asChild
                          isActive={isActive}
                          tooltip={item.title}
                          className={cn(
                            "transition-all duration-150 h-9 px-2.5 rounded-lg",
                            isActive
                              ? "bg-primary/10 text-primary font-semibold shadow-xs"
                              : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                          )}
                        >
                          <Link href={item.href} className="flex items-center gap-2.5">
                            <span className={isActive ? "text-primary" : "text-muted-foreground"}>
                              {renderIcon(item.iconName)}
                            </span>
                            <span className="truncate">{item.title}</span>
                          </Link>
                        </SidebarMenuButton>
                        {item.badge && (
                          <SidebarMenuBadge className="text-[10px] font-semibold bg-primary/15 text-primary">
                            {item.badge}
                          </SidebarMenuBadge>
                        )}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>

        {/* Sidebar Footer */}
        <SidebarFooter className="border-t border-border/60 p-3 space-y-2">
          {/* User Card */}
          {user && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border/40 bg-muted/30 p-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar className="h-8 w-8 shrink-0 border border-primary/20">
                  <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                    {userInitials}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col min-w-0 group-data-[collapsible=icon]:hidden">
                  <span className="text-xs font-semibold text-foreground truncate">
                    {user.name || "User"}
                  </span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <Badge variant="outline" className={cn("text-[9px] px-1.5 py-0 h-4 font-semibold uppercase tracking-wider", roleMeta.badgeClass)}>
                      {roleMeta.label}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Action Buttons in footer */}
              <div className="flex items-center gap-1 group-data-[collapsible=icon]:hidden">
                <ThemeToggle variant="ghost" size="icon-sm" />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setLogoutOpen(true)}
                  title="Log out"
                  className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}

          {/* When collapsed to icon-only, show compact logout and theme toggle */}
          {isCollapsed && (
            <div className="flex flex-col items-center gap-1 pt-1">
              <ThemeToggle variant="ghost" size="icon-sm" />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setLogoutOpen(true)}
                title="Log out"
                className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          )}
        </SidebarFooter>

        <SidebarRail />
      </ShadcnSidebar>

      <LogoutDialog
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        userName={user?.name}
      />
    </>
  );
}
