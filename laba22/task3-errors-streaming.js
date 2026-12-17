require('dotenv').config();
const mysql = require('mysql2');

const GROUP = process.env.GROUP_NAME || 'ББМО-01-23';
const ROWS_TOTAL = 100000;
const BATCH_SIZE = 1000;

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
const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const describeError = (error, portOverride) => {
  switch (error.code) {
    case 'ECONNREFUSED':
      return `[ECONNREFUSED] Server is unreachable: ${config.host}:${portOverride || config.port}`;
    case 'ER_ACCESS_DENIED_ERROR':
      return `[ER_ACCESS_DENIED_ERROR] Wrong password for user ${config.user}`;
    case 'ER_PARSE_ERROR':
      return `[ER_PARSE_ERROR] Syntax error: ${error.sql ? error.sql.trim() : 'n/a'}`;
    case 'ER_DUP_ENTRY':
      return `[ER_DUP_ENTRY] Duplicate key: ${error.sqlMessage ? error.sqlMessage.split("'")[1] : 'n/a'}`;
    case 'ER_BAD_NULL_ERROR':
      return `[ER_BAD_NULL_ERROR] NULL in NOT NULL column: ${error.sqlMessage ? error.sqlMessage.split("'")[1] : 'n/a'}`;
    case 'ER_NO_REFERENCED_ROW':
      return `[ER_NO_REFERENCED_ROW] Foreign key constraint violation`;
    case 'PROTOCOL_CONNECTION_LOST':
      return `[PROTOCOL_CONNECTION_LOST] Connection to the server was lost`;
    default:
      return `[${error.code || 'UNKNOWN'}] ${error.message}`;
  }
};

const STUDENTS_DDL = `CREATE TABLE IF NOT EXISTS students (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  group_name VARCHAR(20) NOT NULL,
  course INT NOT NULL,
  grade DECIMAL(3,2),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

const errorCategories = async (pool) => {
  section('Error categories');
  const promise = pool.promise();

  const hostConnection = mysql.createConnection({ ...config, port: 9999, connectTimeout: 2500 });
  try {
    await new Promise((resolve, reject) => hostConnection.query('SELECT 1', (error) => (error ? reject(error) : resolve())));
  } catch (error) {
    console.log(describeError(error, 9999));
  }

  const badPassword = mysql.createConnection({ ...config, password: `${config.password}_wrong` });
  try {
    await new Promise((resolve, reject) => badPassword.query('SELECT 1', (error) => (error ? reject(error) : resolve())));
  } catch (error) {
    console.log(describeError(error));
  }

  try {
    await promise.query('SELECT * FROM students WHERE');
  } catch (error) {
    console.log(describeError(error));
  }

  await promise.query('DROP TABLE IF EXISTS errors_dup');
  await promise.query('CREATE TABLE errors_dup (id INT PRIMARY KEY, name VARCHAR(50)) ENGINE=InnoDB');
  await promise.query('INSERT INTO errors_dup (id, name) VALUES (1, ?)', ['first']);
  try {
    await promise.query('INSERT INTO errors_dup (id, name) VALUES (1, ?)', ['second']);
  } catch (error) {
    console.log(describeError(error));
  }

  try {
    await promise.query('INSERT INTO students (name, group_name, course) VALUES (?, ?, ?)', [null, GROUP, 1]);
  } catch (error) {
    console.log(describeError(error));
  }

  await promise.query('DROP TABLE IF EXISTS children_ref');
  await promise.query('DROP TABLE IF EXISTS parents_ref');
  await promise.query('CREATE TABLE parents_ref (id INT PRIMARY KEY, title VARCHAR(50)) ENGINE=InnoDB');
  await promise.query(
    'CREATE TABLE children_ref (id INT PRIMARY KEY, parent_id INT, FOREIGN KEY (parent_id) REFERENCES parents_ref(id)) ENGINE=InnoDB',
  );
  await promise.query('INSERT INTO parents_ref (id, title) VALUES (1, ?)', ['parent']);
  try {
    await promise.query('INSERT INTO children_ref (id, parent_id) VALUES (1, ?)', [777]);
  } catch (error) {
    console.log(describeError(error));
  }
};

const poolErrorHandling = async (state) => {
  section('Pool error handling');
  const handler = (error) => {
    console.log(`[POOL ERROR] ${error.code}`);
    if (error.code === 'PROTOCOL_CONNECTION_LOST') {
      console.log('[POOL] Critical error, recreating pool...');
      const broken = state.pool;
      state.pool = mysql.createPool({ ...config, connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10) });
      state.pool.on('error', handler);
      state.pool.on('connection', (connection) => connection.on('error', handler));
      broken.end(() => {});
      ok('Pool recreated');
    }
  };

  state.pool.on('error', handler);
  state.pool.on('connection', (connection) => connection.on('error', handler));

  const connection = await new Promise((resolve, reject) => {
    state.pool.getConnection((error, acquired) => (error ? reject(error) : resolve(acquired)));
  });
  connection.on('error', handler);
  connection.stream.destroy();
  await new Promise((resolve) => setTimeout(resolve, 800));

  const [rows] = await state.pool.promise().query('SELECT COUNT(*) AS total FROM students');
  ok(`Pool still serves queries, students count = ${rows[0].total}`);
};

const generateBigData = async (pool) => {
  section('Streaming query');
  const promise = pool.promise();
  await promise.query('DROP TABLE IF EXISTS big_data');
  await promise.query(`CREATE TABLE big_data (
    id INT PRIMARY KEY AUTO_INCREMENT,
    value INT NOT NULL,
    label VARCHAR(32) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  const started = Date.now();
  for (let batch = 0; batch < ROWS_TOTAL / BATCH_SIZE; batch += 1) {
    const rows = [];
    for (let i = 0; i < BATCH_SIZE; i += 1) {
      const number = batch * BATCH_SIZE + i;
      rows.push([number, `row-${number}`]);
    }
    await promise.query('INSERT INTO big_data (value, label) VALUES ?', [rows]);
  }
  const [count] = await promise.query('SELECT COUNT(*) AS total FROM big_data');
  ok(`Generated ${count[0].total} rows in table big_data in ${(Date.now() - started) / 1000}s`);
};

const streamRead = async (pool) => {
  console.log(`Reading ${ROWS_TOTAL} records...`);
  const started = Date.now();
  const before = process.memoryUsage().heapUsed;
  let peak = before;
  let received = 0;

  await new Promise((resolve, reject) => {
    const stream = pool.query('SELECT * FROM big_data').stream();
    stream.on('data', (row) => {
      received += 1;
      const used = process.memoryUsage().heapUsed;
      if (used > peak) {
        peak = used;
      }
      if (received % (ROWS_TOTAL / 10) === 0) {
        console.log(`[STREAM] Received: ${received} (${(received / ROWS_TOTAL) * 100}%)`);
      }
      if (row && typeof row.destroy === 'function') {
        row.destroy();
      }
    });
    stream.on('end', resolve);
    stream.on('error', reject);
  });

  const elapsed = (Date.now() - started) / 1000;
  ok(`Processed ${received} rows in ${elapsed} sec`);
  console.log(`Peak memory: ${mb(peak - before)}`);
};

const memoryComparison = async () => {
  console.log('\nComparison: SELECT entirely vs .stream()');
  const { spawn } = require('child_process');
  const child = spawn(process.execPath, ['--max-old-space-size=24', 'task3-heap-full-select.js'], {
    cwd: __dirname,
    env: process.env,
  });
  let output = '';
  child.stdout.on('data', (chunk) => {
    output += chunk.toString('utf8');
  });
  child.stderr.on('data', (chunk) => {
    output += chunk.toString('utf8');
  });
  await new Promise((resolve) => {
    child.on('close', (code) => {
      if (code === 0) {
        console.log(output.trim());
      } else {
        const marker = output.split('\n').find((item) => item.includes('heap out of memory')) || 'Fatal error';
        fail(`Error: ${marker.trim()}`);
        console.log(`  Requires ~500 MB memory for ${ROWS_TOTAL} rows`);
      }
      resolve();
    });
  });
};

const transactions = async (pool) => {
  section('Transaction');
  const promise = pool.promise();
  await promise.query('DROP TABLE IF EXISTS transactions_demo');
  await promise.query('CREATE TABLE transactions_demo (id INT PRIMARY KEY, name VARCHAR(50) NOT NULL) ENGINE=InnoDB');

  console.log('Transaction start (commit path)');
  const connection = await promise.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query('INSERT INTO transactions_demo (id, name) VALUES (?, ?)', [1, GROUP]);
    console.log('  INSERT 1 executed');
    await connection.query('INSERT INTO transactions_demo (id, name) VALUES (?, ?)', [2, GROUP]);
    console.log('  INSERT 2 executed');
    await connection.commit();
    ok('COMMIT executed');
  } catch (error) {
    await connection.rollback();
    fail(`Rollback: ${error.code}`);
  } finally {
    connection.release();
  }

  console.log('Transaction start (rollback path)');
  const broken = await promise.getConnection();
  try {
    await broken.beginTransaction();
    await broken.query('INSERT INTO transactions_demo (id, name) VALUES (?, ?)', [10, GROUP]);
    console.log('  INSERT 1 executed');
    await broken.query('INSERT INTO transactions_demo (id, name) VALUES (?, ?)', [11, GROUP]);
    console.log('  INSERT 2 executed');
    await broken.query('INSERT INTO transactions_demo (id, name) VALUES (?, ?)', [10, GROUP]);
    console.log('  INSERT 3 executed');
    await broken.commit();
  } catch (error) {
    console.log(`  INSERT 3 not executed (${error.code})`);
    await broken.rollback();
    ok('Rollback executed');
  } finally {
    broken.release();
    ok('Connection returned to pool');
  }
};

const main = async () => {
  const state = { pool: mysql.createPool({ ...config, connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10) }) };
  try {
    await state.pool.promise().query(STUDENTS_DDL);
    await errorCategories(state.pool);
    await poolErrorHandling(state);
    await generateBigData(state.pool);
    await streamRead(state.pool);
    await memoryComparison();
    await transactions(state.pool);
  } catch (error) {
    fail(describeError(error));
    process.exitCode = 1;
  } finally {
    await state.pool.promise().query('DROP TABLE IF EXISTS children_ref');
    await state.pool.promise().query('DROP TABLE IF EXISTS parents_ref');
    await state.pool.promise().query('DROP TABLE IF EXISTS errors_dup');
    await state.pool.end();
  }
};

main();
