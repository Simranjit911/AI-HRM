import "server-only";

/**
 * In-memory sliding-window rate limiter per user.
 * 
 * NOTE: This implementation is process-local and does not share state across multiple
 * cluster instances. In a distributed multi-pod environment, replace or back this with
 * Redis / ioredis using the provided REDIS_URL configuration.
 */

interface RateLimitEntry {
  timestamps: number[];
}

const userRequestStore = new Map<string, RateLimitEntry>();

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  resetInSeconds: number;
}

export interface RateLimitConfig {
  maxRequests?: number;
  windowSeconds?: number;
}

const DEFAULT_MAX_REQUESTS = 20; // 20 requests
const DEFAULT_WINDOW_SECONDS = 60; // per 1 minute window

/**
 * Checks and increments the sliding-window rate limit for a given user.
 */
export function checkRateLimit(
  userId: string,
  config: RateLimitConfig = {}
): RateLimitResult {
  const maxRequests = config.maxRequests ?? DEFAULT_MAX_REQUESTS;
  const windowSeconds = config.windowSeconds ?? DEFAULT_WINDOW_SECONDS;
  const windowMs = windowSeconds * 1000;
  const now = Date.now();
  const threshold = now - windowMs;

  let entry = userRequestStore.get(userId);
  if (!entry) {
    entry = { timestamps: [] };
    userRequestStore.set(userId, entry);
  }

  // Filter timestamps within current sliding window
  entry.timestamps = entry.timestamps.filter((ts) => ts > threshold);

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0];
    const resetInSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));

    return {
      success: false,
      limit: maxRequests,
      remaining: 0,
      resetInSeconds,
    };
  }

  // Record current request timestamp
  entry.timestamps.push(now);

  const resetInSeconds = Math.max(
    1,
    Math.ceil((entry.timestamps[0] + windowMs - now) / 1000)
  );

  return {
    success: true,
    limit: maxRequests,
    remaining: maxRequests - entry.timestamps.length,
    resetInSeconds,
  };
}

/**
 * Resets the rate limit window for a specific user. Intended for testing and admin overrides.
 */
export function resetRateLimit(userId: string): void {
  userRequestStore.delete(userId);
}

/**
 * Clears all rate limit records. Intended for test suites.
 */
export function clearAllRateLimits(): void {
  userRequestStore.clear();
}
