class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.code = 'VALIDATION_ERROR';
  }
}

class NotFoundError extends Error {
  constructor(message) {
    super(message);
    this.name = 'NotFoundError';
    this.code = 'NOT_FOUND';
  }
}

const GROUP_PATTERN = /^(ББМО|BBMO)-\d{2}-\d{2}$/u;

const SORTS = {
  name_asc: 'name ASC',
  name_desc: 'name DESC',
  grade_asc: 'grade ASC',
  grade_desc: 'grade DESC',
  created_at_asc: 'created_at ASC',
  created_at_desc: 'created_at DESC',
  id_asc: 'id ASC',
  id_desc: 'id DESC',
};

class StudentDAO {
  constructor(db) {
    this.db = db;
  }

  static get sorts() {
    return Object.keys(SORTS);
  }

  validateName(value) {
    if (typeof value !== 'string') {
      throw new ValidationError('name is required');
    }
    const trimmed = value.trim();
    if (trimmed.length < 2 || trimmed.length > 100) {
      throw new ValidationError('name is too short (min. 2 symbols) or too long (max. 100)');
    }
    return trimmed;
  }

  validateGroup(value) {
    if (typeof value !== 'string' || !GROUP_PATTERN.test(value.trim())) {
      throw new ValidationError('group_name does not match format ББМО-XX-XX');
    }
    return value.trim();
  }

  validateCourse(value) {
    const course = Number(value);
    if (!Number.isInteger(course) || course < 1 || course > 4) {
      throw new ValidationError('course must be an integer from 1 to 4');
    }
    return course;
  }

  validateGrade(value) {
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const grade = Number(value);
    if (Number.isNaN(grade) || grade < 0 || grade > 5) {
      throw new ValidationError('grade must be between 0 and 5 or NULL');
    }
    return grade;
  }

  validate(data, partial = false) {
    const result = {};
    if (!partial || data.name !== undefined) {
      result.name = this.validateName(data.name);
    }
    if (!partial || data.group_name !== undefined) {
      result.group_name = this.validateGroup(data.group_name);
    }
    if (!partial || data.course !== undefined) {
      result.course = this.validateCourse(data.course);
    }
    if (data.grade !== undefined) {
      result.grade = this.validateGrade(data.grade);
    } else if (!partial) {
      result.grade = null;
    }
    return result;
  }

  async create(data) {
    const payload = this.validate(data, false);
    const result = await this.db.query(
      'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
      [payload.name, payload.group_name, payload.course, payload.grade],
    );
    return this.findById(result.insertId);
  }

  async findById(id) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      throw new ValidationError('id must be a positive integer');
    }
    const rows = await this.db.query(
      'SELECT id, name, group_name, course, grade, created_at FROM students WHERE id = ?',
      [numericId],
    );
    if (rows.length === 0) {
      throw new NotFoundError(`student with id=${numericId} not found`);
    }
    return rows[0];
  }

  buildWhere(filters) {
    const conditions = [];
    const params = [];
    if (filters.group_name !== undefined) {
      conditions.push('group_name = ?');
      params.push(this.validateGroup(filters.group_name));
    }
    if (filters.course !== undefined) {
      conditions.push('course = ?');
      params.push(this.validateCourse(filters.course));
    }
    if (filters.grade_min !== undefined) {
      conditions.push('grade >= ?');
      params.push(this.validateGrade(filters.grade_min));
    }
    if (filters.grade_max !== undefined) {
      conditions.push('grade <= ?');
      params.push(this.validateGrade(filters.grade_max));
    }
    return { clause: conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '', params };
  }

  async findAll(options = {}) {
    const limit = Number.isInteger(options.limit) && options.limit > 0 ? Math.min(options.limit, 1000) : 10;
    const offset = Number.isInteger(options.offset) && options.offset >= 0 ? options.offset : 0;
    const order = SORTS[options.sort] || SORTS.id_asc;
    const where = this.buildWhere(options);

    const totalRows = await this.db.query(`SELECT COUNT(*) AS total FROM students${where.clause}`, where.params);
    const total = totalRows[0].total;
    const data = await this.db.query(
      `SELECT id, name, group_name, course, grade, created_at FROM students${where.clause} ORDER BY ${order} LIMIT ? OFFSET ?`,
      [...where.params, limit, offset],
    );
    const pages = Math.max(1, Math.ceil(total / limit));
    const page = Math.floor(offset / limit) + 1;

    return {
      data,
      pagination: { total, limit, offset, page, pages },
    };
  }

  async update(id, data) {
    const numericId = Number(id);
    const payload = this.validate(data, true);
    const fields = Object.keys(payload);
    if (fields.length === 0) {
      throw new ValidationError('no fields to update');
    }
    const assignments = fields.map((field) => `${field} = ?`).join(', ');
    const values = fields.map((field) => payload[field]);
    const result = await this.db.query(`UPDATE students SET ${assignments} WHERE id = ?`, [...values, numericId]);
    if (result.affectedRows === 0) {
      throw new NotFoundError(`student with id=${numericId} not found`);
    }
    return { ...(await this.findById(numericId)), changedRows: result.changedRows };
  }

  async delete(id) {
    const numericId = Number(id);
    const result = await this.db.query('DELETE FROM students WHERE id = ?', [numericId]);
    if (result.affectedRows === 0) {
      throw new NotFoundError(`student with id=${numericId} not found`);
    }
    return { id: numericId, affectedRows: result.affectedRows };
  }

  async search(query) {
    if (typeof query !== 'string' || query.trim().length === 0) {
      throw new ValidationError('search query must not be empty');
    }
    const pattern = `${query.trim()}%`;
    return this.db.query(
      'SELECT id, name, group_name, course, grade FROM students WHERE name LIKE ? ORDER BY name LIMIT 50',
      [pattern],
    );
  }

  async getStats() {
    const totals = await this.db.query(
      'SELECT COUNT(*) AS total, ROUND(AVG(grade), 2) AS averageGrade, MIN(grade) AS minGrade, MAX(grade) AS maxGrade FROM students',
    );
    const byGroup = await this.db.query(
      'SELECT group_name, COUNT(*) AS total FROM students GROUP BY group_name ORDER BY group_name',
    );
    const byCourse = await this.db.query(
      'SELECT course, COUNT(*) AS total FROM students GROUP BY course ORDER BY course',
    );
    return {
      total: totals[0].total,
      averageGrade: totals[0].averageGrade,
      minGrade: totals[0].minGrade,
      maxGrade: totals[0].maxGrade,
      byGroup: byGroup.reduce((acc, row) => ({ ...acc, [row.group_name]: row.total }), {}),
      byCourse: byCourse.reduce((acc, row) => ({ ...acc, [row.course]: row.total }), {}),
    };
  }
}

module.exports = { StudentDAO, ValidationError, NotFoundError };
