import { describe, it, expect } from "vitest";
import { generateToken, hashToken } from "@/lib/services/token-service";
import { resetPasswordSchema } from "@/lib/validations/auth";

describe("Token and Password Security", () => {
  it("generates 32-byte hex tokens with sha-256 hash", () => {
    const { rawToken, tokenHash } = generateToken();
    expect(rawToken).toHaveLength(64);
    expect(tokenHash).toHaveLength(64);
    expect(hashToken(rawToken)).toBe(tokenHash);
  });

  it("produces deterministic sha256 hashes", () => {
    const raw = "sample-token-string";
    const h1 = hashToken(raw);
    const h2 = hashToken(raw);
    expect(h1).toBe(h2);
  });

  it("validates reset password schema enforcing complexity and confirmation", () => {
    const valid = resetPasswordSchema.safeParse({
      token: "valid-token",
      password: "StrongPassword123!",
      confirmPassword: "StrongPassword123!",
    });
    expect(valid.success).toBe(true);

    const mismatch = resetPasswordSchema.safeParse({
      token: "valid-token",
      password: "StrongPassword123!",
      confirmPassword: "DifferentPassword123!",
    });
    expect(mismatch.success).toBe(false);

    const tooShort = resetPasswordSchema.safeParse({
      token: "valid-token",
      password: "short",
      confirmPassword: "short",
    });
    expect(tooShort.success).toBe(false);
  });
});
