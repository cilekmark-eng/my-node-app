module.exports = (service) => ({
  async create(ctx) {
    ctx.status = 201;
    ctx.body = { data: await service.create(ctx.request.body) };
  },

  async list(ctx) {
    ctx.body = { data: await service.list() };
  },

  async getById(ctx) {
    ctx.body = { data: await service.getById(ctx.params.id) };
  },

  async students(ctx) {
    ctx.body = { data: await service.students(ctx.params.id) };
  },

  async remove(ctx) {
    ctx.body = { data: await service.remove(ctx.params.id) };
  },
});
