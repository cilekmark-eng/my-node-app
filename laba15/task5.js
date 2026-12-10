const Koa = require('koa');
const Router = require('@koa/router');
const bodyParser = require('koa-bodyparser');

const app = new Koa();
const router = new Router({ prefix: '/students' });
const PORT = 3000;
const BASE_GROUP = 'ББМО-01-23';
const GROUP_RE = /^[А-ЯЁA-Z]{4}-\d{2}-\d{2}$/;

const maleNames = ['Александр', 'Алексей', 'Андрей', 'Антон', 'Артём', 'Борис', 'Виктор', 'Дмитрий', 'Евгений', 'Иван', 'Максим', 'Михаил', 'Николай', 'Сергей', 'Анатолий'];
const femaleNames = ['Александра', 'Алёна', 'Анна', 'Анастасия', 'Валерия', 'Екатерина', 'Елена', 'Мария', 'Наталья', 'Ольга', 'Полина', 'София', 'Татьяна', 'Юлия', 'Алиса'];
const maleSurnames = ['Иванов', 'Петров', 'Сидоров', 'Смирнов', 'Кузнецов', 'Попов', 'Васильев', 'Новиков', 'Фёдоров', 'Морозов', 'Волков', 'Соколов', 'Лебедев', 'Козлов', 'Орлов'];
const toFemale = (s) => (s.endsWith('ий') ? s.slice(0, -2) + 'ая' : s + 'а');

function currentAcademicYear() {
  const now = new Date();
  return now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
}

function buildGroups(base) {
  const [prefix, num, yy] = base.split('-');
  const n = Number(num);
  const y = Number(yy);
  const fmt = (a, b) => `${prefix}-${String(a).padStart(2, '0')}-${String(b).padStart(2, '0')}`;
  return [base, fmt(n + 1, y), fmt(n, y - 1), fmt(n, y + 1), fmt(n + 1, y - 2), fmt(n, y - 2)];
}

function courseByGroup(group) {
  const yy = Number(group.split('-')[2]);
  const c = currentAcademicYear() - (2000 + yy) + 1;
  return Math.min(Math.max(c, 1), 4);
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function generateStudents(count, baseGroup) {
  const groups = buildGroups(baseGroup);
  const list = [];
  for (let i = 1; i <= count; i++) {
    const female = Math.random() < 0.5;
    const surname = pick(maleSurnames);
    const name = female ? `${toFemale(surname)} ${pick(femaleNames)}` : `${surname} ${pick(maleNames)}`;
    const group = i <= 10 ? baseGroup : pick(groups); 
    list.push({ id: i, name, group, course: courseByGroup(group) });
  }
  return list;
}

let students = generateStudents(50, BASE_GROUP);
let nextId = students.length + 1;

function validate(body, partial = false) {
  if (!body || typeof body !== 'object') return 'Тело запроса должно быть JSON-объектом';
  if (!partial) {
    const missing = ['name', 'group', 'course'].filter((f) => body[f] === undefined || body[f] === '');
    if (missing.length) return `Отсутствуют обязательные поля: ${missing.join(', ')}`;
  }
  if (body.name !== undefined && (typeof body.name !== 'string' || body.name.trim().length < 2)) return 'name должно быть строкой от 2 символов';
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

function parseNonNegInt(value, def, field) {
  if (value === undefined) return def;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) throw Object.assign(new Error(`${field} должно быть неотрицательным целым числом`), { status: 400, expose: true });
  return n;
}

function findStudent(ctx) {
  const s = students.find((x) => x.id === Number(ctx.params.id));
  if (!s) ctx.throw(404, 'Студент не найден');
  return s;
}

router.get('/', (ctx) => {
  const { search, group, sort } = ctx.query;
  const limit = parseNonNegInt(ctx.query.limit, 10, 'limit');
  const offset = parseNonNegInt(ctx.query.offset, 0, 'offset');
  if (limit < 1) ctx.throw(400, 'limit должно быть не меньше 1');

  let result = [...students];

  if (group) result = result.filter((s) => s.group === group);
  if (search) {
    const q = String(search).toLowerCase();
    result = result.filter((s) => s.name.toLowerCase().includes(q));
  }

  if (sort) {
    const allowed = ['id', 'name', 'course', 'group'];
    const rules = String(sort).split(',').map((r) => ({
      field: r.replace(/^-/, ''),
      dir: r.startsWith('-') ? -1 : 1,
    }));
    for (const r of rules) if (!allowed.includes(r.field)) ctx.throw(400, `Сортировка по полю "${r.field}" не поддерживается`);
    result.sort((a, b) => {
      for (const { field, dir } of rules) {
        const x = a[field], y = b[field];
        const cmp = typeof x === 'string' ? x.localeCompare(y, 'ru') : x - y;
        if (cmp !== 0) return cmp * dir;
      }
      return 0;
    });
  }

  const total = result.length;
  ctx.body = { total, limit, offset, data: result.slice(offset, offset + limit) };
});

router.get('/:id', (ctx) => { ctx.body = findStudent(ctx); });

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
app.listen(PORT, () => console.log(`Сервер запущен: http://localhost:${PORT} (студентов: ${students.length})`));
