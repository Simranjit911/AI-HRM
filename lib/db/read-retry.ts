import "server-only"

const MAX_READ_RETRIES = 2
const RETRY_DELAYS_MS = [100, 250]

export function isTransientDatabaseError(error: unknown): boolean {
  const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase()
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code?: unknown }).code).toLowerCase()
      : ""
  return [
    "timeout exceeded when trying to connect",
    "connection terminated due to connection timeout",
    "connection terminated unexpectedly",
    "can't reach database server",
    "connection refused",
    "econnreset",
    "etimedout",
    "p1001",
    "p1002",
  ].some((pattern) => message.includes(pattern) || code.includes(pattern))
}

export function safeDatabaseErrorMessage(error: unknown): string {
  if (isTransientDatabaseError(error)) {
    return "The database is temporarily unavailable. Please try again in a moment."
  }
  if (typeof error === "string") {
    return error
  }
  return error instanceof Error ? error.message : "Database operation failed"
}

export async function withReadRetry<T>(
  label: string,
  operation: () => Promise<T>
): Promise<T> {
  const startedAt = Date.now()

  for (let attempt = 0; ; attempt++) {
    try {
      const result = await operation()
      const durationMs = Date.now() - startedAt
      if (durationMs >= 1000) {
        console.info(`[db-read] ${label} completed in ${durationMs}ms`)
      }
      return result
    } catch (error) {
      if (!isTransientDatabaseError(error) || attempt >= MAX_READ_RETRIES) {
        console.error(`[db-read] ${label} failed after ${attempt + 1} attempt(s)`)
        throw error
      }

      console.warn(`[db-read] ${label} transient failure; retry ${attempt + 1}/${MAX_READ_RETRIES}`)
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]))
    }
  }
}
