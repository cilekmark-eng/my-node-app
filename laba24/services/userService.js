'use strict';

const bcrypt = require('bcryptjs');
const User = require('../models/user');
const { logger } = require('../logger');
const notifications = require('../notifications');
const httpError = require('../utils/httpError');

function buildFilter(query = {}) {
  const filter = { deleted_at: null };
  if (query.group_name) {
    filter.group_name = query.group_name;
  }
  if (query.course != null) {
    filter.course = query.course;
  }
  if (query.age_min != null || query.age_max != null) {
    filter.age = {};
    if (query.age_min != null) {
      filter.age.$gte = query.age_min;
    }
    if (query.age_max != null) {
      filter.age.$lte = query.age_max;
    }
  }
  if (query.search) {
    filter.$text = { $search: query.search };
  }
  return filter;
}

function buildSort(sort) {
  const variants = {
    name: { name: 1 },
    '-name': { name: -1 },
    age: { age: 1 },
    '-age': { age: -1 },
    course: { course: 1 },
    '-course': { course: -1 },
    created_at: { createdAt: 1 },
    '-created_at': { createdAt: -1 },
  };
  return variants[sort] || { name: 1 };
}

function toCsv(rows) {
  const columns = ['_id', 'name', 'email', 'group_name', 'age', 'course', 'role', 'createdAt'];
  const escape = (value) => {
    if (value == null) {
      return '';
    }
    const text = String(value);
    return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [columns.join(',')];
  for (const row of rows) {
    lines.push(columns.map((column) => escape(row[column])).join(','));
  }
  return lines.join('\n');
}

class UserService {
  static async list(query = {}) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const { items, total } = await User.findAll({
      filter: buildFilter(query),
      sort: buildSort(query.sort),
      skip: (page - 1) * limit,
      limit,
    });
    return {
      data: items,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    };
  }

  static async get(id) {
    const user = await User.findById(id);
    if (!user) {
      throw httpError(404, 'User not found');
    }
    return user;
  }

  static async create(payload) {
    logger.info('SERVICE', `Создание пользователя: ${payload.email}`);
    logger.info('SERVICE', 'Проверка уникальности email');
    const existing = await User.findByEmail(payload.email);
    if (existing) {
      throw httpError(409, 'Email already exists');
    }
    const data = { ...payload };
    if (data.password) {
      data.passwordHash = await bcrypt.hash(data.password, 10);
      delete data.password;
    }
    const user = await User.create(data);
    logger.info('SERVICE', `Email отправлен: ${user.email}`);
    notifications.broadcast({ type: 'user.created', data: user });
    return user;
  }

  static async update(id, payload) {
    const current = await User.findById(id);
    if (!current) {
      throw httpError(404, 'User not found');
    }
    if (payload.email && payload.email !== current.email) {
      logger.info('SERVICE', 'Проверка уникальности email');
      const existing = await User.findByEmail(payload.email);
      if (existing) {
        throw httpError(409, 'Email already exists');
      }
    }
    const data = { ...payload };
    if (data.password) {
      data.passwordHash = await bcrypt.hash(data.password, 10);
      delete data.password;
    }
    const user = await User.update(id, data);
    if (!user) {
      throw httpError(404, 'User not found');
    }
    notifications.broadcast({ type: 'user.updated', data: user });
    return user;
  }

  static async remove(id, actor) {
    const user = await User.findById(id);
    if (!user) {
      throw httpError(404, 'User not found');
    }
    if (actor.role !== 'admin' && actor.email !== user.email) {
      throw httpError(403, 'Forbidden: admin or owner required');
    }
    await User.delete(id);
    notifications.broadcast({ type: 'user.deleted', data: { id } });
    return { deleted: true, id };
  }

  static async stats() {
    return User.stats();
  }

  static async search(query, limit) {
    const data = await User.search(query, limit);
    return { found: data.length, data };
  }

  static async exportCsv(query = {}) {
    const { items } = await User.findAll({
      filter: buildFilter(query),
      sort: buildSort(query.sort),
      skip: 0,
      limit: 10000,
    });
    return { csv: toCsv(items), count: items.length };
  }
}

module.exports = UserService;
