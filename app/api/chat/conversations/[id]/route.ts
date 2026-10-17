import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import {
  getConversation,
  deleteConversation,
} from "@/lib/services/chat-service";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const conversation = await getConversation(user.id, id);
    return NextResponse.json({ conversation });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to load conversation";
    const status = msg.toLowerCase().includes("forbidden") ? 403 : msg.toLowerCase().includes("not found") ? 404 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    await deleteConversation(user.id, id);
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to delete conversation";
    const status = msg.toLowerCase().includes("forbidden") ? 403 : msg.toLowerCase().includes("not found") ? 404 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
