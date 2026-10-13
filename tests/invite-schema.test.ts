import { describe, it, expect } from "vitest";
import { acceptInviteSchema } from "@/lib/validations/auth";

describe("Invite Acceptance Security", () => {
  it("acceptInviteSchema strictly strips or ignores any injected client role", () => {
    const inputWithInjectedRole = {
      token: "valid-secure-random-token-1234567890",
      password: "StrongPassword123!",
      confirmPassword: "StrongPassword123!",
      role: "SYSTEM_ADMIN",
    };

    const parsed = acceptInviteSchema.parse(inputWithInjectedRole);

    // The parsed data must NOT contain role — client can never dictate their own role
    expect(parsed).not.toHaveProperty("role");
    expect("role" in parsed).toBe(false);
  });

  it("fails if passwords do not match", () => {
    const mismatched = {
      token: "some-token",
      password: "Password1!",
      confirmPassword: "Password2!",
    };

    const result = acceptInviteSchema.safeParse(mismatched);
    expect(result.success).toBe(false);
  });
});
