# Лабораторная работа №20

**Исследование методов управления маршрутами с использованием объекта HTTP Request**

Выполнил: Чилек Марк Геннадьевич
Группа: ББМО-01-23

Все серверы написаны на чистом модуле `http` (без Express, Koa и других фреймворков), как требует задание.

## Структура проекта

```
laba20/
├── certs/                  # самоподписанный сертификат для HTTPS
│   ├── cert.pem
│   └── key.pem
├── public/                 # статические файлы для задания 5
│   ├── index.html
│   └── style.css
├── screenshots/            # скриншоты отчёта
├── .gitignore              # access.log и big-file.bin не коммитятся
├── README.md               # отчёт по работе
├── http-advanced.js        # задание 5 (экспертный уровень)
├── http-body.js            # задание 3 (продвинутый уровень)
├── http-headers.js         # задание 2 (средний уровень)
├── http-router.js          # задание 4 (сложный уровень)
└── http-server.js          # задание 1 (базовый уровень)
```

Каждый файл можно запустить как обычный сервер (порт 3000) или с флагом `--demo`, чтобы он сам выполнил все запросы из отчёта и напечатал результат в консоль:

```bash
node http-server.js          # сервер на http://localhost:3000
node http-server.js --demo   # автоматическая демонстрация запросов
```

Для задания 5: `node http-advanced.js` (HTTP на 3000 и HTTPS на 3443) или `node http-advanced.js --demo`.

---

## Задание 1. Простой HTTP-сервер на чистом модуле http

`http-server.js` слушает порт 3000, логирует каждый запрос (метод, URL, время) и отдаёт:

- `GET /` — HTML-страница с информацией о группе;
- `GET /about` — информация о студенте;
- любой другой путь — HTML-страница `404 Not Found`.

![Задание 1](screenshots/task1.png)

## Задание 2. Работа с HTTP-заголовками

`http-headers.js` демонстрирует чтение входящих заголовков (`request.headers`, все ключи в нижнем регистре) и установку исходящих:

- `GET /headers` — JSON со всеми заголовками запроса, а также `method`, `url`, `httpVersion`;
- `GET /headers/set` — устанавливает `Content-Type`, `X-Powered-By`, `X-Group`, `Cache-Control`, показывает работу `setHeader` / `getHeader` / `hasHeader` / `removeHeader`;
- `GET /headers/check` — проверяет наличие заголовков через `hasHeader`.

> Примечание: значение HTTP-заголовка должно быть в Latin-1, поэтому кириллицу в `X-Group` передать нельзя (Node выбрасывает `ERR_INVALID_CHAR`). В заголовке используется латинская запись `X-Group: BBMO-01-23`, а кириллическая группа выводится в теле ответа и JSON.

![Задание 2](screenshots/task2.png)

## Задание 3. Чтение тела запроса

`http-body.js` собирает тело вручную через события `data` / `end` / `error`, поддерживает `application/json`, `application/x-www-form-urlencoded`, `text/plain` и `application/octet-stream`, ограничивает размер тела 1 МБ (`413 Payload Too Large`):

- `POST /echo` — возвращает тело обратно с тем же Content-Type; для JSON добавляет поле `"group": "ББМО-01-23"` и логирует размер тела;
- `POST /form` — парсит form-data в объект и возвращает его.

![Задание 3](screenshots/task3.png)

## Задание 4. Маршрутизация на основе request.url и request.method

`http-router.js` реализует таблицу маршрутов `{ method, pattern, handler }` с регулярными выражениями, параметрами пути и query-параметрами:

| Метод  | Маршрут              | Действие                    |
|--------|----------------------|-----------------------------|
| GET    | `/api/students`      | список, фильтр `?group=`    |
| GET    | `/api/students/:id`  | один студент                |
| POST   | `/api/students`      | создание (201)              |
| PUT    | `/api/students/:id`  | обновление                  |
| DELETE | `/api/students/:id`  | удаление                    |

Неизвестный путь — `404`, неподдерживаемый метод — `405 Method Not Allowed`. Каждый запрос логируется с методом, URL и статусом.

![Задание 4: REST API](screenshots/task4-api.png)

![Задание 4: логи](screenshots/task4-logs.png)

## Задание 5. Middleware, статика, кэширование, HTTPS, стриминг

`http-advanced.js` собирает сервер из цепочки middleware `(req, res, next)`:

`X-Group → логирование и метрики → кэш GET-запросов → статика → маршруты → 404`.

Реализовано:

- **Статика** `/static/*` из `public/`: MIME-тип по расширению, `ETag`, `Last-Modified`, ответ `304 Not Modified`, защита от path traversal (`..`) — `403 Forbidden`.
- **Кэширование** GET-ответов в памяти на 60 секунд (`Cache-Control: max-age=60`, `X-Cache: HIT/MISS`), инвалидация при изменении данных (`POST /cached-data`).
- **HTTPS** через модуль `https` на порту 3443 с самоподписанным сертификатом из `certs/`.
- **Стриминг** `GET /stream`: `fs.createReadStream()` → `pipe(response)` с прогрессом загрузки.
- **Метрики** `GET /metrics`: всего запросов, по методам и статусам, uptime; логи пишутся в `access.log`.
- **Ошибки**: обработчики `error` и `clientError`, корректное завершение по `SIGINT`.

![Задание 5: статика и кэширование](screenshots/task5-static.png)

![Задание 5: стриминг, HTTPS, метрики](screenshots/task5-stream.png)

---

## Фиксация изменений

```bash
git add laba20
git commit -m "laba20 http request"
git push -u origin feature/laba20
```

Затем создаётся Pull Request в ветку `main`.
