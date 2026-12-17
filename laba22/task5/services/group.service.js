const { validate } = require('../models/group.model');
const { parseId, notFoundError } = require('../models/student.model');

class GroupService {
  constructor(db) {
    this.db = db;
  }

  async create(data) {
    const payload = validate(data);
    const result = await this.db.query('INSERT INTO groups (name) VALUES (?)', [payload.name]);
    return this.getById(result.insertId);
  }

  async getById(rawId) {
    const id = parseId(rawId);
    const rows = await this.db.query('SELECT * FROM groups WHERE id = ?', [id]);
    if (rows.length === 0) {
      throw notFoundError(`group ${id} not found`);
    }
    return rows[0];
  }

  async list() {
    return this.db.query(
      'SELECT g.id, g.name, g.created_at, COUNT(s.id) AS students FROM groups g LEFT JOIN students s ON s.group_name = g.name GROUP BY g.id, g.name, g.created_at ORDER BY g.name'
    );
  }

  async students(rawId) {
    const group = await this.getById(rawId);
    return this.db.query('SELECT * FROM students WHERE group_name = ? ORDER BY name', [group.name]);
  }

  async remove(rawId) {
    const id = parseId(rawId);
    const result = await this.db.query('DELETE FROM groups WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      throw notFoundError(`group ${id} not found`);
    }
    return { id, deleted: result.affectedRows };
  }
}

module.exports = { GroupService };
