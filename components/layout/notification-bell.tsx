"use client"

import * as React from "react"
import Link from "next/link"
import { Bell, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useApp } from "@/context/app-context"
import { markNotificationReadAction } from "@/app/(dashboard)/notifications/actions"

interface NotificationBellProps {
  initialUnreadCount: number
}

interface BellNotificationItem {
  id: string
  title: string
  body: string
  linkUrl: string | null
  isRead: boolean
}

export function NotificationBell({
  initialUnreadCount,
}: NotificationBellProps) {
  const {
    notifications,
    notificationsError,
    fetchNotifications,
    notificationsLoading,
    setUnreadCountOptimistic,
  } = useApp()
  const unreadCount = notifications
    ? notifications.unreadCount
    : initialUnreadCount

  const handleOpenChange = (open: boolean) => {
    if (open) {
      void fetchNotifications()
    }
  }

  const handleItemClick = (item: BellNotificationItem) => {
    if (item.isRead) return
    setUnreadCountOptimistic(Math.max(0, unreadCount - 1))
    void markNotificationReadAction(item.id)
  }

  const items = (notifications?.items ?? []) as BellNotificationItem[]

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
            <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-80" align="end">
        <DropdownMenuLabel className="flex items-center justify-between py-2 text-xs">
          <span className="font-semibold">Notifications</span>
          {unreadCount > 0 ? (
            <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
              {unreadCount} unread
            </span>
          ) : (
            <span className="text-[10px] text-muted-foreground">No unread</span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {notificationsLoading && !notifications && (
          <div className="flex items-center justify-center py-4 text-xs text-muted-foreground">
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin text-primary" />
            Loading notifications...
          </div>
        )}

        {notificationsError && !notificationsLoading && (
          <div className="px-3 py-4 text-center text-xs text-muted-foreground">
            Could not load notifications. Try again shortly.
          </div>
        )}

        {!notificationsLoading && items.length === 0 && !notificationsError && (
          <div className="px-3 py-4 text-center text-xs text-muted-foreground">
            No notifications yet.
          </div>
        )}

        {items.length > 0 ? (
          <div className="max-h-72 divide-y divide-border/40 overflow-y-auto">
            {items.slice(0, 5).map((item) => (
              <DropdownMenuItem key={item.id} asChild className="p-0">
                <Link
                  href={item.linkUrl || "/notifications"}
                  onClick={() => handleItemClick(item)}
                  className="flex w-full items-start gap-2 px-3 py-2.5 text-xs transition-colors hover:bg-muted/30"
                >
                  <span
                    className={`mt-1.5 size-1.5 shrink-0 rounded-full ${
                      item.isRead ? "bg-transparent" : "bg-primary"
                    }`}
                  />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium text-foreground">
                      {item.title}
                    </span>
                    <span className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                      {item.body}
                    </span>
                  </span>
                </Link>
              </DropdownMenuItem>
            ))}
          </div>
        ) : null}

        <DropdownMenuSeparator />
        <DropdownMenuItem
          asChild
          className="cursor-pointer justify-center py-2 text-xs font-medium text-primary"
        >
          <Link href="/notifications" className="w-full text-center">
            View all notifications
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
