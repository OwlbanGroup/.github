/**
 * Payment Data Models
 * Provides data access layer for payment entities
 */

const paymentDB = require('./payment-db');

class PaymentModels {
  /**
   * Customer Operations
   */
  static async createCustomer(data) {
    const { userId, name, billingEmail, billingAddress, taxId, metadata = {} } = data;
    
    const query = `
      INSERT INTO payment_customers (user_id, name, billing_email, billing_address, tax_id, metadata)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;
    
    const result = await paymentDB.query(query, [
      userId, name, billingEmail, 
      JSON.stringify(billingAddress), taxId, JSON.stringify(metadata)
    ]);
    
    return result.rows[0];
  }

  static async getCustomer(customerId) {
    const query = 'SELECT * FROM payment_customers WHERE id = $1';
    const result = await paymentDB.query(query, [customerId]);
    return result.rows[0];
  }

  static async getCustomerByUserId(userId) {
    const query = 'SELECT * FROM payment_customers WHERE user_id = $1';
    const result = await paymentDB.query(query, [userId]);
    return result.rows[0];
  }

  static async updateCustomer(customerId, data) {
    const { name, billingEmail, billingAddress, taxId, metadata } = data;
    
    const query = `
      UPDATE payment_customers 
      SET name = COALESCE($2, name),
          billing_email = COALESCE($3, billing_email),
          billing_address = COALESCE($4, billing_address),
          tax_id = COALESCE($5, tax_id),
          metadata = COALESCE($6, metadata)
      WHERE id = $1
      RETURNING *
    `;
    
    const result = await paymentDB.query(query, [
      customerId, name, billingEmail,
      billingAddress ? JSON.stringify(billingAddress) : null,
      taxId,
      metadata ? JSON.stringify(metadata) : null
    ]);
    
    return result.rows[0];
  }

  /**
   * Invoice Operations
   */
  static async createInvoice(data) {
    const { 
      customerId, subscriptionId, invoiceNumber, amountDue, currency = 'USD',
      dueDate, lineItems, taxAmount = 0, discountAmount = 0, metadata = {}
    } = data;
    
    const query = `
      INSERT INTO invoices (
        customer_id, subscription_id, invoice_number, amount_due, currency,
        due_date, status, line_items, tax_amount, discount_amount, metadata
      )
      VALUES ($1, $2, $3, $4, $5, $6, 'open', $7, $8, $9, $10)
      RETURNING *
    `;
    
    const result = await paymentDB.query(query, [
      customerId, subscriptionId, invoiceNumber, amountDue, currency,
      dueDate, JSON.stringify(lineItems), taxAmount, discountAmount, JSON.stringify(metadata)
    ]);
    
    return result.rows[0];
  }

  static async getInvoice(invoiceId) {
    const query = 'SELECT * FROM invoices WHERE id = $1';
    const result = await paymentDB.query(query, [invoiceId]);
    return result.rows[0];
  }

  static async listInvoices(filters = {}) {
    const { customerId, status, limit = 50, offset = 0 } = filters;
    
    let query = 'SELECT * FROM invoices WHERE 1=1';
    const params = [];
    let paramCount = 1;
    
    if (customerId) {
      query += ` AND customer_id = $${paramCount++}`;
      params.push(customerId);
    }
    
    if (status) {
      query += ` AND status = $${paramCount++}`;
      params.push(status);
    }
    
    query += ` ORDER BY created_at DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    params.push(limit, offset);
    
    const result = await paymentDB.query(query, params);
    return result.rows;
  }

  static async updateInvoiceStatus(invoiceId, status, paidAt = null) {
    const query = `
      UPDATE invoices 
      SET status = $2, paid_at = $3
      WHERE id = $1
      RETURNING *
    `;
    
    const result = await paymentDB.query(query, [invoiceId, status, paidAt]);
    return result.rows[0];
  }

  /**
   * Transaction Operations
   */
  static async createTransaction(data) {
    const {
      invoiceId, customerId, amount, currency = 'USD', status,
      processor, processorId, processorFee = 0, paymentMethod,
      cardLast4, metadata = {}
    } = data;
    
    const netAmount = amount - processorFee;
    
    const query = `
      INSERT INTO transactions (
        invoice_id, customer_id, amount, currency, status,
        processor, processor_id, processor_fee, net_amount,
        payment_method, card_last4, metadata
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      ON CONFLICT (processor, processor_id) DO NOTHING
      RETURNING *
    `;
    
    const result = await paymentDB.query(query, [
      invoiceId, customerId, amount, currency, status,
      processor, processorId, processorFee, netAmount,
      paymentMethod, cardLast4, JSON.stringify(metadata)
    ]);
    
    return result.rows[0];
  }

  static async getTransaction(transactionId) {
    const query = 'SELECT * FROM transactions WHERE id = $1';
    const result = await paymentDB.query(query, [transactionId]);
    return result.rows[0];
  }

  static async getTransactionByProcessorId(processor, processorId) {
    const query = 'SELECT * FROM transactions WHERE processor = $1 AND processor_id = $2';
    const result = await paymentDB.query(query, [processor, processorId]);
    return result.rows[0];
  }

  static async listTransactions(filters = {}) {
    const { customerId, status, processor, fromDate, toDate, limit = 50, offset = 0 } = filters;
    
    let query = 'SELECT * FROM transactions WHERE 1=1';
    const params = [];
    let paramCount = 1;
    
    if (customerId) {
      query += ` AND customer_id = $${paramCount++}`;
      params.push(customerId);
    }
    
    if (status) {
      query += ` AND status = $${paramCount++}`;
      params.push(status);
    }
    
    if (processor) {
      query += ` AND processor = $${paramCount++}`;
      params.push(processor);
    }
    
    if (fromDate) {
      query += ` AND created_at >= $${paramCount++}`;
      params.push(fromDate);
    }
    
    if (toDate) {
      query += ` AND created_at <= $${paramCount++}`;
      params.push(toDate);
    }
    
    query += ` ORDER BY created_at DESC LIMIT $${paramCount++} OFFSET $${paramCount++}`;
    params.push(limit, offset);
    
    const result = await paymentDB.query(query, params);
    return result.rows;
  }

  static async updateTransactionStatus(transactionId, status, settledAt = null) {
    const query = `
      UPDATE transactions 
      SET status = $2, settled_at = $3
      WHERE id = $1
      RETURNING *
    `;
    
    const result = await paymentDB.query(query, [transactionId, status, settledAt]);
    return result.rows[0];
  }

  /**
   * Refund Operations
   */
  static async createRefund(data) {
    const {
      transactionId, amount, currency = 'USD', reason,
      status, processor, processorId, processorFee = 0, metadata = {}
    } = data;
    
    const query = `
      INSERT INTO refunds (
        transaction_id, amount, currency, reason, status,
        processor, processor_id, processor_fee, metadata
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (processor, processor_id) DO NOTHING
      RETURNING *
    `;
    
    const result = await paymentDB.query(query, [
      transactionId, amount, currency, reason, status,
      processor, processorId, processorFee, JSON.stringify(metadata)
    ]);
    
    return result.rows[0];
  }

  static async getRefund(refundId) {
    const query = 'SELECT * FROM refunds WHERE id = $1';
    const result = await paymentDB.query(query, [refundId]);
    return result.rows[0];
  }

  static async listRefunds(transactionId) {
    const query = 'SELECT * FROM refunds WHERE transaction_id = $1 ORDER BY created_at DESC';
    const result = await paymentDB.query(query, [transactionId]);
    return result.rows;
  }

  /**
   * Webhook Event Operations
   */
  static async createWebhookEvent(data) {
    const { processor, eventId, eventType, payload } = data;
    
    const query = `
      INSERT INTO webhook_events (processor, event_id, event_type, payload)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (processor, event_id) DO NOTHING
      RETURNING *
    `;
    
    const result = await paymentDB.query(query, [
      processor, eventId, eventType, JSON.stringify(payload)
    ]);
    
    return result.rows[0];
  }

  static async markWebhookProcessed(eventId, success = true, errorMessage = null) {
    const query = `
      UPDATE webhook_events 
      SET processed = $2, processed_at = NOW(), error_message = $3
      WHERE id = $1
      RETURNING *
    `;
    
    const result = await paymentDB.query(query, [eventId, success, errorMessage]);
    return result.rows[0];
  }

  /**
   * Audit Log Operations
   */
  static async createAuditLog(data) {
    const {
      actorId, actorEmail, action, objectType, objectId,
      changes, ipAddress, userAgent, metadata = {}
    } = data;
    
    const query = `
      INSERT INTO payment_audit_logs (
        actor_id, actor_email, action, object_type, object_id,
        changes, ip_address, user_agent, metadata
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;
    
    const result = await paymentDB.query(query, [
      actorId, actorEmail, action, objectType, objectId,
      JSON.stringify(changes), ipAddress, userAgent, JSON.stringify(metadata)
    ]);
    
    return result.rows[0];
  }

  /**
   * Analytics and Reporting
   */
  static async getRevenueMetrics(startDate, endDate) {
    const query = `
      SELECT 
        COUNT(*) as total_transactions,
        SUM(amount) as total_revenue,
        SUM(net_amount) as net_revenue,
        SUM(processor_fee) as total_fees,
        AVG(amount) as avg_transaction_value
      FROM transactions
      WHERE status = 'settled'
        AND created_at >= $1
        AND created_at <= $2
    `;
    
    const result = await paymentDB.query(query, [startDate, endDate]);
    return result.rows[0];
  }

  static async getMRR() {
    const query = `
      SELECT 
        SUM(sp.price) as mrr,
        COUNT(DISTINCT s.customer_id) as active_customers
      FROM subscriptions s
      JOIN subscription_plans sp ON s.plan_id = sp.id
      WHERE s.status = 'active'
        AND sp.interval = 'monthly'
    `;
    
    const result = await paymentDB.query(query);
    return result.rows[0];
  }
}

module.exports = PaymentModels;
