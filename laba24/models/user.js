'use strict';

const { ObjectId } = require('mongodb');
const { getDb } = require('../db');
const { logger } = require('../logger');

function collection() {
  return getDb().collection('users');
}

function objectId(id) {
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

function serialize(document) {
  if (!document) {
    return document;
  }
  const copy = { ...document };
  delete copy.passwordHash;
  delete copy.deleted_at;
  return copy;
}

function duplicateError() {
  const error = new Error('Email already exists');
  error.status = 409;
  return error;
}

class User {
  static async ensureIndexes() {
    await collection().createIndex({ email: 1 }, { unique: true });
    await collection().createIndex({ name: 'text', email: 'text' });
    await collection().createIndex({ deleted_at: 1 });
  }

  static async findAll({ filter = {}, sort = { name: 1 }, skip = 0, limit = 10 } = {}) {
    logger.info('MODEL', 'find');
    const [documents, total] = await Promise.all([
      collection().find(filter).sort(sort).skip(skip).limit(limit).toArray(),
      collection().countDocuments(filter),
    ]);
    return { items: documents.map(serialize), total };
  }

  static async findById(id) {
    logger.info('MODEL', 'findOne');
    const document = await collection().findOne({ _id: objectId(id), deleted_at: null });
    return serialize(document);
  }

  static async findByEmail(email) {
    logger.info('MODEL', 'findByEmail');
    return collection().findOne({ email: String(email).toLowerCase(), deleted_at: null });
  }

  static async create(data) {
    logger.info('MODEL', 'insertOne');
    const document = { role: 'user', ...data, createdAt: new Date(), updatedAt: new Date(), deleted_at: null };
    try {
      const result = await collection().insertOne(document);
      return serialize({ ...document, _id: result.insertedId });
    } catch (error) {
      if (error.code === 11000) {
        throw duplicateError();
      }
      throw error;
    }
  }

  static async update(id, data) {
    logger.info('MODEL', 'findOneAndUpdate');
    try {
      const result = await collection().findOneAndUpdate(
        { _id: objectId(id), deleted_at: null },
        { $set: { ...data, updatedAt: new Date() } },
        { returnDocument: 'after' },
      );
      return serialize(result);
    } catch (error) {
      if (error.code === 11000) {
        throw duplicateError();
      }
      throw error;
    }
  }

  static async delete(id) {
    logger.info('MODEL', 'updateOne soft delete');
    const result = await collection().updateOne(
      { _id: objectId(id), deleted_at: null },
      { $set: { deleted_at: new Date(), updatedAt: new Date() } },
    );
    return result.modifiedCount === 1;
  }

  static async search(text, limit = 20) {
    logger.info('MODEL', 'aggregate text search');
    const documents = await collection().aggregate([
      { $match: { $text: { $search: text }, deleted_at: null } },
      { $addFields: { score: { $meta: 'textScore' } } },
      { $sort: { score: { $meta: 'textScore' } } },
      { $limit: limit },
      { $project: { passwordHash: 0, deleted_at: 0 } },
    ]).toArray();
    return documents.map((document) => ({ ...document, score: Number(document.score.toFixed(2)) }));
  }

  static async stats() {
    logger.info('MODEL', 'aggregate stats');
    const [result] = await collection().aggregate([
      { $match: { deleted_at: null } },
      {
        $facet: {
          summary: [{ $group: { _id: null, total: { $sum: 1 }, averageAge: { $avg: '$age' } } }],
          byGroup: [{ $group: { _id: '$group_name', count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
          byCourse: [{ $group: { _id: '$course', count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
        },
      },
    ]).toArray();

    const summary = result.summary[0] || { total: 0, averageAge: 0 };
    const toObject = (rows) => Object.fromEntries(rows.filter((row) => row._id != null).map((row) => [String(row._id), row.count]));

    return {
      total: summary.total,
      averageAge: Number((summary.averageAge || 0).toFixed(1)),
      byGroup: toObject(result.byGroup),
      byCourse: toObject(result.byCourse),
    };
  }
}

module.exports = User;
