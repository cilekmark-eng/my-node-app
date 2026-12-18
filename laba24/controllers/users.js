'use strict';

const UserService = require('../services/userService');

async function list(ctx) {
  ctx.body = await UserService.list(ctx.validatedQuery);
}

async function get(ctx) {
  ctx.body = { data: await UserService.get(ctx.params.id) };
}

async function create(ctx) {
  const user = await UserService.create(ctx.validatedBody);
  ctx.status = 201;
  ctx.body = { data: user };
}

async function update(ctx) {
  ctx.body = { data: await UserService.update(ctx.params.id, ctx.validatedBody) };
}

async function remove(ctx) {
  ctx.body = { data: await UserService.remove(ctx.params.id, ctx.user) };
}

async function stats(ctx) {
  ctx.body = await UserService.stats();
}

async function search(ctx) {
  const { q, limit } = ctx.validatedQuery;
  ctx.body = await UserService.search(q, limit);
}

async function exportCsv(ctx) {
  const { csv, count } = await UserService.exportCsv(ctx.validatedQuery);
  ctx.set('Content-Type', 'text/csv; charset=utf-8');
  ctx.set('Content-Disposition', 'attachment; filename="users.csv"');
  ctx.set('X-Total-Count', String(count));
  ctx.body = csv;
}

module.exports = { list, get, create, update, remove, stats, search, exportCsv };
