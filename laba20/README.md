# Лабораторная работа №20

**Тема:** Исследование методов управления маршрутами с использованием объекта HTTP Request.

**Студент:** Чилек Марк Геннадьевич
**Группа:** ББМО-01-23

Работа выполнена на чистом Node.js (модуль `http`), без сторонних фреймворков.
Все программы содержат демонстрационный режим `--demo`, который поднимает сервер,
выполняет запросы и печатает ответы в консоль (по этому выводу сделаны скриншоты).

## Структура проекта

```
laba20/
├── certs/                  # самоподписанный сертификат для HTTPS
│   ├── cert.pem
│   └── key.pem
├── public/                 # статические файлы (раздаются заданием 5)
│   ├── index.html
│   └── style.css
├── screenshots/            # скриншоты к отчёту
├── http-server.js          # Задание 1 (базовый уровень)
├── http-headers.js         # Задание 2 (средний уровень)
├── http-body.js            # Задание 3 (средний уровень)
├── http-router.js          # Задание 4 (продвинутый уровень)
├── http-advanced.js        # Задание 5 (экспертный уровень)
└── README.md
```

## Запуск

```bash
# обычный запуск сервера
node http-server.js

# демонстрация с автоматическими запросами (для скриншота)
node http-server.js --demo
```

Для всех пяти файлов имя порта по умолчанию — `3000` (HTTPS в задании 5 — `3443`).

## Задание 1. Базовый уровень — `http-server.js`

Первый HTTP-сервер на `http.createServer`. Разбор `request.method` и `request.url`.

| Метод | Путь     | Ответ                                            |
|-------|----------|--------------------------------------------------|
| GET   | `/`      | HTML: группа, метод, URL                         |
| GET   | `/about` | HTML: группа и ФИО студента                      |
| любой | прочее   | 404 Not Found                                    |

Скриншот: `screenshots/task1.png`.

## Задание 2. Средний уровень — `http-headers.js`

Работа с заголовками запроса и ответа: `response.setHeader/getHeader/hasHeader/removeHeader`.

| Метод | Путь             | Ответ                                                        |
|-------|------------------|-------------------------------------------------------------|
| GET   | `/headers`       | JSON со всеми заголовками запроса, методом, URL, httpVersion |
| GET   | `/headers/set`   | устанавливает заголовки, демонстрирует removeHeader          |
| GET   | `/headers/check` | проверки `hasHeader` для content-type / x-group / x-unknown  |

Примечание: HTTP-заголовки допускают только Latin-1, поэтому кириллическая группа
передаётся в заголовке `X-Group` в латинской транслитерации — `BBMO-01-23`.

Скриншот: `screenshots/task2.png`.

## Задание 3. Средний уровень — `http-body.js`

Чтение тела запроса через Readable Stream (события `data` / `end` / `error`).
Лимит тела — 1 МБ; при превышении возвращается `413 Payload Too Large`.

| Метод | Путь    | Тело                              | Ответ                                  |
|-------|---------|-----------------------------------|----------------------------------------|
| POST  | `/echo` | JSON / text / octet-stream        | эхо тела (для JSON добавляется `group`)|
| POST  | `/form` | `application/x-www-form-urlencoded` | разобранные поля формы               |

Скриншот: `screenshots/task3.png`.

## Задание 4. Продвинутый уровень — `http-router.js`

Маршрутизация на основе регулярных выражений и REST API (CRUD над студентами).
Корректная обработка `404` (нет маршрута) и `405` (нет метода), логирование запросов.

| Метод  | Путь                | Действие                     |
|--------|---------------------|------------------------------|
| GET    | `/api/students`     | список (+ фильтр `?group`)   |
| GET    | `/api/students/:id` | один студент                 |
| POST   | `/api/students`     | создание (201)               |
| PUT    | `/api/students/:id` | обновление                   |
| DELETE | `/api/students/:id` | удаление                     |

Скриншоты: `screenshots/task4-api.png`, `screenshots/task4-logs.png`.

## Задание 5. Экспертный уровень — `http-advanced.js`

Цепочка middleware `(req, res, next)`, кэширование, статика, HTTPS, стриминг,
метрики и логирование.

- Middleware: `groupHeader → requestLogger → cacheMiddleware → staticMiddleware → routesMiddleware → notFoundMiddleware`.
- Заголовок `X-Group: BBMO-01-23` добавляется ко всем ответам.
- Кэш GET-запросов на 60 секунд (`X-Cache: HIT/MISS`), запись в `access.log`.
- Статика `/static/*` с ETag и `Last-Modified`, ответ `304 Not Modified` при `If-None-Match`.
- Защита от path traversal: запрос вида `/static/../secret.txt` → `403 Forbidden`.
- `GET /stream` — отдача большого файла потоком через `fs.createReadStream().pipe()`.
- `GET /metrics` — счётчики запросов по методам и статусам.
- HTTPS-сервер на порту `3443` (самоподписанный сертификат).
- Корректное завершение по `SIGINT`.

Скриншоты: `screenshots/task5-static.png`, `screenshots/task5-stream.png`.

## Скриншоты

| Файл                          | Что показывает                                  |
|-------------------------------|-------------------------------------------------|
| `screenshots/structure.png`   | структура проекта                               |
| `screenshots/task1.png`       | задание 1: `/`, `/about`, 404                   |
| `screenshots/task2.png`       | задание 2: заголовки запроса и ответа           |
| `screenshots/task3.png`       | задание 3: чтение тела, 413                     |
| `screenshots/task4-api.png`   | задание 4: REST API (CRUD)                       |
| `screenshots/task4-logs.png`  | задание 4: логи запросов                        |
| `screenshots/task5-static.png`| задание 5: статика, кэш, path traversal         |
| `screenshots/task5-stream.png`| задание 5: стриминг, HTTPS, метрики, логи       |
