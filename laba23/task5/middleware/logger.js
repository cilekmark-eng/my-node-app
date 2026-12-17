const config = require('../config');

module.exports = async function logger(ctx, next) {
  const started = Date.now();
  await next();
  const duration = Date.now() - started;
  const stamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
  console.log('[' + stamp + '] [' + config.groupName + '] ' + ctx.method + ' ' + ctx.path + ' ' + ctx.status + ' (' + duration + 'ms)');
};
