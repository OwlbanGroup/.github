/**
 * Audit Logger Middleware
 * Logs all payment-related operations for SOC2 compliance
 */

const PaymentModels = require('../models/payment-models');

/**
 * Audit log middleware
 * Automatically logs requests to payment endpoints
 */
function auditLog(options = {}) {
  const {
    action = 'unknown',
    objectType = 'unknown',
    captureBody = false,
    captureResponse = false
  } = options;

  return async (req, res, next) => {
    // Store original methods
    const originalJson = res.json.bind(res);
    const originalSend = res.send.bind(res);
    
    let responseData = null;
    let statusCode = null;

    // Intercept response
    res.json = function(data) {
      responseData = data;
      statusCode = res.statusCode;
      return originalJson(data);
    };

    res.send = function(data) {
      responseData = data;
      statusCode = res.statusCode;
      return originalSend(data);
    };

    // Wait for response to complete
    res.on('finish', async () => {
      try {
        const changes = {};

        // Capture request body if enabled
        if (captureBody && req.body) {
          changes.request = req.body;
        }

        // Capture response if enabled and successful
        if (captureResponse && responseData && statusCode < 400) {
          changes.response = responseData;
        }

        // Extract object ID from params or body
        const objectId = req.params.id || req.params.customerId || req.body?.id || null;

        // Create audit log entry
        await PaymentModels.createAuditLog({
          actorId: req.user?.username || req.user?.id || 'anonymous',
          actorEmail: req.user?.email || null,
          action: `${action}_${req.method.toLowerCase()}`,
          objectType,
          objectId,
          changes,
          ipAddress: req.ip || req.connection.remoteAddress,
          userAgent: req.get('user-agent'),
          metadata: {
            path: req.path,
            method: req.method,
            statusCode,
            query: req.query,
            role: req.userRole
          }
        });
      } catch (error) {
        console.error('Audit log error:', error);
        // Don't fail the request if audit logging fails
      }
    });

    next();
  };
}

/**
 * Create audit log entry manually
 */
async function logAudit(data) {
  try {
    return await PaymentModels.createAuditLog(data);
  } catch (error) {
    console.error('Manual audit log error:', error);
    throw error;
  }
}

/**
 * Audit log for sensitive operations
 */
function auditSensitiveOperation(action, objectType) {
  return auditLog({
    action,
    objectType,
    captureBody: true,
    captureResponse: true
  });
}

/**
 * Get audit logs for an object
 */
async function getAuditLogs(objectType, objectId, options = {}) {
  const { limit = 50, offset = 0 } = options;
  
  const paymentDB = require('../models/payment-db');
  
  const query = `
    SELECT *
    FROM payment_audit_logs
    WHERE object_type = $1 AND object_id = $2
    ORDER BY created_at DESC
    LIMIT $3 OFFSET $4
  `;
  
  const result = await paymentDB.query(query, [objectType, objectId, limit, offset]);
  return result.rows;
}

/**
 * Get recent audit logs
 */
async function getRecentAuditLogs(options = {}) {
  const { limit = 100, offset = 0, actorId = null, action = null } = options;
  
  const paymentDB = require('../models/payment-db');
  
  let query = 'SELECT * FROM payment_audit_logs WHERE 1=1';
  const params = [];
  let paramCount = 1;
  
  if (actorId) {
    query += ` AND actor_id = $${paramCount++}`;
    params.push(actorId);
  }
  
  if (action) {
    query += ` AND action = $${paramCount++}`;
    params.push(action);
  }
  
  query += ` ORDER BY created_at DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
  params.push(limit, offset);
  
  const result = await paymentDB.query(query, params);
  return result.rows;
}

/**
 * Audit log statistics
 */
async function getAuditStats(startDate, endDate) {
  const paymentDB = require('../models/payment-db');
  
  const query = `
    SELECT 
      action,
      object_type,
      COUNT(*) as count,
      COUNT(DISTINCT actor_id) as unique_actors
    FROM payment_audit_logs
    WHERE created_at >= $1 AND created_at <= $2
    GROUP BY action, object_type
    ORDER BY count DESC
  `;
  
  const result = await paymentDB.query(query, [startDate, endDate]);
  return result.rows;
}

module.exports = {
  auditLog,
  logAudit,
  auditSensitiveOperation,
  getAuditLogs,
  getRecentAuditLogs,
  getAuditStats
};
