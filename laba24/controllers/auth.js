'use strict';

const AuthService = require('../services/authService');

async function register(ctx) {
  const result = await AuthService.register(ctx.validatedBody);
  ctx.status = 201;
  ctx.body = result;
}

async function login(ctx) {
  const { email, password } = ctx.validatedBody;
  ctx.body = await AuthService.login(email, password);
}

async function refresh(ctx) {
  ctx.body = await AuthService.refresh(ctx.validatedBody.refreshToken);
}

async function logout(ctx) {
  ctx.body = { data: await AuthService.logout(ctx.validatedBody.refreshToken) };
}

module.exports = { register, login, refresh, logout };
