import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import {
  listConversations,
  createConversation,
} from "@/lib/services/chat-service";
import { createConversationSchema } from "@/lib/validations/chat";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const conversations = await listConversations(user.id);
    return NextResponse.json({ conversations });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to load conversations";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = createConversationSchema.safeParse(body);
    const title = parsed.success ? parsed.data.title : undefined;

    const conversation = await createConversation(user.id, title);
    return NextResponse.json({ conversation }, { status: 201 });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to create conversation";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
