const {
  SORTS,
  validate,
  validatePartial,
  parseListOptions,
  parseId,
  validationError,
  notFoundError,
} = require('../models/student.model');

const buildFilters = (options) => {
  const clauses = [];
  const params = [];
  if (options.group_name !== undefined) {
    clauses.push('group_name = ?');
    params.push(options.group_name);
  }
  if (options.course !== undefined) {
    clauses.push('course = ?');
    params.push(options.course);
  }
  if (options.grade_min !== undefined) {
    clauses.push('grade >= ?');
    params.push(options.grade_min);
  }
  if (options.grade_max !== undefined) {
    clauses.push('grade <= ?');
    params.push(options.grade_max);
  }
  const where = clauses.length === 0 ? '' : `WHERE ${clauses.join(' AND ')}`;
  return { where, params };
};

class StudentService {
  constructor(db) {
    this.db = db;
  }

  async create(data) {
    const payload = validate(data);
    const result = await this.db.query(
      'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
      [payload.name, payload.group_name, payload.course, payload.grade]
    );
    return this.getById(result.insertId);
  }

  async batch(items) {
    if (!Array.isArray(items) || items.length === 0) {
      throw validationError('items must be a non-empty array');
    }
    return this.db.transaction(async (connection) => {
      const created = [];
      for (const item of items) {
        const payload = validate(item);
        const result = await this.db.connectionQuery(
          connection,
          'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
          [payload.name, payload.group_name, payload.course, payload.grade]
        );
        created.push({ id: result.insertId, ...payload });
      }
      return created;
    });
  }

  async getById(rawId) {
    const id = parseId(rawId);
    const rows = await this.db.query('SELECT * FROM students WHERE id = ?', [id]);
    if (rows.length === 0) {
      throw notFoundError(`student ${id} not found`);
    }
    return rows[0];
  }

  async list(query) {
    const options = parseListOptions(query);
    const { where, params } = buildFilters(options);
    const rows = await this.db.query(
      `SELECT * FROM students ${where} ORDER BY ${SORTS[options.sort]} LIMIT ? OFFSET ?`,
      [...params, options.limit, options.offset]
    );
    const [summary] = await this.db.query(
      `SELECT COUNT(*) AS total FROM students ${where}`,
      params
    );
    return {
      items: rows,
      total: summary.total,
      limit: options.limit,
      offset: options.offset,
      sort: options.sort,
    };
  }

  async update(rawId, data) {
    const id = parseId(rawId);
    await this.getById(id);
    const payload = validatePartial(data);
    const fields = Object.keys(payload);
    const assignments = fields.map((field) => `${field} = ?`).join(', ');
    const result = await this.db.query(
      `UPDATE students SET ${assignments} WHERE id = ?`,
      [...fields.map((field) => payload[field]), id]
    );
    const student = await this.getById(id);
    return { ...student, affectedRows: result.affectedRows, changedRows: result.changedRows };
  }

  async remove(rawId) {
    const id = parseId(rawId);
    const result = await this.db.query('DELETE FROM students WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      throw notFoundError(`student ${id} not found`);
    }
    return { id, deleted: result.affectedRows };
  }

  async stats() {
    const [overall] = await this.db.query(
      'SELECT COUNT(*) AS total, AVG(grade) AS avg_grade, MIN(grade) AS min_grade, MAX(grade) AS max_grade FROM students'
    );
    const byGroup = await this.db.query(
      'SELECT group_name, COUNT(*) AS students, AVG(grade) AS avg_grade FROM students GROUP BY group_name ORDER BY group_name'
    );
    const byCourse = await this.db.query(
      'SELECT course, COUNT(*) AS students, AVG(grade) AS avg_grade FROM students GROUP BY course ORDER BY course'
    );
    return {
      total: overall.total,
      avgGrade: overall.avg_grade === null ? null : Number(overall.avg_grade.toFixed(2)),
      minGrade: overall.min_grade,
      maxGrade: overall.max_grade,
      byGroup,
      byCourse,
    };
  }
}

module.exports = { StudentService };
