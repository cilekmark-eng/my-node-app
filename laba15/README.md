# Лабораторная работа №15 — Koa.js

Группа: ББМО-01-23

## Запуск
```bash
npm install
npm run task1   # ... task5 (каждый сервер слушает порт 3000, запускать по одному)
```

## Примеры запросов
```bash
# Задание 2
curl http://localhost:3000/api/users
curl -X POST -H "Content-Type: application/json" -d '{"name":"Сидоров Сидор","group":"ББМО-01-23"}' http://localhost:3000/api/users
curl -X PUT  -H "Content-Type: application/json" -d '{"name":"Петров Петр","group":"ББМО-02-23"}' http://localhost:3000/api/users/1
curl -X DELETE http://localhost:3000/api/users/1

# Задание 3
curl http://localhost:3000/protected                          # 401
curl -H "Authorization: token" http://localhost:3000/protected # 200
curl http://localhost:3000/error                               # 500

# Задание 4
curl -G http://localhost:3000/students --data-urlencode "group=ББМО-01-23"

# Задание 5
curl -G http://localhost:3000/students --data-urlencode "search=Ан" -d "limit=10&offset=0&sort=name"
```
