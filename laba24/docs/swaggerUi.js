'use strict';

const fs = require('fs');
const path = require('path');
const swaggerUiDist = require('swagger-ui-dist');
const spec = require('./swagger');

const ROUTE = '/api-docs';
const DIST = swaggerUiDist.getAbsoluteFSPath();

const html = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>Swagger UI</title>
<link rel="stylesheet" href="${ROUTE}/swagger-ui.css">
</head>
<body>
<div id="swagger-ui"></div>
<script src="${ROUTE}/swagger-ui-bundle.js"></script>
<script src="${ROUTE}/init.js"></script>
</body>
</html>`;

const init = `window.ui = SwaggerUIBundle({ url: '${ROUTE}/openapi.json', dom_id: '#swagger-ui', deepLinking: true });`;

async function swaggerUiMiddleware(ctx, next) {
  if (ctx.path !== ROUTE && !ctx.path.startsWith(`${ROUTE}/`)) {
    await next();
    return;
  }
  const suffix = ctx.path.slice(ROUTE.length);
  if (suffix === '' || suffix === '/') {
    ctx.type = 'html';
    ctx.body = html;
    return;
  }
  if (suffix === '/openapi.json') {
    ctx.body = spec;
    return;
  }
  if (suffix === '/init.js') {
    ctx.type = 'js';
    ctx.body = init;
    return;
  }
  const file = path.join(DIST, path.basename(suffix));
  if (fs.existsSync(file) && fs.statSync(file).isFile()) {
    ctx.type = path.extname(file).slice(1);
    ctx.body = fs.createReadStream(file);
    return;
  }
  ctx.status = 404;
  ctx.body = { error: 'Not found', status: 404 };
}

module.exports = { swaggerUiMiddleware, ROUTE };
