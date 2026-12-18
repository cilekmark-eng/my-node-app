'use strict';

const UserService = require('../services/userService');

async function listUsers(ctx) {
  ctx.body = await UserService.list(ctx.validatedQuery);
}

module.exports = { listUsers };
