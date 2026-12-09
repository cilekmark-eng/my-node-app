const Koa = require('koa');
const Router = require('@koa/router');
const bodyParser = require('koa-bodyparser');

const app = new Koa();
const router = new Router({ prefix: '/students' });
const PORT = 3000;

const GROUP_RE = /^[А-ЯЁA-Z]{4}-\d{2}-\d{2}$/;

let students = [
  { id: 1, name: 'Анна', group: 'ББМО-01-23', course: 2 },
  { id: 2, name: 'Борис', group: 'ББМО-02-23', course: 2 },
  { id: 3, name: 'Виктор', group: 'ББМО-01-22', course: 3 },
];
let nextId = 4;

function parseGroup(group) {
  const m = /^(.+)-(\d{2})-(\d{2})$/.exec(group);
  if (!m) return null;
  const admissionYear = 2000 + Number(m[3]);
  const now = new Date();
  const academicYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  return {
    prefix: m[1],
    number: Number(m[2]),
    admissionYear,
    expectedCourse: Math.min(Math.max(academicYear - admissionYear + 1, 1), 4),
  };
}

function validate(body, partial = false) {
  if (!body || typeof body !== 'object') return 'Тело запроса должно быть JSON-объектом';
  const required = ['name', 'group', 'course'];
  if (!partial) {
    const missing = required.filter((f) => body[f] === undefined || body[f] === '');
    if (missing.length) return `Отсутствуют обязательные поля: ${missing.join(', ')}`;
  }
  if (body.name !== undefined && (typeof body.name !== 'string' || !body.name.trim())) return 'name должно быть непустой строкой';
  if (body.group !== undefined && (typeof body.group !== 'string' || !GROUP_RE.test(body.group))) return 'group должно иметь формат ББМО-01-23';
  if (body.course !== undefined && (!Number.isInteger(body.course) || body.course < 1 || body.course > 4)) return 'course должно быть целым числом от 1 до 4';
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
app.use(bodyParser({ onerror(err, ctx) { ctx.throw(400, 'Невалидный JSON'); } }));

function findStudent(ctx) {
  const s = students.find((x) => x.id === Number(ctx.params.id));
  if (!s) ctx.throw(404, 'Студент не найден');
  return s;
}

router.get('/', (ctx) => {
  const { group } = ctx.query;
  ctx.body = group ? students.filter((s) => s.group === group) : students;
});

router.get('/:id', (ctx) => {
  const s = findStudent(ctx);
  ctx.body = { ...s, groupInfo: parseGroup(s.group) };
});

router.post('/', (ctx) => {
  const err = validate(ctx.request.body);
  if (err) ctx.throw(400, err);
  const { name, group, course } = ctx.request.body;
  const student = { id: nextId++, name: name.trim(), group, course };
  students.push(student);
  ctx.status = 201;
  ctx.body = student;
});

router.put('/:id', (ctx) => {
  const s = findStudent(ctx);
  const err = validate(ctx.request.body, true);
  if (err) ctx.throw(400, err);
  const { name, group, course } = ctx.request.body;
  if (name !== undefined) s.name = name.trim();
  if (group !== undefined) s.group = group;
  if (course !== undefined) s.course = course;
  ctx.body = s;
});

router.delete('/:id', (ctx) => {
  const s = findStudent(ctx);
  students = students.filter((x) => x.id !== s.id);
  ctx.body = { message: `Студент ${s.id} успешно удалён` };
});

app.use(router.routes()).use(router.allowedMethods());
app.listen(PORT, () => console.log(`Сервер запущен: http://localhost:${PORT}`));
