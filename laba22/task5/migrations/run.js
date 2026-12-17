require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../config');

const dir = __dirname;

const listFiles = (suffix) =>
  fs
    .readdirSync(dir)
    .filter((file) => file.endsWith(suffix))
    .sort();

const splitStatements = (sql) =>
  sql
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);

const runFiles = async (connection, files, label) => {
  for (const file of files) {
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    for (const statement of splitStatements(sql)) {
      await connection.query(statement);
    }
    console.log(`[${label}] ${file}`);
  }
};

const main = async () => {
  const action = process.argv[2] || 'up';
  const connection = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    charset: config.db.charset,
    multipleStatements: true,
  });
  try {
    if (action === 'up') {
      await runFiles(connection, listFiles('.sql').filter((f) => !f.endsWith('.down.sql')), 'UP');
    } else if (action === 'rollback') {
      await runFiles(connection, listFiles('.down.sql').reverse(), 'DOWN');
    } else {
      console.log(`unknown action: ${action}`);
    }
  } finally {
    await connection.end();
  }
};

main().catch((error) => {
  console.error(`[MIGRATION ERROR] ${error.code || error.name}: ${error.message}`);
  process.exit(1);
});
