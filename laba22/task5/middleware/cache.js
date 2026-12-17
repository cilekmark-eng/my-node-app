const isCacheable = (path) => path.startsWith('/api/students') || path.startsWith('/api/groups');

module.exports = (cache) => async (ctx, next) => {
  if (!isCacheable(ctx.path)) {
    await next();
    return;
  }

  if (ctx.method !== 'GET') {
    await next();
    if (ctx.status >= 200 && ctx.status < 300) {
      const removed = cache.invalidate('/api/students') + cache.invalidate('/api/groups');
      if (removed > 0) {
        ctx.set('X-Cache-Invalidated', String(removed));
      }
    }
    return;
  }

  const key = `${ctx.path}?${ctx.querystring}`;
  const cached = cache.get(key);
  if (cached !== null) {
    ctx.set('X-Cache', 'HIT');
    ctx.body = cached;
    return;
  }

  await next();
  if (ctx.status === 200 && ctx.body) {
    cache.set(key, ctx.body);
  }
  ctx.set('X-Cache', 'MISS');
};
