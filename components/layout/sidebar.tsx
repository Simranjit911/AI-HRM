"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Role } from "@prisma/client";
import { NAV_GROUPS, findActiveNav } from "./nav-items";
import { ROLE_LABELS } from "@/lib/authorization/rbac";
import { NavIcon } from "./nav-icon";
import { UserMenu } from "./user-menu";
import { cn } from "@/lib/utils";
import {
  Sidebar as ShadcnSidebar,
  SidebarContent,
  SidebarFooter,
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
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronRight, Layers } from "lucide-react";

interface SidebarProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
}

export function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();
  const [expandedItems, setExpandedItems] = React.useState<string[]>([]);
  const groups = NAV_GROUPS[user.role] || [];
  const activeMatch = findActiveNav(user.role, pathname);

  const closeMobileSidebar = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  const setItemOpen = (href: string, open: boolean) => {
    setExpandedItems((current) =>
      open
        ? current.includes(href)
          ? current
          : [...current, href]
        : current.filter((item) => item !== href)
    );
  };

  return (
    <ShadcnSidebar
      collapsible="icon"
      className="border-r border-sidebar-border/70"
    >
      <SidebarHeader className="border-b border-sidebar-border/70 p-3">
        <Link
          href="/dashboard"
          className="group/brand flex items-center gap-2.5 rounded-lg px-1 py-1 transition-colors hover:bg-sidebar-accent/60 focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-hidden"
          aria-label="HR Portal dashboard"
        >
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
            <Layers className="size-4" />
          </div>
          <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <span className="truncate text-[13px] font-semibold leading-tight tracking-tight">
              HR Portal
            </span>
            <span className="truncate text-[10px] font-medium uppercase tracking-[0.12em] text-sidebar-foreground/45">
              {ROLE_LABELS[user.role]}
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent className="gap-0 py-2">
        {groups.map((group) => (
          <SidebarGroup key={group.label} className="px-2.5 py-1">
            <SidebarGroupLabel className="h-7 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-sidebar-foreground/40">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {group.items.map((item) => {
                  const hasSubItems = Boolean(item.items && item.items.length > 0);
                  const isItemActive = activeMatch?.item.href === item.href;

                  if (hasSubItems) {
                    const isOpen =
                      isItemActive || expandedItems.includes(item.href);

                    return (
                      <Collapsible
                        key={item.href}
                        asChild
                        open={isOpen}
                        onOpenChange={(open) => setItemOpen(item.href, open)}
                        className="group/collapsible"
                      >
                        <SidebarMenuItem>
                          <CollapsibleTrigger asChild>
                            <SidebarMenuButton
                              tooltip={item.title}
                              isActive={isItemActive}
                              className={cn(
                                "relative h-8 text-[13px] text-sidebar-foreground/75 transition-colors",
                                "hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
                                "data-active:bg-sidebar-primary data-active:font-semibold data-active:text-sidebar-primary-foreground data-active:shadow-sm",
                                "data-active:hover:bg-sidebar-primary/90 data-active:hover:text-sidebar-primary-foreground",
                                "data-active:[&_svg]:text-sidebar-primary-foreground",
                                "before:absolute before:left-1.5 before:top-1/2 before:h-4 before:w-[3px] before:-translate-y-1/2 before:rounded-full before:bg-sidebar-primary-foreground/80 before:opacity-0 before:transition-opacity",
                                "data-active:before:opacity-100"
                              )}
                            >
                              <NavIcon name={item.iconName} />
                              <span>{item.title}</span>
                              <ChevronRight className="ml-auto size-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 group-data-[collapsible=icon]:hidden" />
                            </SidebarMenuButton>
                          </CollapsibleTrigger>
                          <CollapsibleContent className="group-data-[collapsible=icon]:hidden">
                            <SidebarMenuSub className="my-1 ml-4 mr-0 border-l border-sidebar-border/70 pl-2">
                              {item.items!.map((subItem) => {
                                const isSubActive =
                                  activeMatch?.subItem?.href === subItem.href ||
                                  (!activeMatch?.subItem &&
                                    isItemActive &&
                                    subItem.href === item.href);

                                return (
                                  <SidebarMenuSubItem key={subItem.href}>
                                    <SidebarMenuSubButton
                                      asChild
                                      isActive={isSubActive}
                                      className="h-7 text-xs text-sidebar-foreground/65 transition-colors hover:text-sidebar-foreground data-active:bg-sidebar-primary/10 data-active:font-semibold data-active:text-sidebar-primary data-active:hover:bg-sidebar-primary/15 data-active:hover:text-sidebar-primary"
                                    >
                                      <Link
                                        href={subItem.href}
                                        onClick={closeMobileSidebar}
                                        aria-current={
                                          isSubActive ? "page" : undefined
                                        }
                                      >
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
                          "relative h-8 text-[13px] text-sidebar-foreground/75 transition-colors",
                          "hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
                          "data-active:bg-sidebar-primary data-active:font-semibold data-active:text-sidebar-primary-foreground data-active:shadow-sm",
                          "data-active:hover:bg-sidebar-primary/90 data-active:hover:text-sidebar-primary-foreground",
                          "data-active:[&_svg]:text-sidebar-primary-foreground",
                          "before:absolute before:left-1.5 before:top-1/2 before:h-4 before:w-[3px] before:-translate-y-1/2 before:rounded-full before:bg-sidebar-primary-foreground/80 before:opacity-0 before:transition-opacity",
                          "data-active:before:opacity-100"
                        )}
                      >
                        <Link
                          href={item.href}
                          onClick={closeMobileSidebar}
                          aria-current={
                            isItemActive && !hasSubItems ? "page" : undefined
                          }
                        >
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

      <SidebarFooter className="border-t border-sidebar-border/70 p-2.5">
        <UserMenu user={user} />
      </SidebarFooter>

      <SidebarRail />
    </ShadcnSidebar>
  );
}
