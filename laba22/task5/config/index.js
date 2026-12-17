require('dotenv').config();

module.exports = {
  app: {
    port: Number(process.env.PORT || 3000),
    groupName: process.env.GROUP_NAME || 'ББМО-01-23',
    bodyLimit: '1mb',
  },
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'student',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'bbmo_01_23',
    charset: 'utf8mb4',
    decimalNumbers: true,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
    waitForConnections: true,
  },
  cache: {
    ttl: Number(process.env.DB_CACHE_TTL || 60),
  },
};
