const Koa = require('koa');
const Router = require('@koa/router');

const app = new Koa();
const router = new Router();
const PORT = 3000;

const pad = (n) => String(n).padStart(2, '0');
function formatDate(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
         `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}


async function logger(ctx, next) {
  const start = Date.now();
  const startedAt = new Date(start);
  try {
    await next();
  } finally {
    const end = Date.now();
    console.log(
      `[${formatDate(startedAt)}] ${ctx.method} ${ctx.path} - ${end - start}ms ` +
      `(начало: ${formatDate(startedAt)}, окончание: ${formatDate(new Date(end))}, статус: ${ctx.status})`
    );
  }
}

async function errorHandler(ctx, next) {
  try {
    await next();
  } catch (err) {
    const status = err.status || 500;
    ctx.status = status;
    ctx.body = { error: err.expose ? err.message : 'Внутренняя ошибка сервера', status };
  }
}


async function auth(ctx, next) {
  if (!ctx.get('Authorization')) ctx.throw(401, 'Требуется авторизация');
  await next();
}

app.use(logger);
app.use(errorHandler);

router.get('/', (ctx) => { ctx.body = { message: 'Публичный маршрут' }; });
router.get('/protected', auth, (ctx) => { ctx.body = { message: 'Доступ к защищённому маршруту разрешён' }; });
router.get('/error', () => { throw new Error('Тестовая ошибка'); });

app.use(router.routes()).use(router.allowedMethods());

app.use((ctx) => ctx.throw(404, 'Маршрут не найден'));

app.listen(PORT, () => console.log(`Сервер запущен: http://localhost:${PORT}`));
