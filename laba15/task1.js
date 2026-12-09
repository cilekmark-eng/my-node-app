const Koa = require('koa');
const app = new Koa();
const PORT = 3000;

app.use(async (ctx) => {
  if (ctx.path !== '/') {
    ctx.status = 404;
    ctx.body = 'Not Found';
    return;
  }
  const now = new Date().toLocaleString('ru-RU');
  ctx.type = 'html';
  ctx.body = `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <title>Лабораторная работа №15</title>
  <style>
    body { font-family: Arial, sans-serif; background: #f2f5f9; display: flex; justify-content: center; padding-top: 80px; }
    .card { background: #fff; padding: 32px 48px; border-radius: 12px; box-shadow: 0 4px 16px rgba(0,0,0,.1); }
    h1 { color: #2c3e50; margin-top: 0; }
    .time { color: #888; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Лабораторная работа №15</h1>
    <p><b>Группа:</b> 478</p>
    <p class="time"><b>Текущая дата и время:</b> ${now}</p>
    <p>Добро пожаловать! Этот сервер работает на Koa.js </p>
  </div>
</body>
</html>`;
});

app.listen(PORT, () => console.log(`Сервер запущен: http://localhost:${PORT}`));
