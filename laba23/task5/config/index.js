require('dotenv').config();

module.exports = {
  mongoUri: process.env.MONGO_URI,
  dbName: process.env.MONGO_DB || 'bbmo_01_23',
  groupName: process.env.GROUP_NAME || 'ББМО-01-23',
  port: Number(process.env.PORT || 3000),
  wsPort: Number(process.env.WS_PORT || 3001),
  cacheTtl: Number(process.env.CACHE_TTL || 60),
  collection: 'students',
};
