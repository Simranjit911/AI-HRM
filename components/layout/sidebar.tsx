"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Role } from "@prisma/client";
import { NAV_GROUPS, NavItem, findActiveNavItem } from "./nav-items";
import { cn } from "@/lib/utils";
import {
  Sidebar as ShadcnSidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import {
  Bell,
  Calendar,
  Clock,
  FileText,
  Layers,
  LayoutDashboard,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";

const NAV_ICONS: Record<NavItem["iconName"], LucideIcon> = {
  LayoutDashboard,
  UserPlus,
  Users,
  Calendar,
  FileText,
  Bell,
  ShieldCheck,
  Clock,
  Sparkles,
};

const ROLE_LABELS: Record<Role, string> = {
  [Role.SYSTEM_ADMIN]: "Administrator",
  [Role.MANAGER]: "Manager",
  [Role.EMPLOYEE]: "Employee",
};

interface SidebarProps {
  role: Role;
}

export function Sidebar({ role }: SidebarProps) {
  const pathname = usePathname();
  const groups = NAV_GROUPS[role] || [];
  const activeItem = findActiveNavItem(role, pathname);

  return (
    <ShadcnSidebar collapsible="icon" className="border-r border-sidebar-border/60">
      <SidebarHeader className="border-b border-sidebar-border/60 p-3">
        <Link
          href="/dashboard"
          className="flex items-center gap-3 px-1 py-1 transition-opacity hover:opacity-90"
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-sidebar-primary/20 bg-sidebar-primary/10 text-sidebar-primary">
            <Layers className="size-5" />
          </div>
          <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-semibold tracking-tight">
              HR Portal
            </span>
            <span className="text-[11px] font-medium text-muted-foreground">
              {ROLE_LABELS[role]}
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent className="gap-0 px-2 py-3">
        {groups.map((group) => (
          <SidebarGroup key={group.label} className="py-1">
            <SidebarGroupLabel className="px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {group.items.map((item) => {
                  const Icon = NAV_ICONS[item.iconName] ?? LayoutDashboard;

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={activeItem?.href === item.href}
                        tooltip={item.title}
                        className={cn(
                          "data-active:bg-sidebar-primary/10 data-active:font-semibold data-active:text-sidebar-primary",
                          "data-active:[&_svg]:text-sidebar-primary"
                        )}
                      >
                        <Link href={item.href}>
                          <Icon />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarRail />
    </ShadcnSidebar>
  );
}
