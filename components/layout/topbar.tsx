"use client";

import * as React from "react";
import { UserMenu } from "./user-menu";
import { NotificationBell } from "./notification-bell";
import { ThemeToggle } from "./theme-toggle";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";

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
  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-border/60 bg-background/95 px-4 shadow-xs backdrop-blur md:px-6">
      <div className="flex items-center gap-3">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4 hidden sm:block" />
        <div className="hidden flex-col sm:flex">
          <span className="text-sm font-semibold tracking-tight text-foreground">HR Workspace</span>
          <span className="text-[11px] text-muted-foreground">People operations portal</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <ThemeToggle variant="ghost" size="icon-sm" />
        <NotificationBell initialUnreadCount={unreadCount} />
        <Separator orientation="vertical" className="mx-1 h-4" />
        <UserMenu user={user} />
      </div>
    </header>
  );
}
