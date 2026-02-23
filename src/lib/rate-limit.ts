// ── In-memory sliding window rate limiter ──
// Note: In Workers runtime, each isolate has its own memory.
// Rate limiting is per-isolate (acceptable for single-user app).
// setInterval is NOT used — cleanup is lazy on access.

interface RateLimitState {
  count: number;
  resetAt: number;
}

interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetMs: number;
}

const store = new Map<string, RateLimitState>();

export function checkRateLimit(key: string, config: RateLimitConfig): RateLimitResult {
  const now = Date.now();

  // Lazy cleanup: remove expired entries on access
  const existing = store.get(key);
  if (existing && existing.resetAt < now) {
    store.delete(key);
  }

  const current = store.get(key);

  // Window expired or no state — fresh start
  if (!current) {
    const newState: RateLimitState = {
      count: 1,
      resetAt: now + config.windowMs,
    };
    store.set(key, newState);
    return { allowed: true, remaining: config.maxRequests - 1, resetMs: config.windowMs };
  }

  // Within window
  if (current.count >= config.maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetMs: current.resetAt - now,
    };
  }

  // Increment (immutable update)
  const updated: RateLimitState = {
    count: current.count + 1,
    resetAt: current.resetAt,
  };
  store.set(key, updated);

  return {
    allowed: true,
    remaining: config.maxRequests - updated.count,
    resetMs: current.resetAt - now,
  };
}
