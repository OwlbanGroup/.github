/**
 * Billing and Ledger Models
 * Mongoose schemas for billing infrastructure
 * Note: For production, migrate to PostgreSQL using the SQL schema in config/migrations/001_billing_schema.sql
 */

const mongoose = require('mongoose');

// Customer Schema
const customerSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },
  billingEmail: String,
  planId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Plan'
  },
  billingAddress: {
    line1: String,
    line2: String,
    city: String,
    state: String,
    postalCode: String,
    country: String
  },
  taxId: String,
  taxExempt: {
    type: Boolean,
    default: false
  },
  paymentTerms: {
    type: Number,
    default: 30
  },
  creditLimit: Number,
  currency: {
    type: String,
    default: 'USD'
  },
  status: {
    type: String,
    enum: ['active', 'suspended', 'cancelled', 'delinquent'],
    default: 'active'
  },
  metadata: {
    type: Map,
    of: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  deletedAt: Date
});

// Plan Schema
const planSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  description: String,
  billingPeriod: {
    type: String,
    enum: ['monthly', 'quarterly', 'annual', 'usage_based'],
    required: true
  },
  basePrice: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    default: 'USD'
  },
  features: [String],
  limits: {
    type: Map,
    of: mongoose.Schema.Types.Mixed
  },
  trialDays: {
    type: Number,
    default: 0
  },
  isActive: {
    type: Boolean,
    default: true
  },
  metadata: {
    type: Map,
    of: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Subscription Schema
const subscriptionSchema = new mongoose.Schema({
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true
  },
  planId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Plan',
    required: true
  },
  status: {
    type: String,
    enum: ['active', 'trialing', 'past_due', 'cancelled', 'paused'],
    required: true
  },
  startDate: {
    type: Date,
    required: true
  },
  endDate: Date,
  trialStart: Date,
  trialEnd: Date,
  currentPeriodStart: {
    type: Date,
    required: true
  },
  currentPeriodEnd: {
    type: Date,
    required: true
  },
  seats: {
    type: Number,
    default: 1
  },
  quantity: {
    type: Number,
    default: 1
  },
  discountId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Discount'
  },
  prorationBehavior: {
    type: String,
    default: 'create_prorations'
  },
  cancelAtPeriodEnd: {
    type: Boolean,
    default: false
  },
  cancelledAt: Date,
  metadata: {
    type: Map,
    of: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Usage Record Schema
const usageRecordSchema = new mongoose.Schema({
  subscriptionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subscription',
    required: true
  },
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true
  },
  metricName: {
    type: String,
    required: true
  },
  quantity: {
    type: Number,
    required: true
  },
  unitPrice: Number,
  timestamp: {
    type: Date,
    default: Date.now
  },
  billingPeriodStart: Date,
  billingPeriodEnd: Date,
  idempotencyKey: {
    type: String,
    unique: true,
    sparse: true
  },
  metadata: {
    type: Map,
    of: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Invoice Schema
const invoiceSchema = new mongoose.Schema({
  invoiceNumber: {
    type: String,
    unique: true,
    required: true
  },
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true
  },
  subscriptionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subscription'
  },
  amountDue: {
    type: Number,
    required: true
  },
  amountPaid: {
    type: Number,
    default: 0
  },
  amountRemaining: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    default: 'USD'
  },
  status: {
    type: String,
    enum: ['draft', 'open', 'paid', 'void', 'uncollectible', 'processing'],
    required: true
  },
  dueDate: {
    type: Date,
    required: true
  },
  paidAt: Date,
  periodStart: Date,
  periodEnd: Date,
  subtotal: {
    type: Number,
    required: true
  },
  tax: {
    type: Number,
    default: 0
  },
  discount: {
    type: Number,
    default: 0
  },
  total: {
    type: Number,
    required: true
  },
  lineItems: [{
    description: String,
    quantity: Number,
    unitPrice: Number,
    amount: Number,
    period: {
      start: Date,
      end: Date
    },
    metadata: Map
  }],
  billingReason: String,
  attemptCount: {
    type: Number,
    default: 0
  },
  nextPaymentAttempt: Date,
  hostedInvoiceUrl: String,
  invoicePdfUrl: String,
  metadata: {
    type: Map,
    of: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  finalizedAt: Date
});

// Transaction Schema (Immutable Ledger)
const transactionSchema = new mongoose.Schema({
  transactionNumber: {
    type: String,
    unique: true,
    required: true
  },
  invoiceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Invoice'
  },
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    default: 'USD'
  },
  status: {
    type: String,
    enum: ['pending', 'processing', 'succeeded', 'failed', 'refunded', 'partially_refunded', 'cancelled'],
    required: true
  },
  processor: {
    type: String,
    required: true
  },
  processorId: String,
  processorStatus: String,
  paymentMethodType: String,
  paymentMethodDetails: {
    type: Map,
    of: mongoose.Schema.Types.Mixed
  },
  failureCode: String,
  failureMessage: String,
  fees: {
    type: Number,
    default: 0
  },
  netAmount: Number,
  description: String,
  statementDescriptor: String,
  receiptUrl: String,
  rawPayload: {
    type: Map,
    of: mongoose.Schema.Types.Mixed
  },
  idempotencyKey: {
    type: String,
    unique: true,
    sparse: true
  },
  metadata: {
    type: Map,
    of: String
  },
  processedAt: Date,
  settledAt: Date,
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true
  }
});

// Refund Schema
const refundSchema = new mongoose.Schema({
  refundNumber: {
    type: String,
    unique: true,
    required: true
  },
  transactionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Transaction',
    required: true
  },
  invoiceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Invoice'
  },
  amount: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    default: 'USD'
  },
  status: {
    type: String,
    enum: ['pending', 'succeeded', 'failed', 'cancelled'],
    required: true
  },
  reason: String,
  processor: {
    type: String,
    required: true
  },
  processorRefundId: String,
  failureReason: String,
  initiatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  metadata: {
    type: Map,
    of: String
  },
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true
  },
  processedAt: Date
});

// Bank Transaction Schema
const bankTransactionSchema = new mongoose.Schema({
  accountId: {
    type: String,
    required: true
  },
  bankTransactionId: {
    type: String,
    unique: true,
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    default: 'USD'
  },
  transactionDate: {
    type: Date,
    required: true
  },
  postedDate: Date,
  description: String,
  merchantName: String,
  category: String,
  pending: {
    type: Boolean,
    default: false
  },
  institution: String,
  accountType: String,
  rawPayload: {
    type: Map,
    of: mongoose.Schema.Types.Mixed
  },
  metadata: {
    type: Map,
    of: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Reconciliation Match Schema
const reconciliationMatchSchema = new mongoose.Schema({
  transactionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Transaction'
  },
  bankTxnId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'BankTransaction'
  },
  matchedAmount: {
    type: Number,
    required: true
  },
  variance: {
    type: Number,
    default: 0
  },
  confidenceScore: {
    type: Number,
    min: 0,
    max: 1
  },
  matchMethod: {
    type: String,
    enum: ['auto', 'manual', 'bulk'],
    required: true
  },
  matchedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  notes: String,
  status: {
    type: String,
    enum: ['matched', 'disputed', 'unmatched'],
    default: 'matched'
  },
  matchedAt: {
    type: Date,
    default: Date.now
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Payout Schema
const payoutSchema = new mongoose.Schema({
  payoutNumber: {
    type: String,
    unique: true,
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    default: 'USD'
  },
  status: {
    type: String,
    enum: ['pending', 'in_transit', 'paid', 'failed', 'cancelled'],
    required: true
  },
  processor: {
    type: String,
    required: true
  },
  processorPayoutId: String,
  arrivalDate: Date,
  method: String,
  destinationAccount: String,
  failureCode: String,
  failureMessage: String,
  metadata: {
    type: Map,
    of: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  processedAt: Date
});

// Dispute Schema
const disputeSchema = new mongoose.Schema({
  disputeNumber: {
    type: String,
    unique: true,
    required: true
  },
  transactionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Transaction',
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    default: 'USD'
  },
  status: {
    type: String,
    enum: ['warning_needs_response', 'warning_under_review', 'warning_closed', 'needs_response', 'under_review', 'won', 'lost'],
    required: true
  },
  reason: String,
  processor: {
    type: String,
    required: true
  },
  processorDisputeId: String,
  evidenceDueBy: Date,
  evidenceSubmitted: {
    type: Boolean,
    default: false
  },
  evidenceDetails: {
    type: Map,
    of: mongoose.Schema.Types.Mixed
  },
  networkReasonCode: String,
  metadata: {
    type: Map,
    of: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  resolvedAt: Date
});

// Audit Log Schema
const auditLogSchema = new mongoose.Schema({
  actorId: mongoose.Schema.Types.ObjectId,
  actorType: {
    type: String,
    enum: ['user', 'system', 'api_key']
  },
  action: {
    type: String,
    required: true
  },
  objectType: {
    type: String,
    required: true
  },
  objectId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  changes: {
    type: Map,
    of: mongoose.Schema.Types.Mixed
  },
  ipAddress: String,
  userAgent: String,
  requestId: String,
  metadata: {
    type: Map,
    of: String
  },
  createdAt: {
    type: Date,
    default: Date.now,
    immutable: true
  }
});

// Webhook Event Schema
const webhookEventSchema = new mongoose.Schema({
  processor: {
    type: String,
    required: true
  },
  eventId: {
    type: String,
    unique: true,
    required: true
  },
  eventType: {
    type: String,
    required: true
  },
  payload: {
    type: Map,
    of: mongoose.Schema.Types.Mixed,
    required: true
  },
  signature: String,
  verified: {
    type: Boolean,
    default: false
  },
  processed: {
    type: Boolean,
    default: false
  },
  processedAt: Date,
  errorMessage: String,
  retryCount: {
    type: Number,
    default: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Indexes
customerSchema.index({ email: 1 });
customerSchema.index({ status: 1 });
customerSchema.index({ createdAt: -1 });

subscriptionSchema.index({ customerId: 1 });
subscriptionSchema.index({ planId: 1 });
subscriptionSchema.index({ status: 1 });
subscriptionSchema.index({ currentPeriodStart: 1, currentPeriodEnd: 1 });

usageRecordSchema.index({ subscriptionId: 1 });
usageRecordSchema.index({ customerId: 1 });
usageRecordSchema.index({ timestamp: -1 });
usageRecordSchema.index({ billingPeriodStart: 1, billingPeriodEnd: 1 });

invoiceSchema.index({ customerId: 1 });
invoiceSchema.index({ subscriptionId: 1 });
invoiceSchema.index({ status: 1 });
invoiceSchema.index({ dueDate: 1 });
invoiceSchema.index({ createdAt: -1 });

transactionSchema.index({ customerId: 1 });
transactionSchema.index({ invoiceId: 1 });
transactionSchema.index({ status: 1 });
transactionSchema.index({ processor: 1, processorId: 1 }, { unique: true, sparse: true });
transactionSchema.index({ createdAt: -1 });
transactionSchema.index({ settledAt: -1 });

refundSchema.index({ transactionId: 1 });
refundSchema.index({ status: 1 });
refundSchema.index({ createdAt: -1 });

bankTransactionSchema.index({ accountId: 1 });
bankTransactionSchema.index({ transactionDate: -1 });
bankTransactionSchema.index({ pending: 1 });

reconciliationMatchSchema.index({ transactionId: 1 });
reconciliationMatchSchema.index({ bankTxnId: 1 });
reconciliationMatchSchema.index({ matchedAt: -1 });
reconciliationMatchSchema.index({ matchMethod: 1 });

payoutSchema.index({ status: 1 });
payoutSchema.index({ createdAt: -1 });
payoutSchema.index({ arrivalDate: 1 });

disputeSchema.index({ transactionId: 1 });
disputeSchema.index({ status: 1 });
disputeSchema.index({ evidenceDueBy: 1 });

auditLogSchema.index({ actorId: 1 });
auditLogSchema.index({ objectType: 1, objectId: 1 });
auditLogSchema.index({ action: 1 });
auditLogSchema.index({ createdAt: -1 });

webhookEventSchema.index({ processor: 1 });
webhookEventSchema.index({ processed: 1 });
webhookEventSchema.index({ createdAt: -1 });

// Pre-save hooks for updated_at
const updateTimestamp = function(next) {
  this.updatedAt = new Date();
  next();
};

customerSchema.pre('save', updateTimestamp);
subscriptionSchema.pre('save', updateTimestamp);
invoiceSchema.pre('save', updateTimestamp);
disputeSchema.pre('save', updateTimestamp);

// Auto-generate numbers
invoiceSchema.pre('save', async function(next) {
  if (!this.invoiceNumber) {
    const date = new Date();
    const yearMonth = date.toISOString().slice(0, 7).replace('-', '');
    const count = await this.constructor.countDocuments();
    this.invoiceNumber = `INV-${yearMonth}-${String(count + 1000).padStart(6, '0')}`;
  }
  next();
});

transactionSchema.pre('save', async function(next) {
  if (!this.transactionNumber) {
    const date = new Date();
    const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
    const count = await this.constructor.countDocuments();
    this.transactionNumber = `TXN-${dateStr}-${String(count + 1000).padStart(8, '0')}`;
  }
  if (this.amount && this.fees) {
    this.netAmount = this.amount - this.fees;
  }
  next();
});

refundSchema.pre('save', async function(next) {
  if (!this.refundNumber) {
    const date = new Date();
    const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
    const count = await this.constructor.countDocuments();
    this.refundNumber = `REF-${dateStr}-${String(count + 1000).padStart(8, '0')}`;
  }
  next();
});

// Create models
const Customer = mongoose.model('Customer', customerSchema);
const Plan = mongoose.model('Plan', planSchema);
const Subscription = mongoose.model('Subscription', subscriptionSchema);
const UsageRecord = mongoose.model('UsageRecord', usageRecordSchema);
const Invoice = mongoose.model('Invoice', invoiceSchema);
const Transaction = mongoose.model('Transaction', transactionSchema);
const Refund = mongoose.model('Refund', refundSchema);
const BankTransaction = mongoose.model('BankTransaction', bankTransactionSchema);
const ReconciliationMatch = mongoose.model('ReconciliationMatch', reconciliationMatchSchema);
const Payout = mongoose.model('Payout', payoutSchema);
const Dispute = mongoose.model('Dispute', disputeSchema);
const BillingAuditLog = mongoose.model('BillingAuditLog', auditLogSchema);
const WebhookEvent = mongoose.model('WebhookEvent', webhookEventSchema);

module.exports = {
  Customer,
  Plan,
  Subscription,
  UsageRecord,
  Invoice,
  Transaction,
  Refund,
  BankTransaction,
  ReconciliationMatch,
  Payout,
  Dispute,
  BillingAuditLog,
  WebhookEvent
};
