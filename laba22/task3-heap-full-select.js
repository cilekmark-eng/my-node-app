require('dotenv').config();
const mysql = require('mysql2/promise');

const config = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'student',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'bbmo_01_23',
  charset: 'utf8mb4',
};

const main = async () => {
  const pool = mysql.createPool(config);
  const [rows] = await pool.query('SELECT * FROM big_data');
  console.log(`[FULL] Loaded ${rows.length} rows into memory at once`);
  console.log(`[FULL] heapUsed: ${(process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1)} MB`);
  await pool.end();
};

main();
