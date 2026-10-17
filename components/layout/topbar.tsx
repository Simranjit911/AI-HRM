"use client";

import { usePathname } from "next/navigation";
import { Role } from "@prisma/client";
import { UserMenu } from "./user-menu";
import { NotificationBell } from "./notification-bell";
import { ThemeToggle } from "./theme-toggle";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { findActiveNav } from "./nav-items";
import { NavIcon } from "./nav-icon";

interface TopbarProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  unreadCount?: number;
}

export function Topbar({ user, unreadCount = 0 }: TopbarProps) {
  const pathname = usePathname();
  const active = findActiveNav(user.role as Role, pathname);

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between gap-4 border-b border-border/60 bg-background/80 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60 md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="h-5" />
        <div className="flex min-w-0 items-center gap-2.5">
          {active ? (
            <div className="hidden size-8 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/40 text-muted-foreground sm:flex">
              <NavIcon name={active.item.iconName} className="size-4" />
            </div>
          ) : null}
          <div className="flex min-w-0 flex-col justify-center">
            {active ? (
              <span className="hidden text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground/60 md:block">
                {active.groupLabel}
              </span>
            ) : null}
            <span className="truncate text-sm font-semibold leading-tight tracking-tight">
              {active?.item.title ?? "HR Portal"}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <ThemeToggle variant="ghost" size="icon-sm" />
        <NotificationBell initialUnreadCount={unreadCount} />
        <Separator orientation="vertical" className="mx-1.5 h-5" />
        <UserMenu user={user} />
      </div>
    </header>
  );
}
