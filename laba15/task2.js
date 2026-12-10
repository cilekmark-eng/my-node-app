
const Koa = require('koa');
const Router = require('@koa/router');
const bodyParser = require('koa-bodyparser');

const app = new Koa();
const router = new Router({ prefix: '/api/users' });
const PORT = 3000;

let users = [
  { id: 1, name: 'Чилек Марк', group: '478' },
  { id: 2, name: 'Семенюк Михаил', group: '478' },
];
let nextId = 3;

function validate(body) {
  if (!body || typeof body !== 'object') return 'Тело запроса должно быть JSON-объектом';
  if (typeof body.name !== 'string' || !body.name.trim()) return 'Поле name обязательно (непустая строка)';
  if (typeof body.group !== 'string' || !body.group.trim()) return 'Поле group обязательно (непустая строка)';
  return null;
}


app.use(async (ctx, next) => {
  try {
    await next();
  } catch (err) {
    ctx.status = err.status || 500;
    ctx.body = { error: err.expose ? err.message : 'Внутренняя ошибка сервера', status: ctx.status };
  }
});

app.use(bodyParser({
  onerror(err, ctx) { ctx.throw(400, 'Невалидный JSON'); },
}));

function findUser(ctx) {
  const id = Number(ctx.params.id);
  const user = users.find((u) => u.id === id);
  if (!user) ctx.throw(404, 'Пользователь не найден');
  return user;
}

router.get('/', (ctx) => { ctx.body = users; });

router.post('/', (ctx) => {
  const err = validate(ctx.request.body);
  if (err) ctx.throw(400, err);
  const user = { id: nextId++, name: ctx.request.body.name.trim(), group: ctx.request.body.group.trim() };
  users.push(user);
  ctx.status = 201;
  ctx.body = user;
});

router.put('/:id', (ctx) => {
  const user = findUser(ctx);
  const err = validate(ctx.request.body);
  if (err) ctx.throw(400, err);
  user.name = ctx.request.body.name.trim();
  user.group = ctx.request.body.group.trim();
  ctx.body = user;
});

router.delete('/:id', (ctx) => {
  const user = findUser(ctx);
  users = users.filter((u) => u.id !== user.id);
  ctx.body = { message: `Пользователь ${user.id} успешно удалён` };
});

app.use(router.routes()).use(router.allowedMethods());
app.listen(PORT, () => console.log(`Сервер запущен: http://localhost:${PORT}`));
