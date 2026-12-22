import type { H3Event } from "h3";
import { getRequestHeader, setResponseHeader } from "h3";

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS_PER_IP = 15;
const MAX_ATTEMPTS_PER_USER = 5;
const MAX_BUCKETS = 10_000;

const globalState = globalThis as typeof globalThis & {
  __algorunePinRateLimits?: Map<string, RateLimitBucket>;
};

function getBuckets(): Map<string, RateLimitBucket> {
  if (!globalState.__algorunePinRateLimits) {
    globalState.__algorunePinRateLimits = new Map<string, RateLimitBucket>();
  }
  return globalState.__algorunePinRateLimits;
}

function pruneExpired(buckets: Map<string, RateLimitBucket>, now: number): void {
  if (buckets.size < MAX_BUCKETS) {
    return;
  }
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

export function getClientIp(event: H3Event): string {
  const cfIp = getRequestHeader(event, "cf-connecting-ip");
  if (cfIp) {
    return cfIp.trim();
  }
  const forwarded = getRequestHeader(event, "x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return first;
    }
  }
  return "unknown";
}

function checkBucket(
  buckets: Map<string, RateLimitBucket>,
  key: string,
  limit: number,
  now: number,
): { allowed: boolean; retryAfterSec: number } {
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    return { allowed: true, retryAfterSec: 0 };
  }
  if (bucket.count >= limit) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordFailure(buckets: Map<string, RateLimitBucket>, key: string, now: number): void {
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

/**
 * Checks per-IP and per-username PIN attempt limits before verifying a PIN.
 * Note: uses an in-isolate sliding bucket; swap to D1/ViteHub rate-limit in Phase 4
 * for cross-isolate enforcement across Cloudflare edge PoPs.
 */
export function checkPinRateLimit(
  event: H3Event,
  username: string,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const buckets = getBuckets();
  pruneExpired(buckets, now);

  const ip = getClientIp(event);
  const lower = username.trim().toLowerCase();

  const ipCheck = checkBucket(buckets, `ip:${ip}`, MAX_ATTEMPTS_PER_IP, now);
  if (!ipCheck.allowed) {
    setResponseHeader(event, "Retry-After", String(ipCheck.retryAfterSec));
    return ipCheck;
  }

  const userCheck = checkBucket(buckets, `user:${lower}`, MAX_ATTEMPTS_PER_USER, now);
  if (!userCheck.allowed) {
    setResponseHeader(event, "Retry-After", String(userCheck.retryAfterSec));
    return userCheck;
  }

  return { allowed: true, retryAfterSec: 0 };
}

export function recordPinFailure(event: H3Event, username: string): void {
  const now = Date.now();
  const buckets = getBuckets();
  const ip = getClientIp(event);
  const lower = username.trim().toLowerCase();

  recordFailure(buckets, `ip:${ip}`, now);
  recordFailure(buckets, `user:${lower}`, now);
}

export function resetPinFailures(username: string): void {
  const lower = username.trim().toLowerCase();
  getBuckets().delete(`user:${lower}`);
}
