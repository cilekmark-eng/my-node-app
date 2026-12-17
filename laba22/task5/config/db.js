const mysql = require('mysql2/promise');
const config = require('./index');

const createDatabase = () => {
  const pool = mysql.createPool(config.db);
  const metrics = { queries: 0, totalTime: 0, errors: 0 };

  pool.on('error', (error) => {
    console.error(`[POOL ERROR] ${error.code}`);
  });

  const track = (sql, elapsedMs, failed) => {
    metrics.queries += 1;
    metrics.totalTime += elapsedMs;
    if (failed) {
      metrics.errors += 1;
    }
    const stamp = new Date().toISOString().slice(0, 19).replace('T', ' ');
    console.log(`[${stamp}] [${config.app.groupName}] ${sql.replace(/\s+/g, ' ').trim()} (${elapsedMs.toFixed(1)}ms)`);
  };

  const query = async (sql, params = []) => {
    const started = process.hrtime.bigint();
    try {
      const [rows] = await pool.query(sql, params);
      track(sql, Number(process.hrtime.bigint() - started) / 1e6, false);
      return rows;
    } catch (error) {
      track(sql, Number(process.hrtime.bigint() - started) / 1e6, true);
      throw error;
    }
  };

  const connectionQuery = async (connection, sql, params = []) => {
    const started = process.hrtime.bigint();
    try {
      const [rows] = await connection.query(sql, params);
      track(sql, Number(process.hrtime.bigint() - started) / 1e6, false);
      return rows;
    } catch (error) {
      track(sql, Number(process.hrtime.bigint() - started) / 1e6, true);
      throw error;
    }
  };

  const transaction = async (handler) => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      track('BEGIN TRANSACTION', 0, false);
      const result = await handler(connection);
      await connection.commit();
      track('COMMIT', 0, false);
      return result;
    } catch (error) {
      await connection.rollback();
      track('ROLLBACK', 0, true);
      throw error;
    } finally {
      connection.release();
    }
  };

  return { pool, metrics, query, connectionQuery, transaction, close: () => pool.end() };
};

module.exports = { createDatabase };
