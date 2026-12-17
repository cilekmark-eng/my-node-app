const Koa = require('koa');
const bodyParser = require('koa-bodyparser');
const { WebSocketServer } = require('ws');
const config = require('./config');
const db = require('./config/db');
const routes = require('./routes');
const logger = require('./middleware/logger');
const measure = require('./middleware/metrics');
const errorHandler = require('./middleware/error');
const studentService = require('./services/student.service');
const cache = require('./services/cache.service');
const { startChangeStream } = require('./streams/change-stream');

async function main() {
  await db.connect();
  console.log('[INFO] MongoDB подключена: ' + config.dbName);

  const state = await studentService.init();
  console.log('[INFO] Коллекция ' + state.collectionState + ' с валидатором $jsonSchema');
  console.log('[INFO] Индексы созданы: ' + state.indexes.join(', '));
  if (state.seeded) {
    console.log('[INFO] Загружено ' + state.seeded + ' документов (транзакция)');
  }

  const app = new Koa();
  app.use(errorHandler);
  app.use(logger);
  app.use(measure);
  app.use(bodyParser());
  for (const router of routes) {
    app.use(router.routes()).use(router.allowedMethods());
  }

  const server = app.listen(config.port, () => {
    console.log('[INFO] Koa-сервер на порту ' + config.port);
  });

  const wss = new WebSocketServer({ port: config.wsPort });
  console.log('[INFO] WebSocket на порту ' + config.wsPort);

  const broadcast = (event) => {
    const payload = JSON.stringify(event);
    for (const socket of wss.clients) {
      if (socket.readyState === 1) {
        socket.send(payload);
      }
    }
  };

  wss.on('connection', (socket) => {
    console.log('[WS] Клиент подключён (cache TTL ' + config.cacheTtl + 's)');
    socket.send(JSON.stringify({ type: 'welcome', message: 'подписка на изменения коллекции ' + config.collection }));
    socket.on('close', () => console.log('[WS] Клиент отключён'));
  });

  const stream = startChangeStream(broadcast);
  console.log('[INFO] Change Stream запущен: ' + config.collection);

  const shutdown = async () => {
    console.log('[INFO] Остановка сервера');
    await stream.close().catch(() => {});
    wss.close();
    server.close();
    await db.close();
    cache.invalidate();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.log('[FAIL] ' + error.name + ': ' + error.message);
  process.exit(1);
});
