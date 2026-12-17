require('dotenv').config();
const mysql = require('mysql2/promise');

const GROUP = process.env.GROUP_NAME || 'ББМО-01-23';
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
const section = (title) => console.log(`\n=== ${title} ===`);
const line = (row) => `  id=${row.id}, name=${row.name}, group=${row.group_name}, grade=${row.grade === null ? 'NULL' : row.grade.toFixed(2)}`;

const DDL = `CREATE TABLE students (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  group_name VARCHAR(20) NOT NULL,
  course INT NOT NULL,
  grade DECIMAL(3,2),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

const createTable = async (pool) => {
  section('Creating table');
  await pool.query('DROP TABLE IF EXISTS students');
  await pool.query(DDL);
  const [columns] = await pool.query('DESCRIBE students');
  ok('Table students created');
  columns.forEach((column) => console.log(`  ${column.Field} — ${column.Type}${column.Null === 'NO' ? ', NOT NULL' : ''}${column.Key === 'PRI' ? ', PRIMARY KEY' : ''}`));
  console.log(`  engine: InnoDB, charset: utf8mb4`);
};

const insertRows = async (pool) => {
  section('INSERT');
  const [one] = await pool.query(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?)',
    ['Иван', GROUP, 2, 4.5],
  );
  ok(`Inserted student: id=${one.insertId}, affectedRows=${one.affectedRows}`);

  const [many] = await pool.query(
    'INSERT INTO students (name, group_name, course, grade) VALUES ?',
    [[['Мария', GROUP, 2, 3.8], ['Пётр', GROUP, 1, 4.2], ['Ольга', GROUP, 3, 4.7]]],
  );
  ok(`Inserted 3 students: affectedRows=${many.affectedRows}`);

  const [rest] = await pool.query(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?), (?, ?, ?, ?)',
    ['Сергей', GROUP, 1, 3.5, 'Анна', GROUP, 4, 4.9],
  );
  ok(`Inserted 2 students: affectedRows=${rest.affectedRows}`);
};

const selectRows = async (pool) => {
  section('SELECT');
  const [all] = await pool.query('SELECT * FROM students');
  console.log('All students:');
  all.forEach((row) => console.log(line(row)));

  const [byGroup] = await pool.query('SELECT * FROM students WHERE group_name = ?', [GROUP]);
  console.log(`Students of group ${GROUP} (sorted by grade):`);
  const [sorted] = await pool.query('SELECT * FROM students WHERE group_name = ? ORDER BY grade DESC', [GROUP]);
  sorted.forEach((row) => console.log(line(row)));
  console.log(`  total in group: ${byGroup.length}`);

  console.log('Pagination (LIMIT 2 OFFSET 0):');
  const [page] = await pool.query('SELECT * FROM students ORDER BY id LIMIT ? OFFSET ?', [2, 0]);
  page.forEach((row) => console.log(line(row)));
  console.log('Pagination (LIMIT 2 OFFSET 2):');
  const [page2] = await pool.query('SELECT * FROM students ORDER BY id LIMIT ? OFFSET ?', [2, 2]);
  page2.forEach((row) => console.log(line(row)));
};

const updateRow = async (pool) => {
  section('UPDATE');
  const [first] = await pool.query('SELECT id FROM students ORDER BY id LIMIT 1');
  const id = first[0].id;
  const [updated] = await pool.query('UPDATE students SET grade = ? WHERE id = ?', [4.9, id]);
  ok(`Updated student id=${id}: affectedRows=${updated.affectedRows}, changedRows=${updated.changedRows}`);
  const [repeated] = await pool.query('UPDATE students SET grade = ? WHERE id = ?', [4.9, id]);
  ok(`Repeated update: affectedRows=${repeated.affectedRows}, changedRows=${repeated.changedRows}`);
};

const deleteRows = async (pool) => {
  section('DELETE');
  const [demo] = await pool.query(
    'INSERT INTO students (name, group_name, course, grade) VALUES (?, ?, ?, ?), (?, ?, ?, ?)',
    ['Демо-1', 'ББМО-02-23', 1, 3.0, 'Демо-2', 'ББМО-02-23', 1, 3.1],
  );
  console.log(`  prepared group ББМО-02-23: inserted=${demo.affectedRows}`);

  const [first] = await pool.query('SELECT id FROM students ORDER BY id LIMIT 1');
  const [removed] = await pool.query('DELETE FROM students WHERE id = ?', [first[0].id]);
  ok(`Deleted student id=${first[0].id}: affectedRows=${removed.affectedRows}`);

  const [groupRemoved] = await pool.query('DELETE FROM students WHERE group_name = ?', ['ББМО-02-23']);
  ok(`Deleted all students of group ББМО-02-23 (carefully!): affectedRows=${groupRemoved.affectedRows}`);
};

const injectionDemo = async (pool) => {
  section('SQL injection protection');
  const payload = "1' OR '1'='1";
  const [safe] = await pool.query('SELECT * FROM students WHERE id = ?', [payload]);
  ok(`Parameterized query without bypass: returned ${safe.length} rows (payload treated as data)`);

  await pool.query('DROP TABLE IF EXISTS injection_demo');
  await pool.query('CREATE TABLE injection_demo (id INT PRIMARY KEY, note VARCHAR(50)) ENGINE=InnoDB');
  await pool.query('INSERT INTO injection_demo VALUES (1, ?)', ['safe row']);
  ok('Temporary table injection_demo created');

  const dropPayload = "x'; DROP TABLE injection_demo; #";
  await pool.query('SELECT * FROM injection_demo WHERE note = ?', [dropPayload]);
  const [safeTables] = await pool.query("SHOW TABLES LIKE 'injection_demo'");
  ok(`Parameterized query is safe: table exists = ${safeTables.length === 1}`);

  const unsafe = await mysql.createConnection({ ...config, multipleStatements: true });
  try {
    await unsafe.query(`SELECT * FROM injection_demo WHERE note = '${dropPayload}'`);
  } catch (error) {
    console.log(`  raw error: ${error.code}`);
  }
  const [unsafeTables] = await unsafe.query("SHOW TABLES LIKE 'injection_demo'");
  if (unsafeTables.length === 0) {
    fail('Concatenation would lead to dropping the table');
  }
  await unsafe.end();
  await pool.query('DROP TABLE IF EXISTS injection_demo');
};

const main = async () => {
  const pool = mysql.createPool({ ...config, connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10) });
  pool.on('error', (error) => console.log(`[POOL ERROR] ${error.code}`));
  try {
    await createTable(pool);
    await insertRows(pool);
    await selectRows(pool);
    await updateRow(pool);
    await deleteRows(pool);
    await injectionDemo(pool);
    const [remaining] = await pool.query('SELECT COUNT(*) AS total FROM students');
    console.log(`\nTotal students after all operations: ${remaining[0].total}`);
  } catch (error) {
    fail(`[${error.code}] ${error.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

main();
