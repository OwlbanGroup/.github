/**
 * Audit Service
 * SOC2-compliant audit logging for all financial operations
 */

const { postgresManager } = require('../database/postgres');
const { logger, logError } = require('../logger');

/**
 * Create an audit log entry
 * @param {Object} auditData - Audit log data
 * @returns {Promise<Object>} Created audit log
 */
async function auditLog(auditData) {
  try {
    const result = await postgresManager.query(
      `INSERT INTO audit_logs 
       (actor_id, actor_email, action, object_type, object_id, diff, ip_address, user_agent, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        auditData.actorId || null,
        auditData.actorEmail || null,
        auditData.action,
        auditData.objectType,
        auditData.objectId || null,
        JSON.stringify(auditData.diff || {}),
        auditData.ipAddress || null,
        auditData.userAgent || null,
        JSON.stringify(auditData.metadata || {})
      ]
    );

    return result.rows[0];
  } catch (error) {
    logError(error, null, 'Failed to create audit log');
    // Don't throw - audit logging should not break the main flow
    return null;
  }
}

/**
 * Get audit logs for an object
 * @param {string} objectType - Type of object
 * @param {string} objectId - Object ID
 * @returns {Promise<Array>} Audit logs
 */
async function getAuditLogs(objectType, objectId, limit = 100) {
  try {
    const result = await postgresManager.query(
      `SELECT * FROM audit_logs 
       WHERE object_type = $1 AND object_id = $2
       ORDER BY created_at DESC
       LIMIT $3`,
      [objectType, objectId, limit]
    );

    return result.rows;
  } catch (error) {
    logError(error, null, 'Failed to get audit logs');
    return [];
  }
}

/**
 * Get audit logs by actor
 * @param {string} actorId - Actor ID
 * @returns {Promise<Array>} Audit logs
 */
async function getAuditLogsByActor(actorId, limit = 100) {
  try {
    const result = await postgresManager.query(
      `SELECT * FROM audit_logs 
       WHERE actor_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [actorId, limit]
    );

    return result.rows;
  } catch (error) {
    logError(error, null, 'Failed to get audit logs by actor');
    return [];
  }
}

/**
 * Get audit logs by action
 * @param {string} action - Action type
 * @returns {Promise<Array>} Audit logs
 */
async function getAuditLogsByAction(action, limit = 100) {
  try {
    const result = await postgresManager.query(
      `SELECT * FROM audit_logs 
       WHERE action = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [action, limit]
    );

    return result.rows;
  } catch (error) {
    logError(error, null, 'Failed to get audit logs by action');
    return [];
  }
}

/**
 * Search audit logs with filters
 * @param {Object} filters - Search filters
 * @returns {Promise<Array>} Audit logs
 */
async function searchAuditLogs(filters = {}) {
  try {
    let query = 'SELECT * FROM audit_logs WHERE 1=1';
    const params = [];
    let paramIndex = 1;

    if (filters.actorId) {
      query += ` AND actor_id = $${paramIndex}`;
      params.push(filters.actorId);
      paramIndex++;
    }

    if (filters.action) {
      query += ` AND action = $${paramIndex}`;
      params.push(filters.action);
      paramIndex++;
    }

    if (filters.objectType) {
      query += ` AND object_type = $${paramIndex}`;
      params.push(filters.objectType);
      paramIndex++;
    }

    if (filters.objectId) {
      query += ` AND object_id = $${paramIndex}`;
      params.push(filters.objectId);
      paramIndex++;
    }

    if (filters.fromDate) {
      query += ` AND created_at >= $${paramIndex}`;
      params.push(filters.fromDate);
      paramIndex++;
    }

    if (filters.toDate) {
      query += ` AND created_at <= $${paramIndex}`;
      params.push(filters.toDate);
      paramIndex++;
    }

    query += ` ORDER BY created_at DESC LIMIT ${filters.limit || 100} OFFSET ${filters.offset || 0}`;

    const result = await postgresManager.query(query, params);
    return result.rows;
  } catch (error) {
    logError(error, null, 'Failed to search audit logs');
    return [];
  }
}

/**
 * Middleware to automatically log API requests
 */
function auditMiddleware(req, res, next) {
  // Store original end function
  const originalEnd = res.end;

  // Override end function to log after response
  res.end = function(...args) {
    // Only log financial operations
    const financialPaths = ['/api/admin/payments', '/api/admin/transactions', '/api/admin/refunds'];
    const isFinancialOperation = financialPaths.some(path => req.path.startsWith(path));

    if (isFinancialOperation && req.method !== 'GET') {
      auditLog({
        actorId: req.user?.id || null,
        actorEmail: req.user?.email || null,
        action: `${req.method.toLowerCase()}.${req.path.split('/').pop()}`,
        objectType: req.path.split('/')[3] || 'unknown',
        objectId: req.params.id || null,
        ipAddress: req.ip || req.connection.remoteAddress,
        userAgent: req.get('user-agent'),
        metadata: {
          method: req.method,
          path: req.path,
          statusCode: res.statusCode,
          body: req.body
        }
      }).catch(err => {
        logger.error('Audit middleware error:', err);
      });
    }

    // Call original end function
    originalEnd.apply(res, args);
  };

  next();
}

module.exports = {
  auditLog,
  getAuditLogs,
  getAuditLogsByActor,
  getAuditLogsByAction,
  searchAuditLogs,
  auditMiddleware
};
