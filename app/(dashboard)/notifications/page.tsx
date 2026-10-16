import { assertAuth } from "@/lib/auth/session";
import { listNotifications } from "@/lib/services/notification-service";
import { NotificationsClient } from "./notifications-client";

export default async function NotificationsPage() {
  const actor = await assertAuth();
  const notifications = await listNotifications(actor.id, 50);

  return <NotificationsClient notifications={notifications as any} />;
}
