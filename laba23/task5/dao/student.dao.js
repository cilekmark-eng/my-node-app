const { ObjectId } = require('mongodb');
const db = require('../config/db');
const config = require('../config');
const schema = require('../models/student.schema');

function toObjectId(id) {
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

class StudentDAO {
  get collection() {
    return db.getDb().collection(config.collection);
  }

  async drop() {
    await this.collection.drop().catch(() => {});
  }

  async ensureCollection() {
    const database = db.getDb();
    const options = { validator: { $jsonSchema: schema }, validationLevel: 'strict', validationAction: 'error' };
    const existing = await database.listCollections({ name: config.collection }).toArray();
    if (existing.length === 0) {
      await database.createCollection(config.collection, options);
      return 'created';
    }
    await database.command(Object.assign({ collMod: config.collection }, options));
    return 'updated';
  }

  async ensureIndexes() {
    const collection = this.collection;
    await collection.createIndex({ group_name: 1 });
    await collection.createIndex({ group_name: 1, grade: -1 });
    await collection.createIndex({ email: 1 }, { unique: true, sparse: true });
    await collection.createIndex({ name: 'text' });
    return (await collection.indexes()).map((index) => index.name);
  }

  async countAll(filter = {}) {
    return this.collection.countDocuments(filter);
  }

  async create(data) {
    const document = Object.assign({}, data, { created_at: data.created_at || new Date() });
    const result = await this.collection.insertOne(document);
    return Object.assign({ _id: result.insertedId }, document);
  }

  async findById(id) {
    const oid = toObjectId(id);
    if (!oid) {
      return null;
    }
    return this.collection.findOne({ _id: oid });
  }

  async findAll(options = {}) {
    const page = Math.max(Number(options.page) || 1, 1);
    const limit = Math.min(Math.max(Number(options.limit) || 20, 1), 200);
    const sortField = options.sort || 'created_at';
    const direction = options.order === 'asc' ? 1 : -1;
    const filter = options.filter || {};
    const [data, total] = await Promise.all([
      this.collection.find(filter).sort({ [sortField]: direction }).skip((page - 1) * limit).limit(limit).toArray(),
      this.collection.countDocuments(filter),
    ]);
    return {
      data,
      pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    };
  }

  async update(id, data) {
    const oid = toObjectId(id);
    if (!oid) {
      return { matchedCount: 0, modifiedCount: 0 };
    }
    return this.collection.updateOne({ _id: oid }, { $set: Object.assign({}, data, { updated_at: new Date() }) });
  }

  async delete(id) {
    const oid = toObjectId(id);
    if (!oid) {
      return { deletedCount: 0 };
    }
    return this.collection.deleteOne({ _id: oid });
  }

  async search(query) {
    return this.collection
      .find(
        { $text: { $search: query } },
        { projection: { name: 1, group_name: 1, course: 1, grade: 1, score: { $meta: 'textScore' } } }
      )
      .sort({ score: { $meta: 'textScore' } })
      .limit(50)
      .toArray();
  }

  async getStats() {
    const overall = await this.collection
      .aggregate([
        { $group: { _id: null, total: { $sum: 1 }, averageGrade: { $avg: '$grade' } } },
        { $project: { _id: 0, total: 1, averageGrade: { $round: ['$averageGrade', 2] } } },
      ])
      .toArray();
    const groupRows = await this.collection
      .aggregate([
        { $group: { _id: '$group_name', students: { $sum: 1 }, averageGrade: { $avg: '$grade' } } },
        { $sort: { _id: 1 } },
      ])
      .toArray();
    const courseRows = await this.collection
      .aggregate([{ $group: { _id: '$course', students: { $sum: 1 } } }, { $sort: { _id: 1 } }])
      .toArray();

    const byGroup = {};
    const averageByGroup = {};
    for (const row of groupRows) {
      byGroup[row._id] = row.students;
      averageByGroup[row._id] = Number(row.averageGrade.toFixed(2));
    }
    const byCourse = {};
    for (const row of courseRows) {
      byCourse[row._id] = row.students;
    }
    return {
      total: overall.length ? overall[0].total : 0,
      averageGrade: overall.length ? overall[0].averageGrade : 0,
      byGroup,
      averageByGroup,
      byCourse,
    };
  }

  async batchCreate(items) {
    const session = db.getClient().startSession();
    try {
      session.startTransaction();
      const documents = items.map((item) => Object.assign({}, item, { created_at: item.created_at || new Date() }));
      const result = await this.collection.insertMany(documents, { session, ordered: true });
      await session.commitTransaction();
      return { inserted: result.insertedCount, ids: Object.values(result.insertedIds) };
    } catch (error) {
      await session.abortTransaction().catch(() => {});
      throw error;
    } finally {
      await session.endSession();
    }
  }
}

module.exports = new StudentDAO();
