import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", timestamp: new Date().toISOString() });
  } catch (error: unknown) {
    console.error("Healthcheck failed:", error);
    const message = error instanceof Error ? error.message : "Database unreachable";
    return NextResponse.json(
      { status: "error", message },
      { status: 500 }
    );
  }
}
