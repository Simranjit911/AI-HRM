"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import {
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  acceptInviteSchema,
} from "@/lib/validations/auth";
import { createPasswordResetToken, consumePasswordResetToken } from "@/lib/services/token-service";
import { acceptInvite } from "@/lib/services/invite-service";
import { sendMail } from "@/lib/mail/mailer";

export type ActionState = {
  error?: string | null;
  success?: string | null;
};

export async function loginAction(
  _prevState: ActionState | undefined,
  formData: FormData
): Promise<ActionState | undefined> {
  const email = formData.get("email");
  const password = formData.get("password");

  const parsed = loginSchema.safeParse({ email, password });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid input" };
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/dashboard",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.type) {
        case "CredentialsSignin":
          return { error: "Invalid email or password." };
        default:
          return { error: "An unexpected error occurred during sign in." };
      }
    }
    // Next.js redirection throws an internal error that must be re-thrown
    throw error;
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}

export async function forgotPasswordAction(
  _prevState: ActionState | undefined,
  formData: FormData
): Promise<ActionState> {
  const email = formData.get("email");
  const parsed = forgotPasswordSchema.safeParse({ email });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid email" };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
    });

    if (user && user.isActive) {
      const { rawToken } = await createPasswordResetToken(user.id);
      const resetUrl = `${env.APP_URL}/reset-password?token=${rawToken}`;

      await sendMail({
        to: user.email,
        subject: "Password Reset Request",
        text: `Hello ${user.name},\n\nYou requested a password reset. Please click the link below to set a new password:\n${resetUrl}\n\nThis link expires in 24 hours. If you did not request this, you can ignore this email.`,
      });
    }

    // Always return identical success message to prevent user enumeration
    return {
      success:
        "If an active account exists with that email address, a password reset link has been dispatched.",
    };
  } catch (error) {
    console.error("Forgot password error:", error);
    return {
      success:
        "If an active account exists with that email address, a password reset link has been dispatched.",
    };
  }
}

export async function resetPasswordAction(
  _prevState: ActionState | undefined,
  formData: FormData
): Promise<ActionState> {
  const token = formData.get("token");
  const password = formData.get("password");
  const confirmPassword = formData.get("confirmPassword");

  const parsed = resetPasswordSchema.safeParse({ token, password, confirmPassword });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid password input" };
  }

  try {
    await consumePasswordResetToken(parsed.data.token, parsed.data.password);
    return { success: "Password successfully updated! You can now log in." };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to reset password. The link may have expired.";
    return { error: message };
  }
}

export async function acceptInviteAction(
  _prevState: ActionState | undefined,
  formData: FormData
): Promise<ActionState> {
  const token = formData.get("token");
  const password = formData.get("password");
  const confirmPassword = formData.get("confirmPassword");

  const parsed = acceptInviteSchema.safeParse({ token, password, confirmPassword });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid password input" };
  }

  try {
    await acceptInvite({
      token: parsed.data.token,
      password: parsed.data.password,
    });

    return {
      success: "Your account is activated! You may now sign in with your credentials.",
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to accept invite.";
    return { error: message };
  }
}
