/**
 * [SEC-001] In-memory rate limiter for /api/v1/* endpoints.
 * Uses a sliding-window counter keyed by API key prefix or IP.
 * For production, replace with Redis (Upstash) for multi-instance support.
 */

interface RateLimitEntry {
  count: number;
  windowStart: number;
}

const store = new Map<string, RateLimitEntry>();

// Cleanup old entries every 5 minutes to prevent memory leaks
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (now - entry.windowStart > 60_000) {
      store.delete(key);
    }
  }
}, 5 * 60_000);

/**
 * Check rate limit for a given identifier.
 * @param identifier  API key prefix or IP address
 * @param limit       Max requests per window
 * @param windowMs    Window size in milliseconds (default: 60s)
 * @returns { allowed: boolean, remaining: number, resetAt: number }
 */
export function checkRateLimit(
  identifier: string,
  limit: number,
  windowMs = 60_000,
): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const entry = store.get(identifier);

  if (!entry || now - entry.windowStart > windowMs) {
    // New window
    store.set(identifier, { count: 1, windowStart: now });
    return { allowed: true, remaining: limit - 1, resetAt: now + windowMs };
  }

  entry.count += 1;
  const remaining = Math.max(0, limit - entry.count);
  const resetAt = entry.windowStart + windowMs;

  return { allowed: entry.count <= limit, remaining, resetAt };
}

/** Build Rate-Limit response headers */
export function rateLimitHeaders(remaining: number, resetAt: number, limit: number) {
  return {
    'X-RateLimit-Limit': String(limit),
    'X-RateLimit-Remaining': String(remaining),
    'X-RateLimit-Reset': String(Math.ceil(resetAt / 1000)),
  };
}
