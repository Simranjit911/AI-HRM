import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import {
  listNotifications,
  getUnreadCount,
} from "@/lib/services/notification-service";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [items, unreadCount] = await Promise.all([
      listNotifications(user.id, 15),
      getUnreadCount(user.id),
    ]);

    return NextResponse.json({
      items,
      unreadCount,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load notifications";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
