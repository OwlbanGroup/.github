/**
 * Reconciliation API Routes
 * Bank transaction matching and reconciliation
 */

const express = require('express');
const router = express.Router();
const paymentDB = require('../models/payment-db');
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
 * GET /api/reconciliation/matches
 * List reconciliation matches
 */
router.get('/matches',
  query('method').optional().isIn(['auto', 'manual']),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('offset').optional().isInt({ min: 0 }),
  validate,
  async (req, res) => {
    try {
      const method = req.query.method;
      const limit = parseInt(req.query.limit) || 50;
      const offset = parseInt(req.query.offset) || 0;

      let query = 'SELECT * FROM reconciliation_matches WHERE 1=1';
      const params = [];
      let paramCount = 1;

      if (method) {
        query += ` AND method = $${paramCount++}`;
        params.push(method);
      }

      query += ` ORDER BY matched_at DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
      params.push(limit, offset);

      const result = await paymentDB.query(query, params);

      res.json({
        success: true,
        data: result.rows,
        pagination: {
          limit,
          offset,
          total: result.rows.length
        }
      });
    } catch (error) {
      console.error('List reconciliation matches error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to list reconciliation matches',
        message: error.message
      });
    }
  }
);

/**
 * GET /api/reconciliation/unmatched
 * Get unmatched transactions
 */
router.get('/unmatched',
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('offset').optional().isInt({ min: 0 }),
  validate,
  async (req, res) => {
    try {
      const limit = parseInt(req.query.limit) || 50;
      const offset = parseInt(req.query.offset) || 0;

      // Get transactions without reconciliation matches
      const query = `
        SELECT t.*
        FROM transactions t
        LEFT JOIN reconciliation_matches rm ON t.id = rm.transaction_id
        WHERE rm.id IS NULL
          AND t.status = 'settled'
        ORDER BY t.created_at DESC
        LIMIT $1 OFFSET $2
      `;

      const result = await paymentDB.query(query, [limit, offset]);

      res.json({
        success: true,
        data: result.rows,
        pagination: {
          limit,
          offset,
          total: result.rows.length
        }
      });
    } catch (error) {
      console.error('Get unmatched transactions error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch unmatched transactions',
        message: error.message
      });
    }
  }
);

/**
 * POST /api/reconciliation/match
 * Create a manual reconciliation match
 */
router.post('/match',
  body('transactionId').isUUID(),
  body('bankTxnId').isString(),
  body('bankTxnDate').isISO8601(),
  body('bankAmount').isFloat(),
  body('notes').optional().isString(),
  validate,
  async (req, res) => {
    try {
      const { transactionId, bankTxnId, bankTxnDate, bankAmount, notes } = req.body;

      // Get transaction
      const txnResult = await paymentDB.query(
        'SELECT * FROM transactions WHERE id = $1',
        [transactionId]
      );

      if (txnResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: 'Transaction not found'
        });
      }

      const transaction = txnResult.rows[0];
      const matchedAmount = parseFloat(transaction.amount);
      const difference = parseFloat(bankAmount) - matchedAmount;

      // Calculate confidence score based on amount match
      const confidenceScore = difference === 0 ? 100 : Math.max(0, 100 - Math.abs(difference / matchedAmount * 100));

      // Create reconciliation match
      const insertQuery = `
        INSERT INTO reconciliation_matches (
          transaction_id, bank_txn_id, bank_txn_date, bank_amount,
          matched_amount, difference, confidence_score, method,
          matched_by, notes
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'manual', $8, $9)
        RETURNING *
      `;

      const result = await paymentDB.query(insertQuery, [
        transactionId,
        bankTxnId,
        bankTxnDate,
        bankAmount,
        matchedAmount,
        difference,
        confidenceScore,
        req.user?.username || 'system',
        notes
      ]);

      res.json({
        success: true,
        data: result.rows[0]
      });
    } catch (error) {
      console.error('Create reconciliation match error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create reconciliation match',
        message: error.message
      });
    }
  }
);

/**
 * POST /api/reconciliation/auto-match
 * Run automatic reconciliation matching
 */
router.post('/auto-match',
  body('bankTransactions').isArray({ min: 1 }),
  body('bankTransactions.*.id').isString(),
  body('bankTransactions.*.date').isISO8601(),
  body('bankTransactions.*.amount').isFloat(),
  validate,
  async (req, res) => {
    try {
      const { bankTransactions } = req.body;
      const matches = [];
      const unmatched = [];

      for (const bankTxn of bankTransactions) {
        // Find matching transaction by amount and date (within 3 days)
        const query = `
          SELECT t.*
          FROM transactions t
          LEFT JOIN reconciliation_matches rm ON t.id = rm.transaction_id
          WHERE rm.id IS NULL
            AND t.status = 'settled'
            AND ABS(t.amount - $1) < 0.01
            AND t.created_at::date BETWEEN ($2::date - INTERVAL '3 days') AND ($2::date + INTERVAL '3 days')
          ORDER BY ABS(t.amount - $1), ABS(EXTRACT(EPOCH FROM (t.created_at - $2::timestamp)))
          LIMIT 1
        `;

        const result = await paymentDB.query(query, [bankTxn.amount, bankTxn.date]);

        if (result.rows.length > 0) {
          const transaction = result.rows[0];
          const difference = parseFloat(bankTxn.amount) - parseFloat(transaction.amount);
          const confidenceScore = difference === 0 ? 100 : 95;

          // Create auto match
          const insertQuery = `
            INSERT INTO reconciliation_matches (
              transaction_id, bank_txn_id, bank_txn_date, bank_amount,
              matched_amount, difference, confidence_score, method
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, 'auto')
            RETURNING *
          `;

          const matchResult = await paymentDB.query(insertQuery, [
            transaction.id,
            bankTxn.id,
            bankTxn.date,
            bankTxn.amount,
            transaction.amount,
            difference,
            confidenceScore
          ]);

          matches.push(matchResult.rows[0]);
        } else {
          unmatched.push(bankTxn);
        }
      }

      res.json({
        success: true,
        data: {
          matched: matches,
          unmatched: unmatched,
          summary: {
            total: bankTransactions.length,
            matched_count: matches.length,
            unmatched_count: unmatched.length,
            match_rate: (matches.length / bankTransactions.length * 100).toFixed(2) + '%'
          }
        }
      });
    } catch (error) {
      console.error('Auto-match error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to run auto-match',
        message: error.message
      });
    }
  }
);

/**
 * DELETE /api/reconciliation/matches/:id
 * Delete a reconciliation match
 */
router.delete('/matches/:id',
  param('id').isUUID(),
  validate,
  async (req, res) => {
    try {
      const query = 'DELETE FROM reconciliation_matches WHERE id = $1 RETURNING *';
      const result = await paymentDB.query(query, [req.params.id]);

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: 'Reconciliation match not found'
        });
      }

      res.json({
        success: true,
        data: result.rows[0]
      });
    } catch (error) {
      console.error('Delete reconciliation match error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete reconciliation match',
        message: error.message
      });
    }
  }
);

module.exports = router;
