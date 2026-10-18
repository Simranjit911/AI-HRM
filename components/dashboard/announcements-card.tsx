"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ArrowRight, Megaphone } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { markAnnouncementReadAction } from "@/app/(dashboard)/notifications/actions";

export interface DashboardAnnouncement {
  id: string;
  title: string;
  body: string;
  publishedAt: Date | string;
  createdBy: { name: string };
  department: { name: string } | null;
  reads: Array<{ id: string }>;
}

interface AnnouncementsCardProps {
  announcements: DashboardAnnouncement[];
  limit?: number;
  className?: string;
  title?: string;
  description?: string;
}

export function AnnouncementsCard({
  announcements,
  limit = 3,
  className,
  title = "Announcements",
  description = "Company updates and department bulletins",
}: AnnouncementsCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [readingId, setReadingId] = useState<string | null>(null);

  const handleMarkRead = (id: string) => {
    setReadingId(id);
    startTransition(async () => {
      const result = await markAnnouncementReadAction(id);
      if (!result.success) {
        toast.error(result.error);
        setReadingId(null);
        return;
      }
      toast.success("Announcement marked as read");
      setReadingId(null);
      router.refresh();
    });
  };

  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 pb-2">
        <div className="min-w-0">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Megaphone className="size-4 text-primary" aria-hidden="true" />
            {title}
          </CardTitle>
          <CardDescription className="text-xs">{description}</CardDescription>
        </div>
        <Button asChild variant="ghost" size="sm" className="shrink-0">
          <Link href="/announcement">
            View All <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {announcements.length === 0 ? (
          <Empty className="border border-dashed border-border/60 py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Megaphone />
              </EmptyMedia>
              <EmptyTitle>No announcements</EmptyTitle>
              <EmptyDescription>
                Organization updates will appear here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex flex-col gap-2">
            {announcements.slice(0, limit).map((announcement) => {
              const isRead = announcement.reads.length > 0;
              const isReading = isPending && readingId === announcement.id;

              return (
                <article
                  key={announcement.id}
                  className="rounded-lg border border-border/60 bg-muted/20 p-3 transition-colors hover:bg-muted/30"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-medium text-foreground">
                        {announcement.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {announcement.body}
                      </p>
                    </div>
                    {!isRead ? <Badge variant="warning">New</Badge> : null}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-border/50 pt-2 text-[11px] text-muted-foreground">
                    <span className="truncate">
                      {announcement.department?.name
                        ? `${announcement.department.name} · `
                        : ""}
                      {announcement.createdBy.name} ·{" "}
                      {new Date(announcement.publishedAt).toLocaleDateString()}
                    </span>
                    {!isRead ? (
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        className="h-auto shrink-0 p-0 text-xs"
                        onClick={() => handleMarkRead(announcement.id)}
                        disabled={isPending}
                      >
                        {isReading ? (
                          <Spinner data-icon="inline-start" />
                        ) : null}
                        Mark as read
                      </Button>
                    ) : (
                      <span className="shrink-0 font-medium text-muted-foreground/80">
                        Read
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
