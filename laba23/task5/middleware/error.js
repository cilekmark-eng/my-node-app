module.exports = async function errorHandler(ctx, next) {
  try {
    await next();
    if (ctx.status === 404 && ctx.body === undefined) {
      ctx.status = 404;
      ctx.body = { error: 'NotFoundError', message: 'route ' + ctx.method + ' ' + ctx.path + ' not found' };
    }
  } catch (error) {
    const status = error.status || (error.code === 11000 ? 409 : 500);
    ctx.status = status;
    ctx.body = {
      error: error.name || 'Error',
      message: (error.message || 'internal error').split('\n')[0],
      details: error.details,
    };
    console.log('[ERROR] ' + ctx.method + ' ' + ctx.path + ' -> ' + status + ' ' + ctx.body.message);
  }
};
