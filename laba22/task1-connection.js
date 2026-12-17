require('dotenv').config();
const mysql = require('mysql2/promise');

const args = process.argv.slice(2).reduce((acc, item) => {
  const [key, value] = item.replace(/^--/, '').split('=');
  acc[key] = value === undefined ? true : value;
  return acc;
}, {});

const scenario = args.scenario || 'success';
const poolLimit = Number(process.env.DB_CONNECTION_LIMIT || 10);

const baseConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'student',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'bbmo_01_23',
  charset: 'utf8mb4',
};

const ok = (message) => console.log(`\u2714 ${message}`);
const fail = (message) => console.log(`\u2716 ${message}`);
const blank = () => console.log('');

const describeError = (error) => {
  const code = error && error.code ? error.code : 'UNKNOWN';
  if (code === 'ECONNREFUSED') {
    return `[${code}] Server is unreachable: ${baseConfig.host}:${baseConfig.port}`;
  }
  if (code === 'ER_ACCESS_DENIED_ERROR') {
    return `[${code}] Access denied for user '${baseConfig.user}'@'${baseConfig.host}' (using password: YES)`;
  }
  return `[${code}] ${error.message}`;
};

const singleConnection = async () => {
  console.log('=== Single connection (createConnection) ===');
  const connection = await mysql.createConnection(baseConfig);
  const [rows] = await connection.query('SELECT VERSION() AS version, DATABASE() AS db, CURRENT_USER() AS user');
  ok('Connected');
  console.log(`MySQL version: ${rows[0].version}`);
  console.log(`Current database: ${rows[0].db}`);
  console.log(`User: ${rows[0].user}`);
  await connection.end();
  fail('Connection closed');
};

const connectionPool = async () => {
  blank();
  console.log('=== Connection pool (createPool) ===');
  const pool = mysql.createPool({ ...baseConfig, connectionLimit: poolLimit, waitForConnections: true });
  pool.on('error', (error) => console.log(`[POOL ERROR] ${describeError(error)}`));
  const [rows] = await pool.query('SELECT VERSION() AS version, DATABASE() AS db');
  ok(`Pool created (limit: ${poolLimit})`);
  console.log(`MySQL version: ${rows[0].version}`);
  console.log(`Current database: ${rows[0].db}`);
  const holders = [];
  for (let i = 0; i < poolLimit; i += 1) {
    holders.push(pool.getConnection());
  }
  const opened = await Promise.all(holders);
  console.log(`Connections in pool: ${pool.pool._allConnections.length}`);
  opened.forEach((connection) => connection.release());
  ok('Pool is ready to work');
  await pool.end();
};

const authenticationFailure = async () => {
  console.log('=== Connection error: authentication ===');
  try {
    const connection = await mysql.createConnection({
      ...baseConfig,
      password: `${baseConfig.password}_wrong`,
    });
    await connection.end();
    ok('Connected (unexpected)');
  } catch (error) {
    fail(describeError(error));
  }
};

const unreachableHost = async () => {
  console.log('=== Connection error: unavailable host ===');
  const config = { ...baseConfig, host: 'localhost', port: 9999, connectTimeout: 3000 };
  try {
    const connection = await mysql.createConnection(config);
    await connection.end();
    ok('Connected (unexpected)');
  } catch (error) {
    fail(`[${error.code}] Server is unreachable: ${config.host}:${config.port}`);
  }
};

const main = async () => {
  if (scenario === 'auth') {
    await authenticationFailure();
    return;
  }
  if (scenario === 'host') {
    await unreachableHost();
    return;
  }
  try {
    await singleConnection();
    await connectionPool();
  } catch (error) {
    fail(describeError(error));
    process.exitCode = 1;
  }
};

main();
