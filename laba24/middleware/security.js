'use strict';

const helmet = require('koa-helmet');
const { GROUP_HEADER } = require('../config');

async function xGroupMiddleware(ctx, next) {
  ctx.set('X-Group', GROUP_HEADER);
  await next();
}

function helmetMiddleware() {
  return helmet();
}

function corsMiddleware() {
  const allowed = (process.env.CORS_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  return async (ctx, next) => {
    const origin = ctx.get('Origin');
    if (origin && allowed.includes(origin)) {
      ctx.set('Access-Control-Allow-Origin', origin);
      ctx.set('Vary', 'Origin');
      ctx.set('Access-Control-Allow-Credentials', 'true');
      ctx.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      ctx.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    }
    if (ctx.method === 'OPTIONS') {
      ctx.status = 204;
      return;
    }
    await next();
  };
}

function sanitize(value, path) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => sanitize(item, `${path}[${index}]`));
    return;
  }
  if (!value || typeof value !== 'object') {
    return;
  }
  for (const key of Object.keys(value)) {
    if (key.startsWith('$') || key.includes('.')) {
      const error = new Error(`Недопустимый ключ: ${path}.${key}`);
      error.status = 400;
      throw error;
    }
    sanitize(value[key], `${path}.${key}`);
  }
}

async function nosqlSanitize(ctx, next) {
  if (ctx.request.body && typeof ctx.request.body === 'object') {
    sanitize(ctx.request.body, 'body');
  }
  await next();
}

module.exports = { xGroupMiddleware, helmetMiddleware, corsMiddleware, nosqlSanitize };
