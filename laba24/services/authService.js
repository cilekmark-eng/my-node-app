'use strict';

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { ObjectId } = require('mongodb');
const { getDb } = require('../db');
const User = require('../models/user');
const { logger } = require('../logger');
const httpError = require('../utils/httpError');
const { GROUP } = require('../config');

const ACCESS_TTL = process.env.ACCESS_TOKEN_TTL || '15m';
const REFRESH_TTL = process.env.REFRESH_TOKEN_TTL || '7d';
const REFRESH_MS = 7 * 24 * 60 * 60 * 1000;

function sessions() {
  return getDb().collection('sessions');
}

function accessSecret() {
  return process.env.JWT_SECRET || 'dev-access-secret';
}

function refreshSecret() {
  return process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret';
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

class AuthService {
  static async ensureIndexes() {
    await sessions().createIndex({ tokenHash: 1 }, { unique: true });
    await sessions().createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  }

  static async issueTokens(user) {
    const payload = { userId: String(user._id), email: user.email, role: user.role || 'user' };
    const accessToken = jwt.sign(payload, accessSecret(), { expiresIn: ACCESS_TTL, algorithm: 'HS256' });
    const refreshToken = jwt.sign(
      { userId: payload.userId, jti: crypto.randomUUID() },
      refreshSecret(),
      { expiresIn: REFRESH_TTL, algorithm: 'HS256' },
    );
    await sessions().insertOne({
      userId: new ObjectId(payload.userId),
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_MS),
      createdAt: new Date(),
    });
    return { accessToken, refreshToken, expiresIn: 900 };
  }

  static async register(payload) {
    logger.info('SERVICE', `Регистрация пользователя: ${payload.email}`);
    const existing = await User.findByEmail(payload.email);
    if (existing) {
      throw httpError(409, 'Email already exists');
    }
    const passwordHash = await bcrypt.hash(payload.password, 10);
    logger.info('MODEL', 'bcrypt hash password');
    const user = await User.create({
      name: payload.name,
      email: payload.email,
      group_name: payload.group_name || GROUP,
      age: payload.age,
      course: payload.course,
      role: 'user',
      passwordHash,
    });
    logger.info('SERVICE', `Email отправлен: ${user.email}`);
    const tokens = await AuthService.issueTokens(user);
    return { data: { userId: user._id, email: user.email, role: user.role }, ...tokens };
  }

  static async login(email, password) {
    logger.info('AUTH', `Попытка входа: ${email}`);
    const user = await User.findByEmail(email);
    const valid = user && user.passwordHash ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!valid) {
      logger.warn('AUTH', `Неудачная попытка входа: ${email}`);
      throw httpError(401, 'Invalid credentials');
    }
    logger.info('AUTH', `Успешный вход: ${email}`);
    const tokens = await AuthService.issueTokens(user);
    return { data: { userId: user._id, email: user.email, role: user.role }, ...tokens };
  }

  static async refresh(token) {
    let payload;
    try {
      payload = jwt.verify(token, refreshSecret(), { algorithms: ['HS256'] });
    } catch (error) {
      throw httpError(401, error.name === 'TokenExpiredError' ? 'Refresh token expired' : 'Invalid refresh token');
    }
    const session = await sessions().findOne({ tokenHash: hashToken(token) });
    if (!session) {
      throw httpError(401, 'Refresh token revoked');
    }
    await sessions().deleteOne({ _id: session._id });
    const user = await User.findById(payload.userId);
    if (!user) {
      throw httpError(401, 'User not found');
    }
    const tokens = await AuthService.issueTokens(user);
    return { data: { userId: user._id, email: user.email }, ...tokens };
  }

  static async logout(token) {
    try {
      jwt.verify(token, refreshSecret(), { algorithms: ['HS256'] });
    } catch {
      throw httpError(401, 'Invalid refresh token');
    }
    await sessions().deleteOne({ tokenHash: hashToken(token) });
    return { loggedOut: true };
  }
}

module.exports = AuthService;
