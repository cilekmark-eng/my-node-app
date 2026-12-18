'use strict';

const buckets = new Map();

function rateLimit({ windowMs = 60000, max = 100, keyPrefix = 'global' } = {}) {
  return async (ctx, next) => {
    const now = Date.now();
    if (buckets.size > 5000) {
      for (const [key, bucket] of buckets) {
        if (bucket.resetAt <= now) {
          buckets.delete(key);
        }
      }
    }
    const key = `${keyPrefix}:${ctx.ip}`;
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    ctx.set('X-RateLimit-Limit', String(max));
    ctx.set('X-RateLimit-Remaining', String(Math.max(0, max - bucket.count)));
    if (bucket.count > max) {
      ctx.status = 429;
      ctx.body = { error: 'Too Many Requests', status: 429 };
      return;
    }
    await next();
  };
}

function resetRateLimit() {
  buckets.clear();
}

module.exports = { rateLimit, resetRateLimit };
