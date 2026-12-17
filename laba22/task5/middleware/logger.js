module.exports = () => async (ctx, next) => {
  const started = Date.now();
  await next();
  const stamp = new Date().toISOString().slice(0, 19).replace('T', ' ');
  console.log(`[${stamp}] ${ctx.method} ${ctx.url} -> ${ctx.status} (${Date.now() - started}ms)`);
};
