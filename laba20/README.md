# Laboratory work No. 20

**Topic:** Study of route management methods using the HTTP Request object.

**Student:** Chilek Mark Gennadievich
**Group:** BBMO-01-23

The work is implemented on pure Node.js (the `http` module), without third-party frameworks.
Every program has a demo mode, `--demo`, which starts the server, performs the requests and
prints the responses to the console (the screenshots are made from this output).

## Project structure

```
laba20/
├── certs/                  # self-signed certificate for HTTPS
│   ├── cert.pem
│   └── key.pem
├── public/                 # static files (served by task 5)
│   ├── index.html
│   └── style.css
├── screenshots/            # screenshots for the report
├── http-server.js          # Task 1 (basic level)
├── http-headers.js         # Task 2 (intermediate level)
├── http-body.js            # Task 3 (intermediate level)
├── http-router.js          # Task 4 (advanced level)
├── http-advanced.js        # Task 5 (expert level)
└── README.md
```

## Running

```bash
# start the server normally
node http-server.js

# run the demo with automatic requests (for the screenshot)
node http-server.js --demo
```

For all five files the default port is `3000` (HTTPS in task 5 uses `3443`).

## Task 1. Basic level - `http-server.js`

The first HTTP server built with `http.createServer`. Parsing `request.method` and `request.url`.

| Method | Path     | Response                                  |
|--------|----------|-------------------------------------------|
| GET    | `/`      | HTML: group, method, URL                  |
| GET    | `/about` | HTML: group and the student's full name   |
| any    | other    | 404 Not Found                             |

Screenshot: `screenshots/task1.png`.

## Task 2. Intermediate level - `http-headers.js`

Working with request and response headers: `response.setHeader/getHeader/hasHeader/removeHeader`.

| Method | Path             | Response                                                     |
|--------|------------------|-------------------------------------------------------------|
| GET    | `/headers`       | JSON with all request headers, method, URL, httpVersion      |
| GET    | `/headers/set`   | sets headers and demonstrates removeHeader                   |
| GET    | `/headers/check` | `hasHeader` checks for content-type / x-group / x-unknown    |

Note: HTTP headers allow only Latin-1, so the Cyrillic group is sent in the `X-Group`
header using its Latin spelling - `BBMO-01-23`.

Screenshot: `screenshots/task2.png`.

## Task 3. Intermediate level - `http-body.js`

Reading the request body through a Readable Stream (events `data` / `end` / `error`).
The body limit is 1 MB; exceeding it returns `413 Payload Too Large`.

| Method | Path    | Body                                | Response                                |
|--------|---------|-------------------------------------|-----------------------------------------|
| POST   | `/echo` | JSON / text / octet-stream          | echoes the body (JSON gets a `group` field) |
| POST   | `/form` | `application/x-www-form-urlencoded` | parsed form fields                      |

Screenshot: `screenshots/task3.png`.

## Task 4. Advanced level - `http-router.js`

Routing based on regular expressions and a REST API (CRUD over students).
Correct handling of `404` (no route) and `405` (no method), plus request logging.

| Method | Path                | Action                        |
|--------|---------------------|-------------------------------|
| GET    | `/api/students`     | list (+ `?group` filter)      |
| GET    | `/api/students/:id` | a single student              |
| POST   | `/api/students`     | create (201)                  |
| PUT    | `/api/students/:id` | update                        |
| DELETE | `/api/students/:id` | delete                        |

Screenshots: `screenshots/task4-api.png`, `screenshots/task4-logs.png`.

## Task 5. Expert level - `http-advanced.js`

A middleware chain `(req, res, next)`, caching, static files, HTTPS, streaming,
metrics and logging.

- Middleware: `groupHeader -> requestLogger -> cacheMiddleware -> staticMiddleware -> routesMiddleware -> notFoundMiddleware`.
- The `X-Group: BBMO-01-23` header is added to every response.
- GET requests are cached for 60 seconds (`X-Cache: HIT/MISS`) and written to `access.log`.
- Static files under `/static/*` with ETag and `Last-Modified`; `304 Not Modified` on `If-None-Match`.
- Path traversal protection: a request such as `/static/../secret.txt` returns `403 Forbidden`.
- `GET /stream` - serves a large file as a stream via `fs.createReadStream().pipe()`.
- `GET /metrics` - request counters by method and status.
- HTTPS server on port `3443` (self-signed certificate).
- Graceful shutdown on `SIGINT`.

Screenshots: `screenshots/task5-static.png`, `screenshots/task5-stream.png`.

## Screenshots

| File                           | What it shows                                 |
|--------------------------------|-----------------------------------------------|
| `screenshots/structure.png`    | project structure                             |
| `screenshots/task1.png`        | task 1: `/`, `/about`, 404                    |
| `screenshots/task2.png`        | task 2: request and response headers          |
| `screenshots/task3.png`        | task 3: body reading, 413                     |
| `screenshots/task4-api.png`    | task 4: REST API (CRUD)                       |
| `screenshots/task4-logs.png`   | task 4: request logs                          |
| `screenshots/task5-static.png` | task 5: static files, caching, path traversal |
| `screenshots/task5-stream.png` | task 5: streaming, HTTPS, metrics, logs       |
