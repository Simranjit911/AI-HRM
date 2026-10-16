"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useApp } from "@/context/app-context";

interface NotificationBellProps {
  initialUnreadCount: number;
}

export function NotificationBell({ initialUnreadCount }: NotificationBellProps) {
  const { notifications, fetchNotifications, notificationsLoading } = useApp();
  const unreadCount = notifications ? notifications.unreadCount : initialUnreadCount;

  const handleOpenChange = (open: boolean) => {
    if (open && !notifications) {
      fetchNotifications();
    }
  };

  return (
    <DropdownMenu onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="relative h-9 w-9 rounded-lg p-0 text-muted-foreground hover:text-foreground"
          title="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground px-1">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-72" align="end">
        <DropdownMenuLabel className="flex items-center justify-between text-xs py-2">
          <span className="font-semibold">Notifications</span>
          {unreadCount > 0 ? (
            <span className="text-[10px] font-semibold bg-primary/10 text-primary px-1.5 py-0.5 rounded-full">
              {unreadCount} unread
            </span>
          ) : (
            <span className="text-[10px] text-muted-foreground">All caught up</span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {notificationsLoading && !notifications && (
          <div className="flex items-center justify-center py-4 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5 text-primary" />
            Loading notifications...
          </div>
        )}

        {notifications?.items && notifications.items.length > 0 ? (
          <div className="max-h-56 overflow-y-auto divide-y divide-border/40">
            {notifications.items.slice(0, 3).map((item) => (
              <div key={item.id} className="p-2 text-xs hover:bg-muted/30 transition-colors">
                <p className="font-medium text-foreground truncate">{item.title}</p>
                <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">{item.body}</p>
              </div>
            ))}
          </div>
        ) : null}

        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="cursor-pointer text-xs font-medium justify-center text-primary py-2">
          <Link href="/notifications" className="w-full text-center">
            View all notifications →
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
