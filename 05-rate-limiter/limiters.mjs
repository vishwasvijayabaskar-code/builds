// Four classic rate-limiting strategies over a pluggable store.
// Each limiter: `async check(key) -> { allowed, limit, remaining, resetMs, retryAfterMs }`.
//
//   resetMs      = ms until the limit fully refreshes
//   retryAfterMs = ms the client should wait before retrying (0 when allowed)

export class FixedWindow {
  // Simple counter per fixed time bucket. Cheap, but allows up to 2x burst at
  // the boundary between two windows.
  constructor(store, { limit, windowMs, prefix = "fw" }) {
    Object.assign(this, { store, limit, windowMs, prefix });
  }
  async check(key) {
    const now = Date.now();
    const bucket = Math.floor(now / this.windowMs);
    const k = `${this.prefix}:${key}:${bucket}`;
    const count = await this.store.incr(k, this.windowMs);
    const allowed = count <= this.limit;
    const resetMs = (bucket + 1) * this.windowMs - now;
    return {
      allowed,
      limit: this.limit,
      remaining: Math.max(0, this.limit - count),
      resetMs,
      retryAfterMs: allowed ? 0 : resetMs,
    };
  }
}

export class SlidingWindowLog {
  // Exact: stores a timestamp per request, prunes those older than the window.
  // Most accurate, highest memory (O(requests) per key).
  constructor(store, { limit, windowMs, prefix = "swl" }) {
    Object.assign(this, { store, limit, windowMs, prefix });
  }
  async check(key) {
    const now = Date.now();
    const k = `${this.prefix}:${key}`;
    const count = await this.store.pushTimestamp(k, now, now - this.windowMs, this.windowMs);
    const allowed = count <= this.limit;
    return {
      allowed,
      limit: this.limit,
      remaining: Math.max(0, this.limit - count),
      resetMs: this.windowMs,
      retryAfterMs: allowed ? 0 : Math.ceil(this.windowMs / this.limit),
    };
  }
}

export class SlidingWindowCounter {
  // Approximation: weights the previous window's count by how much it still
  // overlaps "now". O(1) memory, smooths the fixed-window boundary burst.
  constructor(store, { limit, windowMs, prefix = "swc" }) {
    Object.assign(this, { store, limit, windowMs, prefix });
  }
  async check(key) {
    const now = Date.now();
    const cur = Math.floor(now / this.windowMs);
    const prev = cur - 1;
    const elapsed = now - cur * this.windowMs;
    const weight = 1 - elapsed / this.windowMs; // fraction of prev window still in view

    const curCount = await this.store.incr(`${this.prefix}:${key}:${cur}`, this.windowMs * 2);
    const prevCount = (await this.store.get(`${this.prefix}:${key}:${prev}`)) || 0;
    const estimate = curCount + prevCount * weight;
    const allowed = estimate <= this.limit;
    return {
      allowed,
      limit: this.limit,
      remaining: Math.max(0, Math.floor(this.limit - estimate)),
      resetMs: this.windowMs - elapsed,
      retryAfterMs: allowed ? 0 : Math.ceil(this.windowMs - elapsed),
    };
  }
}

export class TokenBucket {
  // Continuous refill. Allows bursts up to `capacity`, then sustains `refillPerSec`.
  // Note: read-modify-write is atomic in single-process MemoryStore; for Redis
  // wrap in the Lua script in README to keep it atomic under concurrency.
  constructor(store, { capacity, refillPerSec, prefix = "tb" }) {
    Object.assign(this, { store, capacity, refillPerSec, prefix });
  }
  async check(key, cost = 1) {
    const now = Date.now();
    const k = `${this.prefix}:${key}`;
    const state = (await this.store.readJSON(k)) || { tokens: this.capacity, ts: now };
    // refill based on elapsed time
    const refill = ((now - state.ts) / 1000) * this.refillPerSec;
    let tokens = Math.min(this.capacity, state.tokens + refill);
    const allowed = tokens >= cost;
    if (allowed) tokens -= cost;
    // keep state alive long enough to fully refill from empty
    const ttl = Math.ceil((this.capacity / this.refillPerSec) * 1000) + 1000;
    await this.store.writeJSON(k, { tokens, ts: now }, ttl);
    const deficit = allowed ? 0 : cost - tokens;
    return {
      allowed,
      limit: this.capacity,
      remaining: Math.floor(tokens),
      resetMs: Math.ceil(((this.capacity - tokens) / this.refillPerSec) * 1000),
      retryAfterMs: allowed ? 0 : Math.ceil((deficit / this.refillPerSec) * 1000),
    };
  }
}

export const STRATEGIES = {
  "fixed-window": FixedWindow,
  "sliding-log": SlidingWindowLog,
  "sliding-counter": SlidingWindowCounter,
  "token-bucket": TokenBucket,
};
