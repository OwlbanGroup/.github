/**
 * Payment Service
 * Core payment processing logic with Stripe integration
 */

const Stripe = require('stripe');
const { v4: uuidv4 } = require('uuid');
const { postgresManager } = require('../database/postgres');
const { logger, logError, logInfo } = require('../logger');
const { auditLog } = require('./audit-service');

class PaymentService {
  constructor() {
    this.stripe = null;
    this.initialized = false;
  }

  /**
   * Initialize Stripe client
   */
  initialize() {
    const apiKey = process.env.STRIPE_SECRET_KEY;
    if (!apiKey) {
      logger.warn('Stripe API key not configured');
      return false;
    }

    this.stripe = new Stripe(apiKey, {
      apiVersion: '2023-10-16',
      maxNetworkRetries: 3,
      timeout: 30000
    });

    this.initialized = true;
    logInfo('Payment service initialized with Stripe');
    return true;
  }

  /**
   * Create a new customer
   * @param {Object} customerData - Customer information
   * @returns {Promise<Object>} Created customer
   */
  async createCustomer(customerData, actorId = null) {
    try {
      // Create Stripe customer
      const stripeCustomer = await this.stripe.customers.create({
        email: customerData.email,
        name: customerData.name,
        metadata: customerData.metadata || {}
      });

      // Store in database
      const result = await postgresManager.query(
        `INSERT INTO customers (name, email, billing_email, billing_address, tax_id, stripe_customer_id, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          customerData.name,
          customerData.email,
          customerData.billing_email || customerData.email,
          JSON.stringify(customerData.billing_address || {}),
          customerData.tax_id || null,
          stripeCustomer.id,
          JSON.stringify(customerData.metadata || {})
        ]
      );

      const customer = result.rows[0];

      // Audit log
      await auditLog({
        actorId,
        action: 'customer.created',
        objectType: 'customer',
        objectId: customer.id,
        diff: { new: customer }
      });

      logInfo(`Customer created: ${customer.id}`);
      return customer;
    } catch (error) {
      logError(error, null, 'Failed to create customer');
      throw error;
    }
  }

  /**
   * Create a subscription
   * @param {Object} subscriptionData - Subscription details
   * @returns {Promise<Object>} Created subscription
   */
  async createSubscription(subscriptionData, actorId = null) {
    try {
      // Get customer
      const customerResult = await postgresManager.query(
        'SELECT * FROM customers WHERE id = $1',
        [subscriptionData.customer_id]
      );

      if (customerResult.rows.length === 0) {
        throw new Error('Customer not found');
      }

      const customer = customerResult.rows[0];

      // Create Stripe subscription
      const stripeSubscription = await this.stripe.subscriptions.create({
        customer: customer.stripe_customer_id,
        items: [{ price: subscriptionData.price_id }],
        metadata: subscriptionData.metadata || {}
      });

      // Store in database
      const result = await postgresManager.query(
        `INSERT INTO subscriptions 
         (customer_id, plan_id, plan_name, status, start_date, amount, currency, billing_cycle, stripe_subscription_id, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING *`,
        [
          subscriptionData.customer_id,
          subscriptionData.plan_id || null,
          subscriptionData.plan_name,
          stripeSubscription.status,
          new Date(),
          subscriptionData.amount,
          subscriptionData.currency || 'USD',
          subscriptionData.billing_cycle || 'monthly',
          stripeSubscription.id,
          JSON.stringify(subscriptionData.metadata || {})
        ]
      );

      const subscription = result.rows[0];

      // Audit log
      await auditLog({
        actorId,
        action: 'subscription.created',
        objectType: 'subscription',
        objectId: subscription.id,
        diff: { new: subscription }
      });

      logInfo(`Subscription created: ${subscription.id}`);
      return subscription;
    } catch (error) {
      logError(error, null, 'Failed to create subscription');
      throw error;
    }
  }

  /**
   * Create a payment intent
   * @param {Object} paymentData - Payment details
   * @returns {Promise<Object>} Payment intent
   */
  async createPaymentIntent(paymentData, actorId = null) {
    try {
      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: Math.round(paymentData.amount * 100), // Convert to cents
        currency: paymentData.currency || 'usd',
        customer: paymentData.stripe_customer_id,
        metadata: {
          customer_id: paymentData.customer_id,
          invoice_id: paymentData.invoice_id || '',
          ...paymentData.metadata
        },
        automatic_payment_methods: {
          enabled: true
        }
      });

      logInfo(`Payment intent created: ${paymentIntent.id}`);
      return paymentIntent;
    } catch (error) {
      logError(error, null, 'Failed to create payment intent');
      throw error;
    }
  }

  /**
   * Record a transaction in the ledger
   * @param {Object} transactionData - Transaction details
   * @returns {Promise<Object>} Created transaction
   */
  async recordTransaction(transactionData, actorId = null) {
    try {
      const result = await postgresManager.query(
        `INSERT INTO transactions 
         (invoice_id, customer_id, amount, currency, status, processor, processor_id, 
          processor_fee, payment_method, card_last4, card_brand, metadata, raw_payload)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         RETURNING *`,
        [
          transactionData.invoice_id || null,
          transactionData.customer_id,
          transactionData.amount,
          transactionData.currency || 'USD',
          transactionData.status,
          transactionData.processor || 'stripe',
          transactionData.processor_id,
          transactionData.processor_fee || 0,
          transactionData.payment_method || null,
          transactionData.card_last4 || null,
          transactionData.card_brand || null,
          JSON.stringify(transactionData.metadata || {}),
          JSON.stringify(transactionData.raw_payload || {})
        ]
      );

      const transaction = result.rows[0];

      // Update invoice if applicable
      if (transactionData.invoice_id && transactionData.status === 'succeeded') {
        await postgresManager.query(
          `UPDATE invoices 
           SET amount_paid = amount_paid + $1, 
               status = CASE WHEN amount_paid + $1 >= amount_due THEN 'paid' ELSE status END,
               paid_at = CASE WHEN amount_paid + $1 >= amount_due THEN NOW() ELSE paid_at END
           WHERE id = $2`,
          [transactionData.amount, transactionData.invoice_id]
        );
      }

      // Audit log
      await auditLog({
        actorId,
        action: 'transaction.recorded',
        objectType: 'transaction',
        objectId: transaction.id,
        diff: { new: transaction }
      });

      logInfo(`Transaction recorded: ${transaction.id}`);
      return transaction;
    } catch (error) {
      // Check for duplicate transaction (idempotency)
      if (error.code === '23505') { // Unique violation
        logger.warn(`Duplicate transaction detected: ${transactionData.processor_id}`);
        const existing = await postgresManager.query(
          'SELECT * FROM transactions WHERE processor = $1 AND processor_id = $2',
          [transactionData.processor, transactionData.processor_id]
        );
        return existing.rows[0];
      }
      logError(error, null, 'Failed to record transaction');
      throw error;
    }
  }

  /**
   * Process a refund
   * @param {string} transactionId - Transaction ID to refund
   * @param {Object} refundData - Refund details
   * @returns {Promise<Object>} Created refund
   */
  async processRefund(transactionId, refundData, actorId = null) {
    return await postgresManager.transaction(async (client) => {
      try {
        // Get original transaction
        const txnResult = await client.query(
          'SELECT * FROM transactions WHERE id = $1',
          [transactionId]
        );

        if (txnResult.rows.length === 0) {
          throw new Error('Transaction not found');
        }

        const transaction = txnResult.rows[0];

        if (transaction.status !== 'succeeded') {
          throw new Error('Can only refund succeeded transactions');
        }

        // Calculate refund amount
        const refundAmount = refundData.amount || transaction.amount;

        // Create Stripe refund
        const stripeRefund = await this.stripe.refunds.create({
          payment_intent: transaction.processor_id,
          amount: Math.round(refundAmount * 100), // Convert to cents
          reason: refundData.reason || 'requested_by_customer',
          metadata: refundData.metadata || {}
        });

        // Record refund in database
        const refundResult = await client.query(
          `INSERT INTO refunds 
           (transaction_id, amount, currency, reason, status, processor, processor_refund_id, initiated_by, metadata)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           RETURNING *`,
          [
            transactionId,
            refundAmount,
            transaction.currency,
            refundData.reason || 'requested_by_customer',
            stripeRefund.status,
            'stripe',
            stripeRefund.id,
            actorId,
            JSON.stringify(refundData.metadata || {})
          ]
        );

        const refund = refundResult.rows[0];

        // Update transaction status
        await client.query(
          `UPDATE transactions 
           SET status = CASE 
             WHEN $1 >= amount THEN 'refunded' 
             ELSE 'partially_refunded' 
           END
           WHERE id = $2`,
          [refundAmount, transactionId]
        );

        // Audit log
        await auditLog({
          actorId,
          action: 'refund.processed',
          objectType: 'refund',
          objectId: refund.id,
          diff: { 
            transaction_id: transactionId,
            amount: refundAmount,
            reason: refundData.reason
          }
        });

        logInfo(`Refund processed: ${refund.id} for transaction ${transactionId}`);
        return refund;
      } catch (error) {
        logError(error, null, 'Failed to process refund');
        throw error;
      }
    });
  }

  /**
   * Get customer by ID
   * @param {string} customerId - Customer ID
   * @returns {Promise<Object>} Customer data
   */
  async getCustomer(customerId) {
    const result = await postgresManager.query(
      'SELECT * FROM customers WHERE id = $1 AND deleted_at IS NULL',
      [customerId]
    );
    return result.rows[0] || null;
  }

  /**
   * List transactions with filters
   * @param {Object} filters - Query filters
   * @returns {Promise<Array>} List of transactions
   */
  async listTransactions(filters = {}) {
    let query = 'SELECT t.*, c.name as customer_name, c.email as customer_email FROM transactions t JOIN customers c ON t.customer_id = c.id WHERE 1=1';
    const params = [];
    let paramIndex = 1;

    if (filters.status) {
      query += ` AND t.status = $${paramIndex}`;
      params.push(filters.status);
      paramIndex++;
    }

    if (filters.processor) {
      query += ` AND t.processor = $${paramIndex}`;
      params.push(filters.processor);
      paramIndex++;
    }

    if (filters.customer_id) {
      query += ` AND t.customer_id = $${paramIndex}`;
      params.push(filters.customer_id);
      paramIndex++;
    }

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

    query += ` ORDER BY t.created_at DESC LIMIT ${filters.limit || 100} OFFSET ${filters.offset || 0}`;

    const result = await postgresManager.query(query, params);
    return result.rows;
  }

  /**
   * Get dashboard KPIs
   * @returns {Promise<Object>} Dashboard metrics
   */
  async getDashboardKPIs() {
    try {
      // MRR calculation
      const mrrResult = await postgresManager.query(`
        SELECT 
          SUM(CASE 
            WHEN billing_cycle = 'monthly' THEN amount
            WHEN billing_cycle = 'yearly' THEN amount / 12
            WHEN billing_cycle = 'quarterly' THEN amount / 3
          END) as mrr,
          COUNT(DISTINCT customer_id) as active_customers
        FROM subscriptions
        WHERE status = 'active'
      `);

      // Net new MRR (last 30 days)
      const netNewMrrResult = await postgresManager.query(`
        SELECT 
          SUM(CASE 
            WHEN billing_cycle = 'monthly' THEN amount
            WHEN billing_cycle = 'yearly' THEN amount / 12
            WHEN billing_cycle = 'quarterly' THEN amount / 3
          END) as net_new_mrr
        FROM subscriptions
        WHERE status = 'active' AND created_at >= NOW() - INTERVAL '30 days'
      `);

      // Cash balance (sum of succeeded transactions minus refunds)
      const cashResult = await postgresManager.query(`
        SELECT 
          COALESCE(SUM(net_amount), 0) as cash_balance
        FROM transactions
        WHERE status IN ('succeeded', 'partially_refunded')
      `);

      // Churn rate (last 30 days)
      const churnResult = await postgresManager.query(`
        SELECT 
          COUNT(*) FILTER (WHERE canceled_at >= NOW() - INTERVAL '30 days') as churned,
          COUNT(*) FILTER (WHERE created_at < NOW() - INTERVAL '30 days') as total_active
        FROM subscriptions
        WHERE status IN ('active', 'canceled')
      `);

      const churnRate = churnResult.rows[0].total_active > 0
        ? (churnResult.rows[0].churned / churnResult.rows[0].total_active) * 100
        : 0;

      // Top customers by spend
      const topCustomersResult = await postgresManager.query(`
        SELECT 
          c.id,
          c.name,
          c.email,
          SUM(t.amount) as total_spend,
          COUNT(t.id) as transaction_count
        FROM customers c
        JOIN transactions t ON c.id = t.customer_id
        WHERE t.status = 'succeeded'
        GROUP BY c.id, c.name, c.email
        ORDER BY total_spend DESC
        LIMIT 10
      `);

      return {
        mrr: parseFloat(mrrResult.rows[0].mrr || 0),
        net_new_mrr: parseFloat(netNewMrrResult.rows[0].net_new_mrr || 0),
        cash_balance: parseFloat(cashResult.rows[0].cash_balance || 0),
        active_customers: parseInt(mrrResult.rows[0].active_customers || 0),
        churn_rate: parseFloat(churnRate.toFixed(2)),
        top_customers: topCustomersResult.rows.map(row => ({
          id: row.id,
          name: row.name,
          email: row.email,
          total_spend: parseFloat(row.total_spend),
          transaction_count: parseInt(row.transaction_count)
        }))
      };
    } catch (error) {
      logError(error, null, 'Failed to get dashboard KPIs');
      throw error;
    }
  }
}

// Singleton instance
const paymentService = new PaymentService();

module.exports = {
  PaymentService,
  paymentService
};
