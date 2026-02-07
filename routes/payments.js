/**
 * Payment API Routes
 * Transaction management, invoices, and refunds
 */

const express = require('express');
const router = express.Router();
const paymentService = require('../services/payment-services');
const PaymentModels = require('../models/payment-models');
const { body, query, param, validationResult } = require('express-validator');

/**
 * Validation middleware
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }
  next();
};

/**
 * GET /api/transactions
 * List transactions with filters
 */
router.get('/',
  query('status').optional().isIn(['pending', 'settled', 'failed', 'refunded']),
  query('processor').optional().isString(),
  query('customerId').optional().isUUID(),
  query('fromDate').optional().isISO8601(),
  query('toDate').optional().isISO8601(),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('offset').optional().isInt({ min: 0 }),
  validate,
  async (req, res) => {
    try {
      const filters = {
        status: req.query.status,
        processor: req.query.processor,
        customerId: req.query.customerId,
        fromDate: req.query.fromDate,
        toDate: req.query.toDate,
        limit: parseInt(req.query.limit) || 50,
        offset: parseInt(req.query.offset) || 0
      };

      const transactions = await PaymentModels.listTransactions(filters);

      res.json({
        success: true,
        data: transactions,
        pagination: {
          limit: filters.limit,
          offset: filters.offset,
          total: transactions.length
        }
      });
    } catch (error) {
      console.error('List transactions error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to list transactions',
        message: error.message
      });
    }
  }
);

/**
 * GET /api/transactions/:id
 * Get transaction details
 */
router.get('/:id',
  param('id').isUUID(),
  validate,
  async (req, res) => {
    try {
      const transaction = await PaymentModels.getTransaction(req.params.id);

      if (!transaction) {
        return res.status(404).json({
          success: false,
          error: 'Transaction not found'
        });
      }

      // Get associated refunds
      const refunds = await PaymentModels.listRefunds(transaction.id);

      res.json({
        success: true,
        data: {
          transaction,
          refunds
        }
      });
    } catch (error) {
      console.error('Get transaction error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch transaction',
        message: error.message
      });
    }
  }
);

/**
 * POST /api/transactions/:id/refund
 * Create a refund for a transaction
 */
router.post('/:id/refund',
  param('id').isUUID(),
  body('amount').optional().isFloat({ min: 0.01 }),
  body('reason').optional().isString(),
  validate,
  async (req, res) => {
    try {
      const { amount, reason } = req.body;

      const result = await paymentService.createRefund(
        req.params.id,
        amount,
        reason
      );

      // Create audit log
      await PaymentModels.createAuditLog({
        actorId: req.user?.username || 'system',
        actorEmail: req.user?.email,
        action: 'refund_created',
        objectType: 'transaction',
        objectId: req.params.id,
        changes: {
          refund_id: result.refund.id,
          amount: result.refund.amount,
          reason
        },
        ipAddress: req.ip,
        userAgent: req.get('user-agent')
      });

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      console.error('Create refund error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create refund',
        message: error.message
      });
    }
  }
);

/**
 * POST /api/invoices
 * Create a new invoice
 */
router.post('/invoices',
  body('customerId').isUUID(),
  body('lineItems').isArray({ min: 1 }),
  body('lineItems.*.description').isString(),
  body('lineItems.*.amount').isFloat({ min: 0 }),
  body('lineItems.*.quantity').isInt({ min: 1 }),
  body('dueDate').optional().isISO8601(),
  body('taxAmount').optional().isFloat({ min: 0 }),
  body('discountAmount').optional().isFloat({ min: 0 }),
  validate,
  async (req, res) => {
    try {
      const { customerId, lineItems, dueDate, taxAmount, discountAmount, metadata } = req.body;

      const invoice = await paymentService.createInvoice(customerId, lineItems, {
        dueDate,
        taxAmount,
        discountAmount,
        metadata
      });

      // Create audit log
      await PaymentModels.createAuditLog({
        actorId: req.user?.username || 'system',
        actorEmail: req.user?.email,
        action: 'invoice_created',
        objectType: 'invoice',
        objectId: invoice.id,
        changes: { invoice },
        ipAddress: req.ip,
        userAgent: req.get('user-agent')
      });

      res.status(201).json({
        success: true,
        data: invoice
      });
    } catch (error) {
      console.error('Create invoice error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create invoice',
        message: error.message
      });
    }
  }
);

/**
 * GET /api/invoices
 * List invoices
 */
router.get('/invoices',
  query('customerId').optional().isUUID(),
  query('status').optional().isIn(['draft', 'open', 'paid', 'void', 'uncollectible']),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('offset').optional().isInt({ min: 0 }),
  validate,
  async (req, res) => {
    try {
      const filters = {
        customerId: req.query.customerId,
        status: req.query.status,
        limit: parseInt(req.query.limit) || 50,
        offset: parseInt(req.query.offset) || 0
      };

      const invoices = await PaymentModels.listInvoices(filters);

      res.json({
        success: true,
        data: invoices,
        pagination: {
          limit: filters.limit,
          offset: filters.offset,
          total: invoices.length
        }
      });
    } catch (error) {
      console.error('List invoices error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to list invoices',
        message: error.message
      });
    }
  }
);

/**
 * POST /api/invoices/:id/pay
 * Pay an invoice
 */
router.post('/invoices/:id/pay',
  param('id').isUUID(),
  body('paymentMethodId').isString(),
  validate,
  async (req, res) => {
    try {
      const { paymentMethodId } = req.body;

      const result = await paymentService.processPayment(req.params.id, paymentMethodId);

      // Create audit log
      await PaymentModels.createAuditLog({
        actorId: req.user?.username || 'system',
        actorEmail: req.user?.email,
        action: 'payment_processed',
        objectType: 'invoice',
        objectId: req.params.id,
        changes: {
          transaction_id: result.transaction.id,
          status: result.status
        },
        ipAddress: req.ip,
        userAgent: req.get('user-agent')
      });

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      console.error('Process payment error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to process payment',
        message: error.message
      });
    }
  }
);

module.exports = router;
