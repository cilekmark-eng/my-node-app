'use strict';

function requireRole(...roles) {
  return async (ctx, next) => {
    if (!ctx.user) {
      ctx.throw(401, 'Unauthorized');
    }
    if (!roles.includes(ctx.user.role)) {
      ctx.throw(403, `Forbidden: ${roles.join(' or ')} role required`);
    }
    await next();
  };
}

module.exports = { requireRole };
