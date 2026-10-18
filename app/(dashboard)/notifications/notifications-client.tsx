"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NotificationType } from "@prisma/client";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Bell,
  CheckCheck,
  Calendar,
  Clock,
  FileText,
  Megaphone,
  Shield,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import {
  markNotificationReadAction,
  markAllNotificationsReadAction,
} from "./actions";

interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: Date;
}

export function NotificationsClient({
  notifications,
}: {
  notifications: NotificationItem[];
}) {
  const [items, setItems] = useState(notifications);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  const unreadCount = items.filter((n) => !n.isRead).length;

  const handleMarkRead = async (id: string) => {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    const res = await markNotificationReadAction(id);
    if (!res.success) {
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: false } : n))
      );
      toast.error(res.error);
      return;
    }
    router.refresh();
  };

  const handleMarkAllRead = async () => {
    const previous = items;
    setIsSubmitting(true);
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    const res = await markAllNotificationsReadAction();
    setIsSubmitting(false);

    if (!res.success) {
      setItems(previous);
      toast.error(res.error);
    } else {
      toast.success(res.message);
      router.refresh();
    }
  };

  const getIcon = (type: NotificationType) => {
    switch (type) {
      case NotificationType.LEAVE_APPLIED:
      case NotificationType.LEAVE_DECISION:
        return <Calendar className="size-4 text-primary" />;
      case NotificationType.CORRECTION_DECISION:
        return <Clock className="size-4 text-blue-500" />;
      case NotificationType.DOCUMENT_UPDATED:
        return <FileText className="size-4 text-emerald-500" />;
      case NotificationType.ANNOUNCEMENT:
        return <Megaphone className="size-4 text-amber-500" />;
      case NotificationType.ADMIN_ACTION:
        return <Shield className="size-4 text-purple-500" />;
      case NotificationType.AI_ACTION:
        return <Sparkles className="size-4 text-pink-500" />;
      default:
        return <Bell className="size-4 text-primary" />;
    }
  };

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <PageHeader
        title="Notifications"
        description="Stay up to date with leave application decisions, announcements, and administrative updates."
        pageKey="notifications"
      >
        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleMarkAllRead}
            disabled={isSubmitting}
          >
            <CheckCheck data-icon="inline-start" />
            Mark All as Read ({unreadCount})
          </Button>
        )}
      </PageHeader>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Bell className="size-4 text-primary" />
              Recent Notifications ({items.length})
            </CardTitle>
            {unreadCount > 0 && (
              <Badge variant="secondary">{unreadCount} Unread</Badge>
            )}
          </div>
          <CardDescription>
            High-priority dispatch events and workflow status updates
          </CardDescription>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <CheckCheck />
                </EmptyMedia>
                <EmptyTitle>No notifications yet</EmptyTitle>
                <EmptyDescription>
                  You will be notified when your leave requests are resolved, announcements are
                  published, or records are updated.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="flex flex-col gap-2">
              {items.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start justify-between rounded-lg border p-3.5 transition-colors ${
                    !n.isRead
                      ? "border-primary/20 bg-primary/5"
                      : "bg-card hover:bg-muted/30"
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="mt-0.5 rounded-lg border border-border/60 bg-muted/20 p-2">
                      {getIcon(n.type)}
                    </div>
                    <div className="flex min-w-0 flex-col">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {n.title}
                        </span>
                        {!n.isRead && (
                          <span className="size-1.5 rounded-full bg-primary" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {n.body}
                      </p>
                      <span className="mt-1 text-xs text-muted-foreground/70">
                        {new Date(n.createdAt).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="ml-4 flex shrink-0 items-center gap-1.5">
                    {n.linkUrl && (
                      <Button asChild variant="ghost" size="sm">
                        <Link
                          href={n.linkUrl}
                          onClick={() => {
                            if (!n.isRead) void handleMarkRead(n.id);
                          }}
                        >
                          <ExternalLink data-icon="inline-start" />
                          View
                        </Link>
                      </Button>
                    )}
                    {!n.isRead && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleMarkRead(n.id)}
                      >
                        Mark read
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
