'use strict';

const Router = require('@koa/router');
const { getDb } = require('../db');
const { register } = require('../metrics');
const { GROUP } = require('../config');

const router = new Router();

router.get('/health', async (ctx) => {
  let db = 'disconnected';
  try {
    await getDb().command({ ping: 1 });
    db = 'connected';
  } catch {
    ctx.status = 503;
  }
  ctx.body = {
    status: db === 'connected' ? 'ok' : 'degraded',
    uptime: Math.round(process.uptime()),
    db,
    group: GROUP,
  };
});

router.get('/ready', async (ctx) => {
  try {
    await getDb().command({ ping: 1 });
    ctx.body = { ready: true, group: GROUP };
  } catch {
    ctx.status = 503;
    ctx.body = { ready: false, group: GROUP };
  }
});

router.get('/metrics', async (ctx) => {
  ctx.set('Content-Type', register.contentType);
  ctx.body = await register.metrics();
});

module.exports = router;
