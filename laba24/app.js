'use strict';

require('dotenv').config({ quiet: true });

const http = require('http');
const Koa = require('koa');
const bodyParser = require('koa-bodyparser');
const { connect, close } = require('./db');
const { PORT, GROUP } = require('./config');
const { logger } = require('./logger');
const { swaggerUiMiddleware } = require('./docs/swaggerUi');
const notifications = require('./notifications');
const User = require('./models/user');
const AuthService = require('./services/authService');
const usersRouter = require('./routes/users');
const authRouter = require('./routes/auth');
const adminRouter = require('./routes/admin');
const systemRouter = require('./routes/system');
const { errorMiddleware } = require('./middleware/error');
const { loggerMiddleware } = require('./middleware/logger');
const { dbMiddleware } = require('./middleware/db');
const { xGroupMiddleware, corsMiddleware, nosqlSanitize, helmetMiddleware } = require('./middleware/security');
const { rateLimit } = require('./middleware/rateLimit');

function createApp() {
  const app = new Koa();
  app.proxy = true;
  app.use(errorMiddleware);
  app.use(xGroupMiddleware);
  app.use(helmetMiddleware());
  app.use(corsMiddleware());
  app.use(rateLimit({ windowMs: 60000, max: Number(process.env.RATE_LIMIT_MAX || 100) }));
  app.use(loggerMiddleware);
  app.use(bodyParser());
  app.use(nosqlSanitize);
  app.use(dbMiddleware);
  app.use(swaggerUiMiddleware);
  app.use(systemRouter.routes()).use(systemRouter.allowedMethods());
  app.use(authRouter.routes()).use(authRouter.allowedMethods());
  app.use(adminRouter.routes()).use(adminRouter.allowedMethods());
  app.use(usersRouter.routes()).use(usersRouter.allowedMethods());
  return app;
}

async function start() {
  await connect();
  await User.ensureIndexes();
  await AuthService.ensureIndexes();
  const app = createApp();
  const server = http.createServer(app.callback());
  notifications.init(server);
  await new Promise((resolve) => server.listen(PORT, resolve));
  logger.info('APP', `Koa-сервер на порту ${PORT}`);
  logger.info('APP', `Группа: ${GROUP}`);
  logger.info('APP', `Swagger: http://localhost:${PORT}/api-docs`);
  return { app, server };
}

async function stop(server) {
  await notifications.close();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await close();
  logger.info('APP', 'Сервер остановлен');
}

if (require.main === module) {
  start().then(({ server }) => {
    const shutdown = async () => {
      await stop(server);
      process.exit(0);
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  }).catch((error) => {
    logger.error('APP', error.message);
    process.exit(1);
  });
}

module.exports = { createApp, start, stop };
