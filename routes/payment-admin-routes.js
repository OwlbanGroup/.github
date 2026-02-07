/**
 * Payment Admin Routes
 * Admin API endpoints for payment infrastructure
 */

const express = require('express');
const router = express.Router();
const { paymentService } = require('../services/payment-service');
const { webhookService } = require('../services/webhook-service');
const { reconciliationService } = require('../services/reconciliation-service');
const { auditMiddleware } = require('../services/audit-service');
const { logger, logError } = require('../logger');

// Apply audit logging middleware to all admin routes
router.use(auditMiddleware);

// Middleware to check admin role
const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ 
      error: 'Forbidden', 
      message: 'Admin role required' 
    });
  }
  next();
};

// Apply admin check to all routes except webhooks
router.use((req, res, next) => {
  if (req.path.startsWith('/webhooks/')) {
    return next();
  }
  return requireAdmin(req, res, next);
});

// ============================================================================
// DASHBOARD ENDPOINTS
// ============================================================================

/**
 * GET /api/admin/payments/overview
 * Get dashboard overview with KPIs
 */
router.get('/overview', async (req, res) => {
  try {
    const kpis = await paymentService.getDashboardKPIs();
    res.json(kpis);
  } catch (error) {
    logError(error, req, 'Failed to get dashboard overview');
    res.status(500).json({ 
      error: 'Internal Server Error', 
      message: 'Failed to retrieve dashboard data' 
    });
  }
});

// ============================================================================
// CUSTOMER ENDPOINTS
// ============================================================================

/**
 * GET /api/admin/payments/customers
 * List customers
 */
router.get('/customers', async (req, res) => {
  try {
    const { limit = 100, offset = 0, search } = req.query;
    
    let query = 'SELECT * FROM customers WHERE deleted_at IS NULL';
    const params = [];
    let paramIndex = 1;

    if (search) {
      query += ` AND (name ILIKE $${paramIndex} OR email ILIKE $${paramIndex})`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    query += ` ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(parseInt(limit), parseInt(offset));

    const { postgresManager } = require('../database/postgres');
    const result = await postgresManager.query(query, params);

    // Get total count
    const countResult = await postgresManager.query(
      'SELECT COUNT(*) FROM customers WHERE deleted_at IS NULL'
    );

    res.json({
      data: result.rows,
      pagination: {
        total: parseInt(countResult.rows[0].count),
        limit: parseInt(limit),
        offset: parseInt(offset),
        has_more: parseInt(offset) + result.rows.length < parseInt(countResult.rows[0].count)
      }
    });
  } catch (error) {
    logError(error, req, 'Failed to list customers');
    res.status(500).json({ error: 'Failed to retrieve customers' });
  }
});

/**
 * POST /api/admin/payments/customers
 * Create a new customer
 */
router.post('/customers', async (req, res) => {
  try {
    const customer = await paymentService.createCustomer(req.body, req.user?.id);
    res.status(201).json(customer);
  } catch (error) {
    logError(error, req, 'Failed to create customer');
    res.status(400).json({ 
      error: 'Bad Request', 
      message: error.message 
    });
  }
});

/**
 * GET /api/admin/payments/customers/:customerId
 * Get customer details
 */
router.get('/customers/:customerId', async (req, res) => {
  try {
    const customer = await paymentService.getCustomer(req.params.customerId);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    res.json(customer);
  } catch (error) {
    logError(error, req, 'Failed to get customer');
    res.status(500).json({ error: 'Failed to retrieve customer' });
  }
});

/**
 * GET /api/admin/payments/customers/:customerId/usage
 * Get customer usage timeline
 */
router.get('/customers/:customerId/usage', async (req, res) => {
  try {
    const { from, to } = req.query;
    const { postgresManager } = require('../database/postgres');
    
    // Mock usage data - in production, this would come from usage tracking
    const result = await postgresManager.query(
      `SELECT 
         DATE(created_at) as date,
         COUNT(*) as requests,
         SUM(amount) as cost
       FROM transactions
       WHERE customer_id = $1
         AND created_at >= $2
         AND created_at <= $3
       GROUP BY DATE(created_at)
       ORDER BY date DESC`,
      [
        req.params.customerId,
        from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        to || new Date()
      ]
    );

    res.json({
      customer_id: req.params.customerId,
      points: result.rows.map(row => ({
        date: row.date,
        requests: parseInt(row.requests),
        cost: parseFloat(row.cost || 0),
        tokens: 0 // Would come from usage tracking
      }))
    });
  } catch (error) {
    logError(error, req, 'Failed to get customer usage');
    res.status(500).json({ error: 'Failed to retrieve usage data' });
  }
});

// ============================================================================
// TRANSACTION ENDPOINTS
// ============================================================================

/**
 * GET /api/admin/payments/transactions
 * List transactions with filters
 */
router.get('/transactions', async (req, res) => {
  try {
    const filters = {
      status: req.query.status,
      processor: req.query.processor,
      customer_id: req.query.customer_id,
      from_date: req.query.from,
      to_date: req.query.to,
      limit: parseInt(req.query.limit || 100),
      offset: parseInt(req.query.offset || 0)
    };

    const transactions = await paymentService.listTransactions(filters);

    // Get total count
    const { postgresManager } = require('../database/postgres');
    const countResult = await postgresManager.query(
      'SELECT COUNT(*) FROM transactions'
    );

    res.json({
      data: transactions,
      pagination: {
        total: parseInt(countResult.rows[0].count),
        limit: filters.limit,
        offset: filters.offset,
        has_more: filters.offset + transactions.length < parseInt(countResult.rows[0].count)
      }
    });
  } catch (error) {
    logError(error, req, 'Failed to list transactions');
    res.status(500).json({ error: 'Failed to retrieve transactions' });
  }
});

/**
 * GET /api/admin/payments/transactions/:transactionId
 * Get transaction details
 */
router.get('/transactions/:transactionId', async (req, res) => {
  try {
    const { postgresManager } = require('../database/postgres');
    const result = await postgresManager.query(
      `SELECT t.*, c.name as customer_name, c.email as customer_email
       FROM transactions t
       JOIN customers c ON t.customer_id = c.id
       WHERE t.id = $1`,
      [req.params.transactionId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logError(error, req, 'Failed to get transaction');
    res.status(500).json({ error: 'Failed to retrieve transaction' });
  }
});

// ============================================================================
// REFUND ENDPOINTS
// ============================================================================

/**
 * POST /api/admin/payments/transactions/:transactionId/refund
 * Initiate a refund
 */
router.post('/transactions/:transactionId/refund', async (req, res) => {
  try {
    const refund = await paymentService.processRefund(
      req.params.transactionId,
      req.body,
      req.user?.id
    );
    res.json(refund);
  } catch (error) {
    logError(error, req, 'Failed to process refund');
    res.status(400).json({ 
      error: 'Bad Request', 
      message: error.message 
    });
  }
});

/**
 * GET /api/admin/payments/refunds
 * List refunds
 */
router.get('/refunds', async (req, res) => {
  try {
    const { limit = 100, offset = 0, status } = req.query;
    const { postgresManager } = require('../database/postgres');

    let query = `
      SELECT r.*, t.amount as transaction_amount, c.name as customer_name
      FROM refunds r
      JOIN transactions t ON r.transaction_id = t.id
      JOIN customers c ON t.customer_id = c.id
      WHERE 1=1
    `;
    const params = [];
    let paramIndex = 1;

    if (status) {
      query += ` AND r.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    query += ` ORDER BY r.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(parseInt(limit), parseInt(offset));

    const result = await postgresManager.query(query, params);

    const countResult = await postgresManager.query('SELECT COUNT(*) FROM refunds');

    res.json({
      data: result.rows,
      pagination: {
        total: parseInt(countResult.rows[0].count),
        limit: parseInt(limit),
        offset: parseInt(offset),
        has_more: parseInt(offset) + result.rows.length < parseInt(countResult.rows[0].count)
      }
    });
  } catch (error) {
    logError(error, req, 'Failed to list refunds');
    res.status(500).json({ error: 'Failed to retrieve refunds' });
  }
});

// ============================================================================
// RECONCILIATION ENDPOINTS
// ============================================================================

/**
 * GET /api/admin/payments/reconciliation/unmatched
 * Get unreconciled transactions
 */
router.get('/reconciliation/unmatched', async (req, res) => {
  try {
    const filters = {
      from_date: req.query.from,
      to_date: req.query.to,
      limit: parseInt(req.query.limit || 100)
    };

    const transactions = await reconciliationService.getUnreconciledTransactions(filters);
    res.json(transactions);
  } catch (error) {
    logError(error, req, 'Failed to get unreconciled transactions');
    res.status(500).json({ error: 'Failed to retrieve unreconciled transactions' });
  }
});

/**
 * GET /api/admin/payments/reconciliation/matches
 * Get reconciliation matches
 */
router.get('/reconciliation/matches', async (req, res) => {
  try {
    const filters = {
      method: req.query.method,
      from_date: req.query.from,
      to_date: req.query.to,
      limit: parseInt(req.query.limit || 100)
    };

    const matches = await reconciliationService.getMatches(filters);
    res.json(matches);
  } catch (error) {
    logError(error, req, 'Failed to get reconciliation matches');
    res.status(500).json({ error: 'Failed to retrieve matches' });
  }
});

/**
 * POST /api/admin/payments/reconciliation/matches
 * Create a reconciliation match
 */
router.post('/reconciliation/matches', async (req, res) => {
  try {
    const match = await reconciliationService.createMatch(req.body, req.user?.id);
    res.status(201).json(match);
  } catch (error) {
    logError(error, req, 'Failed to create reconciliation match');
    res.status(400).json({ 
      error: 'Bad Request', 
      message: error.message 
    });
  }
});

/**
 * DELETE /api/admin/payments/reconciliation/matches/:matchId
 * Delete a reconciliation match
 */
router.delete('/reconciliation/matches/:matchId', async (req, res) => {
  try {
    await reconciliationService.deleteMatch(req.params.matchId, req.user?.id);
    res.status(204).send();
  } catch (error) {
    logError(error, req, 'Failed to delete reconciliation match');
    res.status(400).json({ 
      error: 'Bad Request', 
      message: error.message 
    });
  }
});

/**
 * GET /api/admin/payments/reconciliation/summary
 * Get reconciliation summary
 */
router.get('/reconciliation/summary', async (req, res) => {
  try {
    const summary = await reconciliationService.getSummary();
    res.json(summary);
  } catch (error) {
    logError(error, req, 'Failed to get reconciliation summary');
    res.status(500).json({ error: 'Failed to retrieve summary' });
  }
});

// ============================================================================
// WEBHOOK ENDPOINTS
// ============================================================================

/**
 * POST /api/admin/payments/webhooks/:processor
 * Receive payment processor webhooks
 */
router.post('/webhooks/:processor', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const { processor } = req.params;

    if (processor === 'stripe') {
      const signature = req.headers['stripe-signature'];
      
      // Verify signature
      const event = webhookService.verifyStripeSignature(req.body, signature);
      
      // Process webhook
      const result = await webhookService.processStripeWebhook(event);
      
      res.json({ received: true, event_id: event.id, result });
    } else {
      res.status(400).json({ error: 'Unsupported processor' });
    }
  } catch (error) {
    logError(error, req, 'Webhook processing failed');
    res.status(400).json({ 
      error: 'Bad Request', 
      message: error.message 
    });
  }
});

module.exports = router;
