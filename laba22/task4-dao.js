require('dotenv').config();
const mysql = require('mysql2/promise');
const { StudentDAO } = require('./student-dao');

const GROUP = process.env.GROUP_NAME || 'ББМО-01-23';
const GROUPS = [GROUP, 'ББМО-02-23', 'ББМО-03-23'];
const SEED_TOTAL = 99;

const config = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'student',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'bbmo_01_23',
  charset: 'utf8mb4',
  decimalNumbers: true,
};

const ok = (message) => console.log(`\u2714 ${message}`);
const fail = (message) => console.log(`\u2716 ${message}`);
const section = (title) => console.log(`\n--- ${title} ---`);
const line = (row) => `  id=${row.id}, name=${row.name}, group=${row.group_name}, grade=${row.grade === null ? 'NULL' : row.grade.toFixed(2)}`;

const FIRST = ['Мария', 'Пётр', 'Ольга', 'Сергей', 'Анна', 'Дмитрий', 'Елена', 'Алексей', 'Татьяна', 'Николай'];
const LAST = ['Иванов', 'Петров', 'Сидоров', 'Смирнова', 'Кузнецов', 'Попова', 'Волков', 'Соколова', 'Морозов', 'Лебедева'];

const DDL = `CREATE TABLE students (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  group_name VARCHAR(20) NOT NULL,
  course INT NOT NULL,
  grade DECIMAL(3,2),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

const adminPool = () => mysql.createPool({ ...config, connectionLimit: 4 });

const resetTable = async (pool) => {
  await pool.query('DROP TABLE IF EXISTS students');
  await pool.query(DDL);
};

const seed = async (pool) => {
  const rows = [];
  for (let i = 0; i < SEED_TOTAL; i += 1) {
    const groupName = i < 39 ? GROUPS[0] : i < 74 ? GROUPS[1] : GROUPS[2];
    const course = i < 30 ? 1 : i < 64 ? 2 : i < 84 ? 3 : 4;
    const grade = Number((2.5 + ((i * 29) % 26) / 10).toFixed(2));
    const name = `${FIRST[i % 10]} ${LAST[Math.floor(i / 10) % 10]}`;
    rows.push([name, groupName, course, grade]);
  }
  rows[0][0] = 'Иван Иванов';
  rows[0][3] = 2.5;
  rows[17][0] = 'Иван Петров';
  rows[17][3] = 5.0;
  await pool.query('INSERT INTO students (name, group_name, course, grade) VALUES ?', [rows]);
};

const createDemo = async (dao) => {
  section('Create with validation');
  const created = await dao.create({ name: 'Иван', group_name: GROUP, course: 2, grade: 4.5 });
  ok(`Created: id=${created.id}, name=${created.name}`);

  try {
    await dao.create({ name: 'A', group_name: GROUP, course: 2 });
  } catch (error) {
    fail(`Error: ${error.message}`);
  }

  try {
    await dao.create({ name: 'Valid Name', group_name: 'GROUP-1', course: 2 });
  } catch (error) {
    fail(`Error: ${error.message}`);
  }

  try {
    await dao.create({ name: 'Valid Name', group_name: GROUP, course: 9 });
  } catch (error) {
    fail(`Error: ${error.message}`);
  }
};

const paginationDemo = async (dao) => {
  section('Pagination');
  const first = await dao.findAll({ limit: 5, offset: 0 });
  console.log(`findAll({ limit: 5, offset: 0 }):`);
  console.log(`  total: ${first.pagination.total}, page: ${first.pagination.page}/${first.pagination.pages}`);
  first.data.forEach((row) => console.log(line(row)));

  const second = await dao.findAll({ limit: 5, offset: 5, sort: 'grade_desc' });
  console.log(`findAll({ limit: 5, offset: 5, sort: 'grade_desc' }):`);
  console.log(`  total: ${second.pagination.total}, page: ${second.pagination.page}/${second.pagination.pages}`);
  second.data.forEach((row) => console.log(line(row)));
};

const filtersDemo = async (dao) => {
  section('Filters');
  const byGroupCourse = await dao.findAll({ group_name: GROUP, course: 2, limit: 1000 });
  console.log(`findAll({ group_name: '${GROUP}', course: 2 }): found ${byGroupCourse.data.length} students`);

  const byGrade = await dao.findAll({ grade_min: 4.0, grade_max: 5.0, limit: 1000 });
  console.log(`findAll({ grade_min: 4.0, grade_max: 5.0 }): found ${byGrade.data.length} students`);

  const combined = await dao.findAll({ group_name: GROUPS[2], course: 3, grade_min: 4.0, limit: 1000 });
  console.log(`findAll({ group_name: '${GROUPS[2]}', course: 3, grade_min: 4.0 }): found ${combined.data.length} students`);

  const byName = await dao.findAll({ sort: 'name_asc', limit: 3 });
  console.log(`findAll({ sort: 'name_asc', limit: 3 }):`);
  byName.data.forEach((row) => console.log(`  id=${row.id}, name=${row.name}`));
};

const searchDemo = async (dao) => {
  section('Search');
  const found = await dao.search('Иван');
  console.log(`search('Иван'): found ${found.length} students`);
  found.forEach((row) => console.log(`  id=${row.id}, name=${row.name}`));
};

const statsDemo = async (dao) => {
  section('Statistics');
  const stats = await dao.getStats();
  console.log(`Total students: ${stats.total}`);
  console.log(`Average grade: ${stats.averageGrade}`);
  console.log(`Min grade: ${Number(stats.minGrade).toFixed(2)}`);
  console.log(`Max grade: ${Number(stats.maxGrade).toFixed(2)}`);
  console.log('By groups:');
  Object.entries(stats.byGroup).forEach(([group, total]) => console.log(`  ${group}: ${total}`));
  console.log('By courses:');
  Object.entries(stats.byCourse).forEach(([course, total]) => console.log(`  ${course} course: ${total}`));
};

const structureDemo = () => {
  console.log('class StudentDAO');
  console.log('  constructor(db)');
  console.log('  validateName(value)      → string (2..100 chars)');
  console.log('  validateGroup(value)     → string (ББМО-XX-XX)');
  console.log('  validateCourse(value)    → integer (1..4)');
  console.log('  validateGrade(value)     → number (0..5) | null');
  console.log('  validate(data, partial)  → object');
  console.log('  buildWhere(filters)      → { clause, params }');
  console.log('  async create(data)       → student');
  console.log('  async findById(id)       → student');
  console.log('  async findAll(options)   → { data, pagination }');
  console.log('  async update(id, data)   → student & changedRows');
  console.log('  async delete(id)         → { id, affectedRows }');
  console.log('  async search(query)      → student[]');
  console.log('  async getStats()         → { total, averageGrade, byGroup, byCourse }');
};

const main = async () => {
  if (process.argv.includes('--structure')) {
    structureDemo();
    return;
  }

  const pool = adminPool();
  const dao = new StudentDAO({ query: (sql, params) => pool.query(sql, params).then(([rows]) => rows) });
  try {
    console.log(`=== StudentDAO (group ${GROUP}) ===`);
    await resetTable(pool);
    await createDemo(dao);
    await seed(pool);
    await paginationDemo(dao);
    await filtersDemo(dao);
    await searchDemo(dao);
    await statsDemo(dao);
  } catch (error) {
    fail(`[${error.code || 'ERROR'}] ${error.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

main();
