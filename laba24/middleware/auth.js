'use strict';

const jwt = require('jsonwebtoken');

async function authMiddleware(ctx, next) {
  const header = ctx.get('Authorization');
  if (!header || !header.startsWith('Bearer ')) {
    ctx.throw(401, 'Unauthorized');
  }
  const token = header.slice('Bearer '.length);
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev-access-secret', {
      algorithms: ['HS256'],
    });
    ctx.user = { id: payload.userId, email: payload.email, role: payload.role };
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      ctx.throw(401, 'Token expired, please refresh');
    }
    ctx.throw(401, 'Invalid token');
  }
  await next();
}

module.exports = { authMiddleware };
