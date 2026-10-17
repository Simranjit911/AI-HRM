import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { getSessionUser } from "@/lib/auth/session";
import { retryIndexing } from "@/lib/ai/indexing-service";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== Role.SYSTEM_ADMIN) {
      return NextResponse.json(
        { error: "Forbidden: Only system administrators can retry indexing" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const result = await retryIndexing(user, id);

    return NextResponse.json({
      success: true,
      documentId: id,
      chunksCount: result.chunksCount,
      message: `Document reindexed successfully with ${result.chunksCount} chunks`,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to reindex document";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
