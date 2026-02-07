/**
 * Payment Services
 * Handles payment processing, Stripe integration, and business logic
 */

const Stripe = require('stripe');
const PaymentModels = require('../models/payment-models');

class PaymentService {
  constructor() {
    this.stripe = null;
    this.isInitialized = false;
  }

  /**
   * Initialize Stripe client
   */
  initialize() {
    if (this.isInitialized) return;

    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      console.warn('⚠️ STRIPE_SECRET_KEY not configured - payment processing disabled');
      return;
    }

    this.stripe = new Stripe(stripeKey, {
      apiVersion: '2023-10-16',
      maxNetworkRetries: 3,
      timeout: 30000
    });

    this.isInitialized = true;
    console.log('✅ Stripe payment service initialized');
  }

  /**
   * Create or get customer
   */
  async getOrCreateCustomer(userId, userData) {
    // Check if customer exists
    let customer = await PaymentModels.getCustomerByUserId(userId);
    
    if (!customer) {
      // Create in our database
      customer = await PaymentModels.createCustomer({
        userId,
        name: userData.name || userData.username,
        billingEmail: userData.email,
        billingAddress: userData.billingAddress,
        taxId: userData.taxId,
        metadata: { source: 'auto-created' }
      });

      // Create in Stripe if available
      if (this.stripe) {
        try {
          const stripeCustomer = await this.stripe.customers.create({
            email: userData.email,
            name: userData.name || userData.username,
            metadata: {
              internal_customer_id: customer.id,
              user_id: userId
            }
          });

          // Update with Stripe ID
          await PaymentModels.updateCustomer(customer.id, {
            metadata: { stripe_customer_id: stripeCustomer.id }
          });
        } catch (error) {
          console.error('Failed to create Stripe customer:', error.message);
        }
      }
    }

    return customer;
  }

  /**
   * Create invoice
   */
  async createInvoice(customerId, lineItems, options = {}) {
    const {
      subscriptionId = null,
      dueDate = null,
      taxAmount = 0,
      discountAmount = 0,
      metadata = {}
    } = options;

    // Calculate total
    const subtotal = lineItems.reduce((sum, item) => sum + (item.amount * item.quantity), 0);
    const amountDue = subtotal + taxAmount - discountAmount;

    // Generate invoice number
    const invoiceNumber = `INV-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

    // Create invoice
    const invoice = await PaymentModels.createInvoice({
      customerId,
      subscriptionId,
      invoiceNumber,
      amountDue,
      currency: 'USD',
      dueDate,
      lineItems,
      taxAmount,
      discountAmount,
      metadata
    });

    return invoice;
  }

  /**
   * Process payment with Stripe
   */
  async processPayment(invoiceId, paymentMethodId, options = {}) {
    if (!this.stripe) {
      throw new Error('Stripe not initialized');
    }

    const invoice = await PaymentModels.getInvoice(invoiceId);
    if (!invoice) {
      throw new Error('Invoice not found');
    }

    const customer = await PaymentModels.getCustomer(invoice.customer_id);
    if (!customer) {
      throw new Error('Customer not found');
    }

    const stripeCustomerId = customer.metadata?.stripe_customer_id;
    if (!stripeCustomerId) {
      throw new Error('Stripe customer ID not found');
    }

    try {
      // Create payment intent
      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: Math.round(invoice.amount_due * 100), // Convert to cents
        currency: invoice.currency.toLowerCase(),
        customer: stripeCustomerId,
        payment_method: paymentMethodId,
        confirm: true,
        automatic_payment_methods: {
          enabled: true,
          allow_redirects: 'never'
        },
        metadata: {
          invoice_id: invoiceId,
          invoice_number: invoice.invoice_number
        }
      });

      // Get payment method details for card info
      const paymentMethod = await this.stripe.paymentMethods.retrieve(paymentMethodId);
      const cardLast4 = paymentMethod.card?.last4 || null;

      // Calculate Stripe fee (approximate: 2.9% + $0.30)
      const processorFee = (invoice.amount_due * 0.029) + 0.30;

      // Create transaction record
      const transaction = await PaymentModels.createTransaction({
        invoiceId,
        customerId: customer.id,
        amount: invoice.amount_due,
        currency: invoice.currency,
        status: paymentIntent.status === 'succeeded' ? 'settled' : 'pending',
        processor: 'stripe',
        processorId: paymentIntent.id,
        processorFee,
        paymentMethod: paymentMethod.type,
        cardLast4,
        metadata: {
          payment_intent: paymentIntent.id,
          payment_method: paymentMethodId
        }
      });

      // Update invoice status
      if (paymentIntent.status === 'succeeded') {
        await PaymentModels.updateInvoiceStatus(invoiceId, 'paid', new Date());
      }

      return {
        transaction,
        paymentIntent,
        status: paymentIntent.status
      };
    } catch (error) {
      // Create failed transaction record
      await PaymentModels.createTransaction({
        invoiceId,
        customerId: customer.id,
        amount: invoice.amount_due,
        currency: invoice.currency,
        status: 'failed',
        processor: 'stripe',
        processorId: null,
        processorFee: 0,
        paymentMethod: 'card',
        metadata: {
          error: error.message,
          error_code: error.code
        }
      });

      throw error;
    }
  }

  /**
   * Create refund
   */
  async createRefund(transactionId, amount, reason = null) {
    if (!this.stripe) {
      throw new Error('Stripe not initialized');
    }

    const transaction = await PaymentModels.getTransaction(transactionId);
    if (!transaction) {
      throw new Error('Transaction not found');
    }

    if (transaction.status !== 'settled') {
      throw new Error('Can only refund settled transactions');
    }

    if (transaction.processor !== 'stripe') {
      throw new Error('Only Stripe transactions can be refunded via this method');
    }

    try {
      // Create refund in Stripe
      const stripeRefund = await this.stripe.refunds.create({
        payment_intent: transaction.processor_id,
        amount: amount ? Math.round(amount * 100) : undefined, // Partial or full refund
        reason: reason || 'requested_by_customer',
        metadata: {
          transaction_id: transactionId
        }
      });

      // Calculate refund fee
      const refundAmount = stripeRefund.amount / 100;
      const refundFee = 0; // Stripe doesn't charge for refunds, but doesn't return processing fee

      // Create refund record
      const refund = await PaymentModels.createRefund({
        transactionId,
        amount: refundAmount,
        currency: transaction.currency,
        reason,
        status: stripeRefund.status === 'succeeded' ? 'succeeded' : 'pending',
        processor: 'stripe',
        processorId: stripeRefund.id,
        processorFee: refundFee,
        metadata: {
          stripe_refund_id: stripeRefund.id
        }
      });

      // Update transaction status
      if (stripeRefund.status === 'succeeded') {
        await PaymentModels.updateTransactionStatus(transactionId, 'refunded');
      }

      return {
        refund,
        stripeRefund
      };
    } catch (error) {
      console.error('Refund failed:', error.message);
      throw error;
    }
  }

  /**
   * Handle Stripe webhook
   */
  async handleStripeWebhook(event, signature) {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    
    if (!webhookSecret) {
      console.warn('STRIPE_WEBHOOK_SECRET not configured - skipping signature verification');
    } else {
      try {
        // Verify webhook signature
        event = this.stripe.webhooks.constructEvent(
          event,
          signature,
          webhookSecret
        );
      } catch (error) {
        throw new Error(`Webhook signature verification failed: ${error.message}`);
      }
    }

    // Store webhook event for idempotency
    const webhookEvent = await PaymentModels.createWebhookEvent({
      processor: 'stripe',
      eventId: event.id,
      eventType: event.type,
      payload: event
    });

    if (!webhookEvent) {
      // Event already processed
      return { processed: false, reason: 'duplicate' };
    }

    try {
      // Process event based on type
      let result;
      
      switch (event.type) {
        case 'payment_intent.succeeded':
          result = await this.handlePaymentIntentSucceeded(event.data.object);
          break;
          
        case 'payment_intent.payment_failed':
          result = await this.handlePaymentIntentFailed(event.data.object);
          break;
          
        case 'charge.refunded':
          result = await this.handleChargeRefunded(event.data.object);
          break;
          
        case 'customer.subscription.created':
        case 'customer.subscription.updated':
        case 'customer.subscription.deleted':
          result = await this.handleSubscriptionEvent(event.type, event.data.object);
          break;
          
        default:
          console.log(`Unhandled webhook event type: ${event.type}`);
          result = { handled: false };
      }

      // Mark webhook as processed
      await PaymentModels.markWebhookProcessed(webhookEvent.id, true);

      return { processed: true, result };
    } catch (error) {
      // Mark webhook as failed
      await PaymentModels.markWebhookProcessed(webhookEvent.id, false, error.message);
      throw error;
    }
  }

  /**
   * Handle payment intent succeeded
   */
  async handlePaymentIntentSucceeded(paymentIntent) {
    const transaction = await PaymentModels.getTransactionByProcessorId('stripe', paymentIntent.id);
    
    if (transaction && transaction.status !== 'settled') {
      await PaymentModels.updateTransactionStatus(transaction.id, 'settled', new Date());
      
      if (transaction.invoice_id) {
        await PaymentModels.updateInvoiceStatus(transaction.invoice_id, 'paid', new Date());
      }
    }

    return { updated: !!transaction };
  }

  /**
   * Handle payment intent failed
   */
  async handlePaymentIntentFailed(paymentIntent) {
    const transaction = await PaymentModels.getTransactionByProcessorId('stripe', paymentIntent.id);
    
    if (transaction) {
      await PaymentModels.updateTransactionStatus(transaction.id, 'failed');
    }

    return { updated: !!transaction };
  }

  /**
   * Handle charge refunded
   */
  async handleChargeRefunded(charge) {
    // Find transaction by payment intent
    const transaction = await PaymentModels.getTransactionByProcessorId('stripe', charge.payment_intent);
    
    if (transaction) {
      await PaymentModels.updateTransactionStatus(transaction.id, 'refunded');
    }

    return { updated: !!transaction };
  }

  /**
   * Handle subscription events
   */
  async handleSubscriptionEvent(eventType, subscription) {
    // Subscription handling would go here
    // For now, just log
    console.log(`Subscription event: ${eventType}`, subscription.id);
    return { handled: true };
  }

  /**
   * Get dashboard overview metrics
   */
  async getDashboardOverview(startDate, endDate) {
    const [revenueMetrics, mrrData] = await Promise.all([
      PaymentModels.getRevenueMetrics(startDate, endDate),
      PaymentModels.getMRR()
    ]);

    return {
      mrr: parseFloat(mrrData?.mrr || 0),
      activeCustomers: parseInt(mrrData?.active_customers || 0),
      totalRevenue: parseFloat(revenueMetrics?.total_revenue || 0),
      netRevenue: parseFloat(revenueMetrics?.net_revenue || 0),
      totalFees: parseFloat(revenueMetrics?.total_fees || 0),
      totalTransactions: parseInt(revenueMetrics?.total_transactions || 0),
      avgTransactionValue: parseFloat(revenueMetrics?.avg_transaction_value || 0)
    };
  }
}

// Singleton instance
const paymentService = new PaymentService();

module.exports = paymentService;
