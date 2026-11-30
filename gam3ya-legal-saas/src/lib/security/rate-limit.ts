import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

type LimitScope = "auth" | "ocr" | "download" | "email";

const LIMITS: Record<LimitScope, { requests: number; window: `${number} ${"s" | "m" | "h"}` }> = {
  auth: { requests: 10, window: "15 m" },
  ocr: { requests: 15, window: "10 m" },
  download: { requests: 40, window: "5 m" },
  email: { requests: 10, window: "10 m" },
};

const memoryBuckets = new Map<string, { count: number; resetAt: number }>();

export async function checkRateLimit(
  scope: LimitScope,
  identifier: string
): Promise<{ success: boolean; remaining: number }> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (redisUrl && redisToken) {
    const redis = new Redis({ url: redisUrl, token: redisToken });
    const cfg = LIMITS[scope];
    const limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(cfg.requests, cfg.window),
      prefix: `gam3ya:rl:${scope}`,
    });
    const res = await limiter.limit(identifier);
    return { success: res.success, remaining: res.remaining };
  }

  // Safe local in-memory fallback when running offline/local dev
  const now = Date.now();
  const key = `${scope}:${identifier}`;
  const windowMs = 10 * 60 * 1000;
  const maxReqs = LIMITS[scope].requests;
  const existing = memoryBuckets.get(key);

  if (!existing || existing.resetAt < now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { success: true, remaining: maxReqs - 1 };
  }

  if (existing.count >= maxReqs) {
    return { success: false, remaining: 0 };
  }

  existing.count += 1;
  return { success: true, remaining: maxReqs - existing.count };
}
