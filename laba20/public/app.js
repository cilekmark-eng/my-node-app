'use strict';

fetch('/static/data.json')
  .then((response) => response.json())
  .then((data) => {
    const node = document.getElementById('status');
    node.textContent = `Статика работает: группа ${data.group}, сервер ${data.server}`;
  })
  .catch(() => {
    document.getElementById('status').textContent = 'Не удалось загрузить data.json';
  });
