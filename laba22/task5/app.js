const Koa = require('koa');
const bodyParser = require('koa-bodyparser');
const config = require('./config');
const { createDatabase } = require('./config/db');
const { CacheService } = require('./services/cache.service');
const databaseMiddleware = require('./middleware/database');
const loggerMiddleware = require('./middleware/logger');
const errorMiddleware = require('./middleware/error');
const cacheMiddleware = require('./middleware/cache');
const routes = require('./routes');

const createApp = () => {
  const db = createDatabase();
  const cache = new CacheService(config.cache.ttl);
  const app = new Koa();

  app.use(errorMiddleware());
  app.use(loggerMiddleware());
  app.use(databaseMiddleware(db));
  app.use(bodyParser({ jsonLimit: config.app.bodyLimit }));
  app.use(cacheMiddleware(cache));

  const router = routes(db, cache);
  app.use(router.routes());
  app.use(router.allowedMethods());

  return { app, db, cache };
};

module.exports = { createApp };
