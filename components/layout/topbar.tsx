"use client";

import { usePathname } from "next/navigation";
import { Role } from "@prisma/client";
import { UserMenu } from "./user-menu";
import { NotificationBell } from "./notification-bell";
import { ThemeToggle } from "./theme-toggle";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { findActiveNav } from "./nav-items";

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
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between gap-4 border-b border-border/60 bg-background/80 px-4 backdrop-blur md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="h-5" />
        <div className="flex min-w-0 items-center gap-2 text-sm">
          {active ? (
            <>
              <span className="hidden shrink-0 text-muted-foreground md:inline">
                {active.groupLabel}
              </span>
              <span className="hidden shrink-0 text-muted-foreground/50 md:inline">
                /
              </span>
            </>
          ) : null}
          <span className="truncate font-semibold tracking-tight">
            {active?.item.title ?? "HR Portal"}
          </span>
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
