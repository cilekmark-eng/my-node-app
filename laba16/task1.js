const express = require('express');
const app = express();
const PORT = 3000;

const page = (title, body) => `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <style>
    body { font-family: Arial, sans-serif; background: #f2f5f9; display: flex; justify-content: center; padding-top: 60px; }
    .card { background: #fff; padding: 32px 48px; border-radius: 12px; box-shadow: 0 4px 16px rgba(0,0,0,.1); min-width: 420px; }
    h1 { color: #2c3e50; margin-top: 0; }
    a { color: #2980b9; }
    .time { color: #888; }
  </style>
</head>
<body><div class="card">${body}</div></body>
</html>`;

app.get('/', (req, res) => {
  const now = new Date().toLocaleString('ru-RU');
  res.send(page('Лабораторная работа №16', `
    <h1>Лабораторная работа №16</h1>
    <p><b>Группа:</b> 478</p>
    <p class="time"><b>Текущая дата и время:</b> ${now}</p>
    <p>Добро пожаловать! Этот сервер работает на Express.js </p>
    <h3>Доступные маршруты</h3>
    <ul>
      <li><a href="/">/</a> — главная страница</li>
      <li><a href="/about">/about</a> — о разработчике</li>
      <li><a href="/contacts">/contacts</a> — контакты</li>
    </ul>`));
});

app.get('/about', (req, res) => {
  res.send(page('О разработчике', `
    <h1>О разработчике</h1>
    <p><b>Студент:</b> Чилек Марк Геннадьевич</p>
    <p><b>Группа:</b> 478</p>
    <p><b>Дисциплина:</b> Разработка приложений на стороне сервера </p>
    <p><b>Лабораторная работа:</b> №16 — Express.js</p>
    <p><a href="/">← На главную</a></p>`));
});

app.get('/contacts', (req, res) => {
  res.send(page('Контакты', `
    <h1>Контакты</h1>
    <p><b>Email:</b> chilekmark@gmail.com</p>
    <p><b>Телефон:</b> +375(25)616-45-35</p>
    <p><b>GitHub:</b> github.com/cilekmark-eng</p>
    <p><a href="/">← На главную</a></p>`));
});

app.use((req, res) => res.status(404).send(page('404', '<h1>404</h1><p>Страница не найдена</p><p><a href="/">← На главную</a></p>')));

app.listen(PORT, () => console.log(`Сервер запущен: http://localhost:${PORT}`));
