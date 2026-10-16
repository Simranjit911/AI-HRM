import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getDownloadUrl } from "@/lib/services/document-service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required to download documents" },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json(
        { error: "Missing document ID" },
        { status: 400 }
      );
    }

    const presignedUrl = await getDownloadUrl(user, id);

    // Redirect to the short-lived S3 presigned URL
    return NextResponse.redirect(presignedUrl, 307);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to download document";
    const status = message.includes("Forbidden") ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
