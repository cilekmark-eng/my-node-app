module.exports = (service) => ({
  async create(ctx) {
    ctx.status = 201;
    ctx.body = { data: await service.create(ctx.request.body) };
  },

  async batch(ctx) {
    const items = ctx.request.body && ctx.request.body.items;
    ctx.status = 201;
    ctx.body = { data: await service.batch(items) };
  },

  async list(ctx) {
    ctx.body = { data: await service.list(ctx.query) };
  },

  async getById(ctx) {
    ctx.body = { data: await service.getById(ctx.params.id) };
  },

  async update(ctx) {
    ctx.body = { data: await service.update(ctx.params.id, ctx.request.body) };
  },

  async remove(ctx) {
    ctx.body = { data: await service.remove(ctx.params.id) };
  },

  async stats(ctx) {
    ctx.body = { data: await service.stats() };
  },
});
