import crypto from "crypto"
import { prisma } from "@/lib/prisma"
import { hashPassword } from "@/lib/auth/password"
import { recordAudit } from "./audit-service"

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex")
}

export function generateToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString("hex")
  const tokenHash = hashToken(rawToken)
  return { rawToken, tokenHash }
}

export async function createPasswordResetToken(userId: string) {
  const { rawToken, tokenHash } = generateToken()
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours

  await prisma.passwordResetToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
  })

  return { rawToken, expiresAt }
}

export async function consumePasswordResetToken(
  rawToken: string,
  newPasswordPlain: string
) {
  const tokenHash = hashToken(rawToken)

  const tokenRecord = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  })

  if (!tokenRecord) {
    throw new Error("This password reset link is invalid or has expired.")
  }

  if (tokenRecord.usedAt !== null) {
    throw new Error("This password reset link has already been used.")
  }

  if (tokenRecord.expiresAt < new Date()) {
    throw new Error("This password reset link has expired.")
  }

  // Compute password hash BEFORE entering transaction to avoid holding DB connections
  const passwordHash = await hashPassword(newPasswordPlain)

  // Fast atomic batch updates
  await prisma.$transaction(
    [
      prisma.user.update({
        where: { id: tokenRecord.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: tokenRecord.id },
        data: { usedAt: new Date() },
      }),
    ],
    {
      maxWait: 15000,
      timeout: 30000,
    }
  )

  await recordAudit({
    actorUserId: tokenRecord.userId,
    action: "user.password_reset",
    resourceType: "User",
    resourceId: tokenRecord.userId,
  })

  return { success: true, userId: tokenRecord.userId }
}
