import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { confirmRequestSchema } from "@/lib/validations/chat";
import { executeConfirmedOperation } from "@/lib/ai/tool-runner";
import { revalidatePath } from "next/cache";

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = confirmRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => i.message).join(", ") },
        { status: 400 }
      );
    }

    const result = await executeConfirmedOperation(
      {
        id: user.id,
        role: user.role,
        name: user.name,
        email: user.email,
      },
      parsed.data.executionId,
      parsed.data.action
    );

    if (!result.success) {
      const status = result.status === "DENIED" ? 403 : 400;
      return NextResponse.json(
        {
          success: false,
          status: result.status,
          toolName: result.toolName,
          error: result.error || "Failed to execute confirmed operation.",
        },
        { status }
      );
    }

    if (result.status === "SUCCESS") {
      revalidatePath("/dashboard");
      revalidatePath("/leave");
      revalidatePath("/leaves");
      revalidatePath("/approvals");
      revalidatePath("/leaves/approvals");
      revalidatePath("/notifications");
    }

    return NextResponse.json({
      success: true,
      status: result.status,
      toolName: result.toolName,
      output: result.output,
    });
  } catch (error: unknown) {
    const rawMsg = error instanceof Error ? error.message : "Confirmation execution error";
    const isForbidden = rawMsg.toLowerCase().includes("forbidden");
    const isConflict = rawMsg.toLowerCase().includes("conflict");
    const isNotFound = rawMsg.toLowerCase().includes("not found");

    if (isForbidden) {
      return NextResponse.json(
        { success: false, error: "You do not have permission to confirm this operation." },
        { status: 403 }
      );
    }
    if (isConflict) {
      return NextResponse.json(
        { success: false, error: "This operation has already been resolved and cannot be confirmed again." },
        { status: 409 }
      );
    }
    if (isNotFound) {
      return NextResponse.json(
        { success: false, error: "Confirmation request not found." },
        { status: 404 }
      );
    }

    console.error("[Confirm API Error]", error);
    return NextResponse.json(
      { success: false, error: "Failed to execute confirmed operation. Please try again." },
      { status: 500 }
    );
  }
}
