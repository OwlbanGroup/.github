/**
 * PostgreSQL Database Connection Manager
 * Handles connection pooling and query execution for payment ledger
 */

const { Pool } = require('pg');
const { logger, logError, logInfo } = require('../logger');

class PostgresManager {
  constructor() {
    this.pool = null;
    this.isConnected = false;
  }

  /**
   * Initialize PostgreSQL connection pool
   */
  async connect() {
    try {
      const config = {
        host: process.env.POSTGRES_HOST || 'localhost',
        port: parseInt(process.env.POSTGRES_PORT || '5432'),
        database: process.env.POSTGRES_DB || 'blackbox_payments',
        user: process.env.POSTGRES_USER || 'postgres',
        password: process.env.POSTGRES_PASSWORD || 'postgres',
        max: parseInt(process.env.POSTGRES_POOL_MAX || '20'),
        idleTimeoutMillis: parseInt(process.env.POSTGRES_IDLE_TIMEOUT || '30000'),
        connectionTimeoutMillis: parseInt(process.env.POSTGRES_CONNECTION_TIMEOUT || '2000'),
        ssl: process.env.POSTGRES_SSL === 'true' ? {
          rejectUnauthorized: false
        } : false
      };

      this.pool = new Pool(config);

      // Test connection
      const client = await this.pool.connect();
      await client.query('SELECT NOW()');
      client.release();

      this.isConnected = true;
      logInfo('PostgreSQL connection pool established successfully');
      
      // Handle pool errors
      this.pool.on('error', (err) => {
        logError(err, null, 'PostgreSQL pool error');
        this.isConnected = false;
      });

      return true;
    } catch (error) {
      logError(error, null, 'PostgreSQL connection failed');
      this.isConnected = false;
      throw error;
    }
  }

  /**
   * Execute a query with parameters
   * @param {string} text - SQL query text
   * @param {Array} params - Query parameters
   * @returns {Promise<Object>} Query result
   */
  async query(text, params = []) {
    if (!this.isConnected) {
      throw new Error('PostgreSQL not connected');
    }

    const start = Date.now();
    try {
      const result = await this.pool.query(text, params);
      const duration = Date.now() - start;
      
      if (duration > 1000) {
        logger.warn(`Slow query detected (${duration}ms): ${text.substring(0, 100)}`);
      }

      return result;
    } catch (error) {
      logError(error, null, `PostgreSQL query error: ${text.substring(0, 100)}`);
      throw error;
    }
  }

  /**
   * Execute a transaction with multiple queries
   * @param {Function} callback - Async function that receives a client
   * @returns {Promise<any>} Transaction result
   */
  async transaction(callback) {
    if (!this.isConnected) {
      throw new Error('PostgreSQL not connected');
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      logError(error, null, 'PostgreSQL transaction error');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get a client from the pool for manual transaction management
   * @returns {Promise<Object>} PostgreSQL client
   */
  async getClient() {
    if (!this.isConnected) {
      throw new Error('PostgreSQL not connected');
    }
    return await this.pool.connect();
  }

  /**
   * Close all connections in the pool
   */
  async close() {
    if (this.pool) {
      await this.pool.end();
      this.isConnected = false;
      logInfo('PostgreSQL connection pool closed');
    }
  }

  /**
   * Get pool statistics
   * @returns {Object} Pool stats
   */
  getStats() {
    if (!this.pool) {
      return { connected: false };
    }

    return {
      connected: this.isConnected,
      totalCount: this.pool.totalCount,
      idleCount: this.pool.idleCount,
      waitingCount: this.pool.waitingCount
    };
  }
}

// Singleton instance
const postgresManager = new PostgresManager();

module.exports = {
  PostgresManager,
  postgresManager
};
