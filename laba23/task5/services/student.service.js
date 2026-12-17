const StudentDAO = require('../dao/student.dao');
const studentModel = require('../models/student.model');
const cache = require('./cache.service');
const { ValidationError, NotFoundError } = require('./errors');
const config = require('../config');

function buildSeed() {
  const groups = [config.groupName, 'ББМО-02-23', 'ББМО-03-23'];
  const names = [
    'Иван Иванов', 'Мария Петрова', 'Пётр Сидоров', 'Анна Кузнецова', 'Олег Смирнов', 'Дмитрий Волков',
    'Елена Морозова', 'Сергей Новиков', 'Татьяна Лебедева', 'Андрей Козлов', 'Ольга Соколова', 'Никита Попов',
  ];
  const students = [];
  for (let i = 0; i < 120; i += 1) {
    students.push({
      name: names[i % names.length],
      group_name: groups[i % groups.length],
      course: (i % 4) + 1,
      grade: Number((2 + (i % 30) / 10).toFixed(1)),
      email: 'seed' + i + '@example.com',
    });
  }
  return students;
}

class StudentService {
  async init() {
    const total = await StudentDAO.countAll({});
    if (total !== 120) {
      await StudentDAO.drop();
    }
    const collectionState = await StudentDAO.ensureCollection();
    const indexes = await StudentDAO.ensureIndexes();
    let seeded = 0;
    if (total !== 120) {
      const result = await StudentDAO.batchCreate(buildSeed());
      seeded = result.inserted;
    }
    cache.invalidate();
    return { collectionState, indexes, seeded };
  }

  async list(options) {
    const key = 'students:list:' + JSON.stringify(options);
    const cached = cache.get(key);
    if (cached) {
      return Object.assign({}, cached, { cache: 'HIT' });
    }
    const result = await StudentDAO.findAll(options);
    cache.set(key, result);
    return Object.assign({}, result, { cache: 'MISS' });
  }

  async get(id) {
    const key = 'students:item:' + id;
    const cached = cache.get(key);
    if (cached) {
      return Object.assign({}, cached, { cache: 'HIT' });
    }
    const document = await StudentDAO.findById(id);
    if (!document) {
      throw new NotFoundError('student ' + id + ' not found');
    }
    cache.set(key, document);
    return Object.assign({}, document, { cache: 'MISS' });
  }

  async create(data) {
    const errors = studentModel.validate(data);
    if (errors.length) {
      throw new ValidationError(errors);
    }
    const created = await StudentDAO.create(studentModel.normalize(data));
    cache.invalidate();
    return created;
  }

  async update(id, data) {
    const errors = studentModel.validate(data, { partial: true });
    if (errors.length) {
      throw new ValidationError(errors);
    }
    const result = await StudentDAO.update(id, studentModel.normalize(data));
    if (result.matchedCount === 0) {
      throw new NotFoundError('student ' + id + ' not found');
    }
    cache.invalidate();
    return { matched: result.matchedCount, modified: result.modifiedCount };
  }

  async remove(id) {
    const result = await StudentDAO.delete(id);
    if (result.deletedCount === 0) {
      throw new NotFoundError('student ' + id + ' not found');
    }
    cache.invalidate();
    return { deleted: result.deletedCount };
  }

  async search(query) {
    if (!query) {
      throw new ValidationError(['query parameter q is required']);
    }
    const data = await StudentDAO.search(query);
    return { query, found: data.length, data };
  }

  async stats() {
    return StudentDAO.getStats();
  }

  async batch(items) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new ValidationError(['body must be a non-empty array of students']);
    }
    const errors = [];
    items.forEach((item, position) => {
      const itemErrors = studentModel.validate(item);
      if (itemErrors.length) {
        errors.push('item ' + position + ': ' + itemErrors.join(', '));
      }
    });
    if (errors.length) {
      throw new ValidationError(errors);
    }
    const result = await StudentDAO.batchCreate(items.map(studentModel.normalize));
    cache.invalidate();
    return { inserted: result.inserted, transaction: 'committed', ids: result.ids };
  }
}

module.exports = new StudentService();
