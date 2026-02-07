/**
 * Admin API Routes
 * Dashboard overview, analytics, and admin operations
 */

const express = require('express');
const router = express.Router();
const paymentService = require('../services/payment-services');
const PaymentModels = require('../models/payment-models');
const { body, query, validationResult } = require('express-validator');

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
 * GET /api/admin/overview
 * Get dashboard KPIs and metrics
 */
router.get('/overview', 
  query('startDate').optional().isISO8601(),
  query('endDate').optional().isISO8601(),
  validate,
  async (req, res) => {
    try {
      const startDate = req.query.startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const endDate = req.query.endDate || new Date().toISOString();

      const overview = await paymentService.getDashboardOverview(startDate, endDate);

      res.json({
        success: true,
        data: {
          mrr: overview.mrr,
          net_new_mrr: 0, // TODO: Calculate from subscription changes
          cash_balance: overview.netRevenue,
          active_customers: overview.activeCustomers,
          churn_rate: 0, // TODO: Calculate churn
          total_revenue: overview.totalRevenue,
          net_revenue: overview.netRevenue,
          total_fees: overview.totalFees,
          total_transactions: overview.totalTransactions,
          avg_transaction_value: overview.avgTransactionValue,
          period: {
            start: startDate,
            end: endDate
          }
        }
      });
    } catch (error) {
      console.error('Admin overview error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch admin overview',
        message: error.message
      });
    }
  }
);

/**
 * GET /api/admin/customers
 * List all customers with pagination
 */
router.get('/customers',
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('offset').optional().isInt({ min: 0 }),
  validate,
  async (req, res) => {
    try {
      const limit = parseInt(req.query.limit) || 50;
      const offset = parseInt(req.query.offset) || 0;

      // TODO: Implement customer listing in PaymentModels
      res.json({
        success: true,
        data: {
          customers: [],
          pagination: {
            limit,
            offset,
            total: 0
          }
        }
      });
    } catch (error) {
      console.error('List customers error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to list customers',
        message: error.message
      });
    }
  }
);

/**
 * GET /api/admin/customers/:customerId/usage
 * Get customer usage and billing timeline
 */
router.get('/customers/:customerId/usage',
  async (req, res) => {
    try {
      const { customerId } = req.params;

      const customer = await PaymentModels.getCustomer(customerId);
      if (!customer) {
        return res.status(404).json({
          success: false,
          error: 'Customer not found'
        });
      }

      // Get customer's transactions
      const transactions = await PaymentModels.listTransactions({
        customerId,
        limit: 100
      });

      // Get customer's invoices
      const invoices = await PaymentModels.listInvoices({
        customerId,
        limit: 100
      });

      res.json({
        success: true,
        data: {
          customer,
          transactions,
          invoices,
          usage: {
            total_spent: transactions
              .filter(t => t.status === 'settled')
              .reduce((sum, t) => sum + parseFloat(t.amount), 0),
            total_invoices: invoices.length,
            paid_invoices: invoices.filter(i => i.status === 'paid').length,
            outstanding_balance: invoices
              .filter(i => i.status === 'open')
              .reduce((sum, i) => sum + parseFloat(i.amount_due), 0)
          }
        }
      });
    } catch (error) {
      console.error('Customer usage error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch customer usage',
        message: error.message
      });
    }
  }
);

/**
 * GET /api/admin/analytics/revenue
 * Revenue analytics and trends
 */
router.get('/analytics/revenue',
  query('startDate').optional().isISO8601(),
  query('endDate').optional().isISO8601(),
  query('groupBy').optional().isIn(['day', 'week', 'month']),
  validate,
  async (req, res) => {
    try {
      const startDate = req.query.startDate || new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
      const endDate = req.query.endDate || new Date().toISOString();
      const groupBy = req.query.groupBy || 'day';

      const metrics = await PaymentModels.getRevenueMetrics(startDate, endDate);

      res.json({
        success: true,
        data: {
          metrics,
          period: {
            start: startDate,
            end: endDate,
            groupBy
          }
        }
      });
    } catch (error) {
      console.error('Revenue analytics error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch revenue analytics',
        message: error.message
      });
    }
  }
);

module.exports = router;
