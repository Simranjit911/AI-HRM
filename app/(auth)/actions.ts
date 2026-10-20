"use server"

import { AuthError } from "next-auth"
import { signIn, signOut } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { env } from "@/lib/env"
import {
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  acceptInviteSchema,
} from "@/lib/validations/auth"
import {
  createPasswordResetToken,
  consumePasswordResetToken,
} from "@/lib/services/token-service"
import { acceptInvite } from "@/lib/services/invite-service"
import { sendMail } from "@/lib/mail/mailer"

export type ActionState = {
  error?: string | null
  success?: string | null
}

export async function loginAction(
  _prevState: ActionState | undefined,
  formData: FormData
): Promise<ActionState | undefined> {
  const email = formData.get("email")
  const password = formData.get("password")

  const parsed = loginSchema.safeParse({ email, password })
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message || "Enter your email and password.",
    }
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/dashboard",
    })
  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.type) {
        case "CredentialsSignin":
          return { error: "Email or password is incorrect." }
        default:
          return { error: "Could not sign in right now. Try again." }
      }
    }
    // Next.js redirection throws an internal error that must be re-thrown
    throw error
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" })
}

export async function forgotPasswordAction(
  _prevState: ActionState | undefined,
  formData: FormData
): Promise<ActionState> {
  const email = formData.get("email")
  const parsed = forgotPasswordSchema.safeParse({ email })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || "Enter a valid email address.",
    }
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
    })

    if (user && user.isActive) {
      const { rawToken } = await createPasswordResetToken(user.id)
      const resetUrl = `${env.APP_URL}/reset-password?token=${rawToken}`

      await sendMail({
        to: user.email,
        subject: "Reset your HR Portal password",
        text: `Hello ${user.name},\n\nUse the link below to choose a new password:\n${resetUrl}\n\nThis link expires in 24 hours. If you did not request this change, you can ignore this email.`,
      })
    }

    // Always return identical success message to prevent user enumeration
    return {
      success:
        "If an account exists for that email, a password reset link has been sent.",
    }
  } catch (error) {
    console.error("Forgot password error:", error)
    return {
      success:
        "If an account exists for that email, a password reset link has been sent.",
    }
  }
}

export async function resetPasswordAction(
  _prevState: ActionState | undefined,
  formData: FormData
): Promise<ActionState> {
  const token = formData.get("token")
  const password = formData.get("password")
  const confirmPassword = formData.get("confirmPassword")

  const parsed = resetPasswordSchema.safeParse({
    token,
    password,
    confirmPassword,
  })
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message || "Check your password and try again.",
    }
  }

  try {
    await consumePasswordResetToken(parsed.data.token, parsed.data.password)
    return { success: "Password updated. You can now sign in." }
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not reset your password. The link may have expired."
    return { error: message }
  }
}

export async function acceptInviteAction(
  _prevState: ActionState | undefined,
  formData: FormData
): Promise<ActionState> {
  const token = formData.get("token")
  const password = formData.get("password")
  const confirmPassword = formData.get("confirmPassword")

  const parsed = acceptInviteSchema.safeParse({
    token,
    password,
    confirmPassword,
  })
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message || "Check your password and try again.",
    }
  }

  try {
    await acceptInvite({
      token: parsed.data.token,
      password: parsed.data.password,
    })

    return {
      success: "Your account is ready. Sign in with your new password.",
    }
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not activate your account."
    return { error: message }
  }
}
