"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Role } from "@prisma/client";
import { NAV_GROUPS, NavItem, findActiveNavItem } from "./nav-items";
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
  SidebarRail,
} from "@/components/ui/sidebar";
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
  Layers,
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

interface SidebarProps {
  role: Role;
}

export function Sidebar({ role }: SidebarProps) {
  const pathname = usePathname();
  const groups = NAV_GROUPS[role] || [];
  const activeItem = findActiveNavItem(role, pathname);

  return (
    <ShadcnSidebar collapsible="icon" className="border-r border-border/60">
      <SidebarHeader className="border-b border-border/60 p-3">
        <Link
          href="/dashboard"
          className="flex items-center gap-3 px-1 py-1.5 transition-opacity hover:opacity-90"
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
            <Layers className="size-5" />
          </div>
          <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-semibold tracking-tight">HR Portal</span>
            <span className="text-[11px] font-medium text-muted-foreground">Management Suite</span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent className="px-2 py-3">
        {groups.map((group) => (
          <SidebarGroup key={group.label} className="py-1">
            <SidebarGroupLabel className="px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const Icon = NAV_ICONS[item.iconName] ?? LayoutDashboard;

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={activeItem?.href === item.href}
                        tooltip={item.title}
                        className="h-9 px-2.5"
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
