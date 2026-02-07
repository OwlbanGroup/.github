/**
 * Webhook Service
 * Handles webhook ingestion and processing from payment processors
 */

const Stripe = require('stripe');
const { postgresManager } = require('../database/postgres');
const { paymentService } = require('./payment-service');
const { logger, logError, logInfo } = require('../logger');

class WebhookService {
  constructor() {
    this.stripe = null;
    this.webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  }

  /**
   * Initialize webhook service
   */
  initialize() {
    if (process.env.STRIPE_SECRET_KEY) {
      this.stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
        apiVersion: '2023-10-16'
      });
    }
  }

  /**
   * Verify Stripe webhook signature
   * @param {string} payload - Raw request body
   * @param {string} signature - Stripe signature header
   * @returns {Object} Verified event
   */
  verifyStripeSignature(payload, signature) {
    if (!this.webhookSecret) {
      throw new Error('Stripe webhook secret not configured');
    }

    try {
      return this.stripe.webhooks.constructEvent(
        payload,
        signature,
        this.webhookSecret
      );
    } catch (error) {
      logError(error, null, 'Stripe signature verification failed');
      throw new Error('Invalid signature');
    }
  }

  /**
   * Store webhook event for idempotency
   * @param {string} processor - Payment processor name
   * @param {Object} event - Webhook event
   * @returns {Promise<boolean>} True if event is new, false if duplicate
   */
  async storeWebhookEvent(processor, event) {
    try {
      const result = await postgresManager.query(
        `INSERT INTO webhook_events (processor, event_id, event_type, payload, created_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (processor, event_id) DO NOTHING
         RETURNING id`,
        [processor, event.id, event.type, JSON.stringify(event)]
      );

      // If no rows returned, event already exists
      return result.rows.length > 0;
    } catch (error) {
      logError(error, null, 'Failed to store webhook event');
      throw error;
    }
  }

  /**
   * Mark webhook event as processed
   * @param {string} processor - Payment processor name
   * @param {string} eventId - Event ID
   */
  async markEventProcessed(processor, eventId, success = true, errorMessage = null) {
    try {
      await postgresManager.query(
        `UPDATE webhook_events 
         SET processed = $1, processed_at = NOW(), error_message = $2
         WHERE processor = $3 AND event_id = $4`,
        [success, errorMessage, processor, eventId]
      );
    } catch (error) {
      logError(error, null, 'Failed to mark event as processed');
    }
  }

  /**
   * Process Stripe webhook event
   * @param {Object} event - Stripe event
   * @returns {Promise<Object>} Processing result
   */
  async processStripeWebhook(event) {
    try {
      // Check if event already processed
      const isNew = await this.storeWebhookEvent('stripe', event);
      if (!isNew) {
        logger.info(`Duplicate Stripe event ignored: ${event.id}`);
        return { status: 'duplicate', event_id: event.id };
      }

      logInfo(`Processing Stripe webhook: ${event.type} - ${event.id}`);

      let result;
      switch (event.type) {
        case 'payment_intent.succeeded':
          result = await this.handlePaymentIntentSucceeded(event.data.object);
          break;

        case 'payment_intent.payment_failed':
          result = await this.handlePaymentIntentFailed(event.data.object);
          break;

        case 'charge.succeeded':
          result = await this.handleChargeSucceeded(event.data.object);
          break;

        case 'charge.refunded':
          result = await this.handleChargeRefunded(event.data.object);
          break;

        case 'customer.subscription.created':
        case 'customer.subscription.updated':
          result = await this.handleSubscriptionUpdated(event.data.object);
          break;

        case 'customer.subscription.deleted':
          result = await this.handleSubscriptionDeleted(event.data.object);
          break;

        case 'invoice.paid':
          result = await this.handleInvoicePaid(event.data.object);
          break;

        case 'invoice.payment_failed':
          result = await this.handleInvoicePaymentFailed(event.data.object);
          break;

        case 'payout.paid':
        case 'payout.failed':
          result = await this.handlePayout(event.data.object);
          break;

        default:
          logger.info(`Unhandled Stripe event type: ${event.type}`);
          result = { status: 'ignored', event_type: event.type };
      }

      await this.markEventProcessed('stripe', event.id, true);
      return result;
    } catch (error) {
      logError(error, null, `Failed to process Stripe webhook: ${event.type}`);
      await this.markEventProcessed('stripe', event.id, false, error.message);
      throw error;
    }
  }

  /**
   * Handle payment intent succeeded
   */
  async handlePaymentIntentSucceeded(paymentIntent) {
    try {
      // Find customer by Stripe customer ID
      const customerResult = await postgresManager.query(
        'SELECT id FROM customers WHERE stripe_customer_id = $1',
        [paymentIntent.customer]
      );

      if (customerResult.rows.length === 0) {
        logger.warn(`Customer not found for Stripe ID: ${paymentIntent.customer}`);
        return { status: 'customer_not_found' };
      }

      const customerId = customerResult.rows[0].id;

      // Extract payment method details
      const paymentMethod = paymentIntent.charges?.data[0]?.payment_method_details;
      const card = paymentMethod?.card;

      // Record transaction
      const transaction = await paymentService.recordTransaction({
        customer_id: customerId,
        invoice_id: paymentIntent.metadata?.invoice_id || null,
        amount: paymentIntent.amount / 100, // Convert from cents
        currency: paymentIntent.currency.toUpperCase(),
        status: 'succeeded',
        processor: 'stripe',
        processor_id: paymentIntent.id,
        processor_fee: (paymentIntent.charges?.data[0]?.balance_transaction?.fee || 0) / 100,
        payment_method: paymentMethod?.type || 'card',
        card_last4: card?.last4 || null,
        card_brand: card?.brand || null,
        metadata: paymentIntent.metadata || {},
        raw_payload: paymentIntent
      });

      logInfo(`Payment intent succeeded: ${paymentIntent.id} -> Transaction ${transaction.id}`);
      return { status: 'success', transaction_id: transaction.id };
    } catch (error) {
      logError(error, null, 'Failed to handle payment intent succeeded');
      throw error;
    }
  }

  /**
   * Handle payment intent failed
   */
  async handlePaymentIntentFailed(paymentIntent) {
    try {
      const customerResult = await postgresManager.query(
        'SELECT id FROM customers WHERE stripe_customer_id = $1',
        [paymentIntent.customer]
      );

      if (customerResult.rows.length === 0) {
        return { status: 'customer_not_found' };
      }

      const customerId = customerResult.rows[0].id;

      const transaction = await paymentService.recordTransaction({
        customer_id: customerId,
        invoice_id: paymentIntent.metadata?.invoice_id || null,
        amount: paymentIntent.amount / 100,
        currency: paymentIntent.currency.toUpperCase(),
        status: 'failed',
        processor: 'stripe',
        processor_id: paymentIntent.id,
        failure_code: paymentIntent.last_payment_error?.code || null,
        failure_message: paymentIntent.last_payment_error?.message || null,
        metadata: paymentIntent.metadata || {},
        raw_payload: paymentIntent
      });

      logInfo(`Payment intent failed: ${paymentIntent.id} -> Transaction ${transaction.id}`);
      return { status: 'recorded', transaction_id: transaction.id };
    } catch (error) {
      logError(error, null, 'Failed to handle payment intent failed');
      throw error;
    }
  }

  /**
   * Handle charge succeeded
   */
  async handleChargeSucceeded(charge) {
    // Similar to payment intent succeeded, but for direct charges
    logInfo(`Charge succeeded: ${charge.id}`);
    return { status: 'success' };
  }

  /**
   * Handle charge refunded
   */
  async handleChargeRefunded(charge) {
    try {
      // Find the original transaction
      const txnResult = await postgresManager.query(
        'SELECT id FROM transactions WHERE processor = $1 AND processor_id = $2',
        ['stripe', charge.payment_intent]
      );

      if (txnResult.rows.length === 0) {
        logger.warn(`Transaction not found for charge: ${charge.id}`);
        return { status: 'transaction_not_found' };
      }

      const transactionId = txnResult.rows[0].id;

      // Update transaction status
      await postgresManager.query(
        `UPDATE transactions 
         SET status = CASE 
           WHEN $1 >= amount THEN 'refunded' 
           ELSE 'partially_refunded' 
         END
         WHERE id = $2`,
        [charge.amount_refunded / 100, transactionId]
      );

      logInfo(`Charge refunded: ${charge.id} -> Transaction ${transactionId}`);
      return { status: 'success', transaction_id: transactionId };
    } catch (error) {
      logError(error, null, 'Failed to handle charge refunded');
      throw error;
    }
  }

  /**
   * Handle subscription updated
   */
  async handleSubscriptionUpdated(subscription) {
    try {
      await postgresManager.query(
        `UPDATE subscriptions 
         SET status = $1, updated_at = NOW()
         WHERE stripe_subscription_id = $2`,
        [subscription.status, subscription.id]
      );

      logInfo(`Subscription updated: ${subscription.id}`);
      return { status: 'success' };
    } catch (error) {
      logError(error, null, 'Failed to handle subscription updated');
      throw error;
    }
  }

  /**
   * Handle subscription deleted
   */
  async handleSubscriptionDeleted(subscription) {
    try {
      await postgresManager.query(
        `UPDATE subscriptions 
         SET status = 'canceled', canceled_at = NOW(), updated_at = NOW()
         WHERE stripe_subscription_id = $1`,
        [subscription.id]
      );

      logInfo(`Subscription deleted: ${subscription.id}`);
      return { status: 'success' };
    } catch (error) {
      logError(error, null, 'Failed to handle subscription deleted');
      throw error;
    }
  }

  /**
   * Handle invoice paid
   */
  async handleInvoicePaid(invoice) {
    try {
      await postgresManager.query(
        `UPDATE invoices 
         SET status = 'paid', paid_at = NOW(), updated_at = NOW()
         WHERE stripe_invoice_id = $1`,
        [invoice.id]
      );

      logInfo(`Invoice paid: ${invoice.id}`);
      return { status: 'success' };
    } catch (error) {
      logError(error, null, 'Failed to handle invoice paid');
      throw error;
    }
  }

  /**
   * Handle invoice payment failed
   */
  async handleInvoicePaymentFailed(invoice) {
    try {
      await postgresManager.query(
        `UPDATE invoices 
         SET status = 'uncollectible', updated_at = NOW()
         WHERE stripe_invoice_id = $1`,
        [invoice.id]
      );

      logInfo(`Invoice payment failed: ${invoice.id}`);
      return { status: 'success' };
    } catch (error) {
      logError(error, null, 'Failed to handle invoice payment failed');
      throw error;
    }
  }

  /**
   * Handle payout
   */
  async handlePayout(payout) {
    try {
      const result = await postgresManager.query(
        `INSERT INTO payouts (amount, currency, status, processor, processor_payout_id, arrival_date, description, processed_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
         ON CONFLICT (processor_payout_id) 
         DO UPDATE SET status = $3, processed_at = NOW()
         RETURNING id`,
        [
          payout.amount / 100,
          payout.currency.toUpperCase(),
          payout.status,
          'stripe',
          payout.id,
          new Date(payout.arrival_date * 1000),
          payout.description || null
        ]
      );

      logInfo(`Payout processed: ${payout.id}`);
      return { status: 'success', payout_id: result.rows[0].id };
    } catch (error) {
      logError(error, null, 'Failed to handle payout');
      throw error;
    }
  }
}

// Singleton instance
const webhookService = new WebhookService();

module.exports = {
  WebhookService,
  webhookService
};
