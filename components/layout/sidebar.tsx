"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Role } from "@prisma/client";
import { NAV_GROUPS, findActiveNav } from "./nav-items";
import { NavIcon } from "./nav-icon";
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
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronRight, Layers } from "lucide-react";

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
  const activeMatch = findActiveNav(role, pathname);

  return (
    <ShadcnSidebar collapsible="icon" className="border-r border-sidebar-border/60">
      <SidebarHeader className="border-b border-sidebar-border/60 p-3">
        <Link
          href="/dashboard"
          className="group/brand flex items-center gap-3 rounded-lg px-1.5 py-1.5 transition-colors hover:bg-sidebar-accent/60"
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sidebar-primary/25 via-sidebar-primary/10 to-transparent text-sidebar-primary shadow-xs ring-1 ring-sidebar-primary/20 transition-transform duration-200 group-hover/brand:scale-105">
            <Layers className="size-[18px]" />
          </div>
          <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-semibold tracking-tight">
              HR Portal
            </span>
            <span className="truncate text-[11px] font-medium text-sidebar-foreground/50">
              {ROLE_LABELS[role]}
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent className="gap-0 px-2 py-3">
        {groups.map((group) => (
          <SidebarGroup key={group.label} className="py-1">
            <SidebarGroupLabel className="h-7 px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/40">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {group.items.map((item) => {
                  const hasSubItems = Boolean(item.items && item.items.length > 0);
                  const isItemActive = activeMatch?.item.href === item.href;

                  if (hasSubItems) {
                    return (
                      <Collapsible
                        key={item.href}
                        asChild
                        defaultOpen={isItemActive}
                        className="group/collapsible"
                      >
                        <SidebarMenuItem>
                          <CollapsibleTrigger asChild>
                            <SidebarMenuButton
                              tooltip={item.title}
                              isActive={isItemActive}
                              className={cn(
                                "relative text-sidebar-foreground/75 transition-colors",
                                "hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
                                "data-active:bg-sidebar-primary/10 data-active:font-semibold data-active:text-sidebar-primary data-active:shadow-xs",
                                "data-active:[&_svg]:text-sidebar-primary"
                              )}
                            >
                              <NavIcon name={item.iconName} />
                              <span>{item.title}</span>
                              <ChevronRight className="ml-auto size-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 group-data-[collapsible=icon]:hidden" />
                            </SidebarMenuButton>
                          </CollapsibleTrigger>
                          <CollapsibleContent className="group-data-[collapsible=icon]:hidden">
                            <SidebarMenuSub className="my-0.5 ml-4 mr-0 border-l border-sidebar-border/60 pl-2">
                              {item.items!.map((subItem) => {
                                const isSubActive =
                                  activeMatch?.subItem?.href === subItem.href ||
                                  (!activeMatch?.subItem && isItemActive && subItem.href === item.href);

                                return (
                                  <SidebarMenuSubItem key={subItem.href}>
                                    <SidebarMenuSubButton
                                      asChild
                                      isActive={isSubActive}
                                      className="text-xs transition-colors hover:text-sidebar-foreground data-active:font-semibold data-active:text-sidebar-primary"
                                    >
                                      <Link href={subItem.href}>
                                        <span>{subItem.title}</span>
                                      </Link>
                                    </SidebarMenuSubButton>
                                  </SidebarMenuSubItem>
                                );
                              })}
                            </SidebarMenuSub>
                          </CollapsibleContent>
                        </SidebarMenuItem>
                      </Collapsible>
                    );
                  }

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={isItemActive}
                        tooltip={item.title}
                        className={cn(
                          "relative text-sidebar-foreground/75 transition-colors",
                          "hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
                          "data-active:bg-sidebar-primary/10 data-active:font-semibold data-active:text-sidebar-primary data-active:shadow-xs",
                          "data-active:[&_svg]:text-sidebar-primary",
                          "before:absolute before:left-0 before:top-1/2 before:h-4 before:w-[3px] before:-translate-y-1/2 before:rounded-full before:bg-sidebar-primary before:opacity-0 before:transition-opacity",
                          "data-active:before:opacity-100"
                        )}
                      >
                        <Link href={item.href}>
                          <NavIcon name={item.iconName} />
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
