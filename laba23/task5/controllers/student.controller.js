const service = require('../services/student.service');

module.exports = {
  async list(ctx) {
    const filter = {};
    if (ctx.query.group_name) {
      filter.group_name = ctx.query.group_name;
    }
    ctx.body = await service.list({
      page: Number(ctx.query.page) || 1,
      limit: Number(ctx.query.limit) || 20,
      sort: ctx.query.sort || 'created_at',
      order: ctx.query.order || 'desc',
      filter,
    });
  },

  async get(ctx) {
    ctx.body = await service.get(ctx.params.id);
  },

  async create(ctx) {
    const created = await service.create(ctx.request.body);
    ctx.status = 201;
    ctx.body = created;
  },

  async update(ctx) {
    ctx.body = await service.update(ctx.params.id, ctx.request.body);
  },

  async remove(ctx) {
    ctx.body = await service.remove(ctx.params.id);
  },

  async stats(ctx) {
    ctx.body = await service.stats();
  },

  async search(ctx) {
    ctx.body = await service.search(ctx.query.q);
  },

  async batch(ctx) {
    const result = await service.batch(ctx.request.body);
    ctx.status = 201;
    ctx.body = result;
  },
};
