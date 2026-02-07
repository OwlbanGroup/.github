/**
 * Reconciliation Service
 * Handles matching of transactions with bank records
 */

const { postgresManager } = require('../database/postgres');
const { logger, logError, logInfo } = require('../logger');
const { auditLog } = require('./audit-service');

class ReconciliationService {
  /**
   * Auto-match transactions with bank records
   * @param {Array} bankTransactions - Bank transaction records
   * @returns {Promise<Array>} Matched transactions
   */
  async autoMatch(bankTransactions) {
    const matches = [];

    for (const bankTxn of bankTransactions) {
      try {
        // Find unreconciled transactions that match amount and date
        const result = await postgresManager.query(
          `SELECT t.*, rm.id as reconciliation_id
           FROM transactions t
           LEFT JOIN reconciliation_matches rm ON t.id = rm.transaction_id
           WHERE t.status = 'succeeded'
             AND rm.id IS NULL
             AND ABS(t.amount - $1) < 0.01
             AND DATE(t.created_at) = $2
           LIMIT 1`,
          [bankTxn.amount, bankTxn.date]
        );

        if (result.rows.length > 0) {
          const transaction = result.rows[0];
          
          // Calculate confidence score
          const confidence = this.calculateConfidence(transaction, bankTxn);

          // Only auto-match if confidence is high
          if (confidence >= 0.9) {
            const match = await this.createMatch({
              transaction_id: transaction.id,
              bank_txn_id: bankTxn.id,
              bank_txn_date: bankTxn.date,
              matched_amount: bankTxn.amount,
              confidence_score: confidence,
              method: 'auto',
              notes: 'Auto-matched based on amount and date'
            });

            matches.push(match);
            logInfo(`Auto-matched transaction ${transaction.id} with bank txn ${bankTxn.id}`);
          } else {
            // Store as suggested match for manual review
            matches.push({
              transaction,
              bankTxn,
              confidence,
              status: 'suggested'
            });
          }
        }
      } catch (error) {
        logError(error, null, `Failed to auto-match bank transaction ${bankTxn.id}`);
      }
    }

    return matches;
  }

  /**
   * Calculate confidence score for a match
   * @param {Object} transaction - Transaction record
   * @param {Object} bankTxn - Bank transaction record
   * @returns {number} Confidence score (0-1)
   */
  calculateConfidence(transaction, bankTxn) {
    let score = 0;

    // Exact amount match (40 points)
    if (Math.abs(transaction.amount - bankTxn.amount) < 0.01) {
      score += 0.4;
    }

    // Date match (30 points)
    const txnDate = new Date(transaction.created_at).toISOString().split('T')[0];
    if (txnDate === bankTxn.date) {
      score += 0.3;
    } else {
      // Within 1 day (15 points)
      const daysDiff = Math.abs(
        (new Date(txnDate) - new Date(bankTxn.date)) / (1000 * 60 * 60 * 24)
      );
      if (daysDiff <= 1) {
        score += 0.15;
      }
    }

    // Description/reference match (20 points)
    if (bankTxn.description && transaction.processor_id) {
      if (bankTxn.description.includes(transaction.processor_id)) {
        score += 0.2;
      }
    }

    // Currency match (10 points)
    if (transaction.currency === bankTxn.currency) {
      score += 0.1;
    }

    return Math.min(score, 1.0);
  }

  /**
   * Create a reconciliation match
   * @param {Object} matchData - Match data
   * @returns {Promise<Object>} Created match
   */
  async createMatch(matchData, actorId = null) {
    try {
      const result = await postgresManager.query(
        `INSERT INTO reconciliation_matches 
         (transaction_id, payout_id, bank_txn_id, bank_txn_date, matched_amount, 
          confidence_score, method, matched_by, notes, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING *`,
        [
          matchData.transaction_id || null,
          matchData.payout_id || null,
          matchData.bank_txn_id,
          matchData.bank_txn_date,
          matchData.matched_amount,
          matchData.confidence_score || 1.0,
          matchData.method || 'manual',
          actorId,
          matchData.notes || null,
          JSON.stringify(matchData.metadata || {})
        ]
      );

      const match = result.rows[0];

      // Audit log
      await auditLog({
        actorId,
        action: 'reconciliation.matched',
        objectType: 'reconciliation_match',
        objectId: match.id,
        diff: { new: match }
      });

      logInfo(`Reconciliation match created: ${match.id}`);
      return match;
    } catch (error) {
      logError(error, null, 'Failed to create reconciliation match');
      throw error;
    }
  }

  /**
   * Get unreconciled transactions
   * @param {Object} filters - Query filters
   * @returns {Promise<Array>} Unreconciled transactions
   */
  async getUnreconciledTransactions(filters = {}) {
    try {
      let query = `
        SELECT t.*, c.name as customer_name, c.email as customer_email
        FROM transactions t
        JOIN customers c ON t.customer_id = c.id
        LEFT JOIN reconciliation_matches rm ON t.id = rm.transaction_id
        WHERE t.status = 'succeeded' AND rm.id IS NULL
      `;
      const params = [];
      let paramIndex = 1;

      if (filters.from_date) {
        query += ` AND t.created_at >= $${paramIndex}`;
        params.push(filters.from_date);
        paramIndex++;
      }

      if (filters.to_date) {
        query += ` AND t.created_at <= $${paramIndex}`;
        params.push(filters.to_date);
        paramIndex++;
      }

      query += ` ORDER BY t.created_at DESC LIMIT ${filters.limit || 100}`;

      const result = await postgresManager.query(query, params);
      return result.rows;
    } catch (error) {
      logError(error, null, 'Failed to get unreconciled transactions');
      throw error;
    }
  }

  /**
   * Get reconciliation matches
   * @param {Object} filters - Query filters
   * @returns {Promise<Array>} Reconciliation matches
   */
  async getMatches(filters = {}) {
    try {
      let query = `
        SELECT rm.*, 
               t.amount as transaction_amount, 
               t.processor_id,
               c.name as customer_name
        FROM reconciliation_matches rm
        LEFT JOIN transactions t ON rm.transaction_id = t.id
        LEFT JOIN customers c ON t.customer_id = c.id
        WHERE 1=1
      `;
      const params = [];
      let paramIndex = 1;

      if (filters.method) {
        query += ` AND rm.method = $${paramIndex}`;
        params.push(filters.method);
        paramIndex++;
      }

      if (filters.from_date) {
        query += ` AND rm.matched_at >= $${paramIndex}`;
        params.push(filters.from_date);
        paramIndex++;
      }

      if (filters.to_date) {
        query += ` AND rm.matched_at <= $${paramIndex}`;
        params.push(filters.to_date);
        paramIndex++;
      }

      query += ` ORDER BY rm.matched_at DESC LIMIT ${filters.limit || 100}`;

      const result = await postgresManager.query(query, params);
      return result.rows;
    } catch (error) {
      logError(error, null, 'Failed to get reconciliation matches');
      throw error;
    }
  }

  /**
   * Delete a reconciliation match (unmatch)
   * @param {string} matchId - Match ID
   * @returns {Promise<boolean>} Success status
   */
  async deleteMatch(matchId, actorId = null) {
    try {
      // Get match details for audit
      const matchResult = await postgresManager.query(
        'SELECT * FROM reconciliation_matches WHERE id = $1',
        [matchId]
      );

      if (matchResult.rows.length === 0) {
        throw new Error('Match not found');
      }

      const match = matchResult.rows[0];

      // Delete match
      await postgresManager.query(
        'DELETE FROM reconciliation_matches WHERE id = $1',
        [matchId]
      );

      // Audit log
      await auditLog({
        actorId,
        action: 'reconciliation.unmatched',
        objectType: 'reconciliation_match',
        objectId: matchId,
        diff: { deleted: match }
      });

      logInfo(`Reconciliation match deleted: ${matchId}`);
      return true;
    } catch (error) {
      logError(error, null, 'Failed to delete reconciliation match');
      throw error;
    }
  }

  /**
   * Get reconciliation summary statistics
   * @returns {Promise<Object>} Summary stats
   */
  async getSummary() {
    try {
      const result = await postgresManager.query(`
        SELECT 
          COUNT(*) FILTER (WHERE rm.id IS NULL) as unreconciled_count,
          COUNT(*) FILTER (WHERE rm.id IS NOT NULL) as reconciled_count,
          SUM(t.amount) FILTER (WHERE rm.id IS NULL) as unreconciled_amount,
          SUM(t.amount) FILTER (WHERE rm.id IS NOT NULL) as reconciled_amount,
          COUNT(*) FILTER (WHERE rm.method = 'auto') as auto_matched_count,
          COUNT(*) FILTER (WHERE rm.method = 'manual') as manual_matched_count
        FROM transactions t
        LEFT JOIN reconciliation_matches rm ON t.id = rm.transaction_id
        WHERE t.status = 'succeeded'
      `);

      return {
        unreconciled_count: parseInt(result.rows[0].unreconciled_count || 0),
        reconciled_count: parseInt(result.rows[0].reconciled_count || 0),
        unreconciled_amount: parseFloat(result.rows[0].unreconciled_amount || 0),
        reconciled_amount: parseFloat(result.rows[0].reconciled_amount || 0),
        auto_matched_count: parseInt(result.rows[0].auto_matched_count || 0),
        manual_matched_count: parseInt(result.rows[0].manual_matched_count || 0)
      };
    } catch (error) {
      logError(error, null, 'Failed to get reconciliation summary');
      throw error;
    }
  }
}

// Singleton instance
const reconciliationService = new ReconciliationService();

module.exports = {
  ReconciliationService,
  reconciliationService
};
