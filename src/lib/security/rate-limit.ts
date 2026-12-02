import { getServerEnv } from "@/config/env";

export interface RateLimitConfig {
  key: string;
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAtEpochMs: number;
}

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const memoryStore = new Map<string, MemoryBucket>();

function cleanupExpiredBuckets(now: number) {
  if (memoryStore.size < 2000) return;
  for (const [k, bucket] of memoryStore.entries()) {
    if (bucket.resetAt <= now) {
      memoryStore.delete(k);
    }
  }
}

/**
 * Rate limiter backed by Upstash Redis REST when configured, with an in-memory
 * fallback for single-instance runtime and automated testing.
 */
export async function checkRateLimit(
  config: RateLimitConfig,
): Promise<RateLimitResult> {
  const env = getServerEnv();
  const now = Date.now();
  const resetAt = now + config.windowSeconds * 1000;

  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      const base = env.UPSTASH_REDIS_REST_URL.replace(/\/$/, "");
      const res = await fetch(`${base}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", `rl:${config.key}`],
          ["EXPIRE", `rl:${config.key}`, config.windowSeconds, "NX"],
        ]),
        cache: "no-store",
      });

      if (res.ok) {
        const data = (await res.json()) as Array<{ result?: number }>;
        const currentCount = Number(data?.[0]?.result ?? 1);
        return {
          allowed: currentCount <= config.limit,
          remaining: Math.max(0, config.limit - currentCount),
          resetAtEpochMs: resetAt,
        };
      }
    } catch {
      // Fall back safely to in-memory window if Redis is transiently unreachable
    }
  }

  cleanupExpiredBuckets(now);
  const existing = memoryStore.get(config.key);

  if (!existing || existing.resetAt <= now) {
    memoryStore.set(config.key, { count: 1, resetAt });
    return {
      allowed: true,
      remaining: Math.max(0, config.limit - 1),
      resetAtEpochMs: resetAt,
    };
  }

  existing.count += 1;
  memoryStore.set(config.key, existing);

  return {
    allowed: existing.count <= config.limit,
    remaining: Math.max(0, config.limit - existing.count),
    resetAtEpochMs: existing.resetAt,
  };
}

export function clearMemoryRateLimitsForTests() {
  memoryStore.clear();
}
