import { describe, expect, it, vi } from "vitest"
import {
  isTransientDatabaseError,
  safeDatabaseErrorMessage,
  withReadRetry,
} from "@/lib/db/read-retry"

describe("database read retry policy", () => {
  it("retries a transient connection failure and returns the eventual result", async () => {
    const operation = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("timeout exceeded when trying to connect"))
      .mockResolvedValueOnce("ok")

    await expect(withReadRetry("test-read", operation)).resolves.toBe("ok")
    expect(operation).toHaveBeenCalledTimes(2)
  })

  it("does not retry non-transient failures", async () => {
    const operation = vi.fn<() => Promise<never>>().mockRejectedValue(new Error("invalid query"))

    await expect(withReadRetry("test-read", operation)).rejects.toThrow("invalid query")
    expect(operation).toHaveBeenCalledTimes(1)
  })

  it("identifies connection failures and sanitizes them for users", () => {
    const error = new Error("Can't reach database server at neon.example")

    expect(isTransientDatabaseError(error)).toBe(true)
    expect(safeDatabaseErrorMessage(error)).toBe(
      "The database is temporarily unavailable. Please try again in a moment."
    )
  })
})
