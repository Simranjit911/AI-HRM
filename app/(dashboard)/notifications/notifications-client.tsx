"use client";

import { useState } from "react";
import Link from "next/link";
import { NotificationType } from "@prisma/client";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

  const unreadCount = items.filter((n) => !n.isRead).length;

  const handleMarkRead = async (id: string) => {
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    await markNotificationReadAction(id);
  };

  const handleMarkAllRead = async () => {
    setIsSubmitting(true);
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    const res = await markAllNotificationsReadAction();
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message);
    }
  };

  const getIcon = (type: NotificationType) => {
    switch (type) {
      case NotificationType.LEAVE_APPLIED:
      case NotificationType.LEAVE_DECISION:
        return <Calendar className="h-4 w-4 text-primary" />;
      case NotificationType.CORRECTION_DECISION:
        return <Clock className="h-4 w-4 text-blue-500" />;
      case NotificationType.DOCUMENT_UPDATED:
        return <FileText className="h-4 w-4 text-emerald-500" />;
      case NotificationType.ANNOUNCEMENT:
        return <Megaphone className="h-4 w-4 text-amber-500" />;
      case NotificationType.ADMIN_ACTION:
        return <Shield className="h-4 w-4 text-purple-500" />;
      case NotificationType.AI_ACTION:
        return <Sparkles className="h-4 w-4 text-pink-500" />;
      default:
        return <Bell className="h-4 w-4 text-primary" />;
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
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
            className="gap-1.5 h-8 text-xs"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark All as Read ({unreadCount})
          </Button>
        )}
      </PageHeader>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary" />
              Recent Notifications ({items.length})
            </CardTitle>
            {unreadCount > 0 && (
              <Badge variant="secondary" className="text-xs">
                {unreadCount} Unread
              </Badge>
            )}
          </div>
          <CardDescription>
            High-priority dispatch events and workflow status updates
          </CardDescription>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center border rounded-lg border-dashed">
              <CheckCheck className="h-10 w-10 text-muted-foreground/40 mb-3" />
              <h3 className="text-sm font-semibold text-foreground">No notifications yet</h3>
              <p className="text-xs text-muted-foreground max-w-sm mt-1">
                You will be notified when your leave requests are resolved, announcements are published, or records are updated.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start justify-between p-3.5 rounded-lg border transition-colors ${
                    !n.isRead
                      ? "bg-primary/5 border-primary/20"
                      : "bg-card hover:bg-muted/30"
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="p-2 rounded-lg bg-muted/50 mt-0.5">
                      {getIcon(n.type)}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-foreground">
                          {n.title}
                        </span>
                        {!n.isRead && (
                          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                        {n.body}
                      </p>
                      <span className="text-[10px] text-muted-foreground/70 mt-1">
                        {new Date(n.createdAt).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 ml-4">
                    {n.linkUrl && (
                      <Button asChild variant="ghost" size="sm" className="h-7 text-xs gap-1">
                        <Link href={n.linkUrl}>
                          <ExternalLink className="h-3 w-3" />
                          View
                        </Link>
                      </Button>
                    )}
                    {!n.isRead && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleMarkRead(n.id)}
                        className="h-7 text-xs"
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
