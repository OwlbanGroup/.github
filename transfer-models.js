/**
 * Transfer Models Module
 * MongoDB schemas for Plaid Transfer API data
 */

const mongoose = require('mongoose');

/**
 * Transfer Schema
 * Represents a single transfer transaction
 */
const transferSchema = new mongoose.Schema({
  transferId: { type: String, required: true, unique: true, index: true },
  accessToken: { type: String, required: true },
  accountId: { type: String, required: true, index: true },
  authorizationId: { type: String, index: true },
  type: { 
    type: String, 
    required: true, 
    enum: ['debit', 'credit'] 
  },
  network: { 
    type: String, 
    required: true, 
    enum: ['ach', 'same-day-ach', 'rtp', 'wire'] 
  },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  description: { type: String, required: true },
  achClass: { 
    type: String, 
    enum: ['ccd', 'ppd', 'web', 'tel'] 
  },
  user: {
    legalName: String,
    emailAddress: String,
    phoneNumber: String,
    address: {
      street: String,
      city: String,
      region: String,
      postalCode: String,
      country: String
    }
  },
  metadata: { type: Map, of: String },
  status: { 
    type: String, 
    required: true,
    enum: ['pending', 'posted', 'settled', 'cancelled', 'failed', 'returned'],
    index: true
  },
  sweepStatus: {
    type: String,
    enum: ['unswept', 'swept', 'return_swept']
  },
  failureReason: {
    achReturnCode: String,
    description: String
  },
  created: { type: Date, required: true, index: true },
  expectedSettlementDate: Date,
  expectedSweepSettlementDate: Date,
  isoCurrencyCode: String,
  standardReturnWindow: Date,
  unauthorizedReturnWindow: Date,
  guaranteeDecision: {
    type: String,
    enum: ['guaranteed', 'not_guaranteed']
  },
  guaranteeDecisionRationale: String,
  recurringTransferId: { type: String, index: true },
  originatorClientId: String,
  fundingAccountId: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

/**
 * Transfer Authorization Schema
 * Represents a transfer authorization request
 */
const transferAuthorizationSchema = new mongoose.Schema({
  authorizationId: { type: String, required: true, unique: true, index: true },
  accessToken: { type: String, required: true },
  accountId: { type: String, required: true },
  type: { 
    type: String, 
    required: true, 
    enum: ['debit', 'credit'] 
  },
  network: { 
    type: String, 
    required: true, 
    enum: ['ach', 'same-day-ach', 'rtp', 'wire'] 
  },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  user: {
    legalName: String,
    emailAddress: String,
    phoneNumber: String
  },
  decision: {
    type: String,
    enum: ['approved', 'declined', 'pending'],
    required: true
  },
  decisionRationale: {
    code: String,
    description: String
  },
  proposedTransfer: {
    achClass: String,
    accountId: String,
    fundingAccountId: String,
    type: String,
    user: Object,
    amount: Number,
    network: String,
    wireDetails: Object
  },
  created: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

/**
 * Recurring Transfer Schema
 * Represents a recurring transfer schedule
 */
const recurringTransferSchema = new mongoose.Schema({
  recurringTransferId: { type: String, required: true, unique: true, index: true },
  accessToken: { type: String, required: true },
  accountId: { type: String, required: true, index: true },
  fundingAccountId: String,
  type: { 
    type: String, 
    required: true, 
    enum: ['debit', 'credit'] 
  },
  network: { 
    type: String, 
    required: true, 
    enum: ['ach', 'same-day-ach'] 
  },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  description: { type: String, required: true },
  achClass: { 
    type: String, 
    enum: ['ccd', 'ppd', 'web'] 
  },
  schedule: {
    intervalUnit: { 
      type: String, 
      required: true,
      enum: ['week', 'month'] 
    },
    intervalCount: { type: Number, required: true, min: 1 },
    intervalExecutionDay: { type: Number, required: true },
    startDate: { type: Date, required: true },
    endDate: Date
  },
  user: {
    legalName: String,
    emailAddress: String,
    phoneNumber: String
  },
  status: { 
    type: String, 
    required: true,
    enum: ['active', 'cancelled'],
    index: true
  },
  testClock: String,
  nextOriginationDate: Date,
  transferIds: [{ type: String }],
  created: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

/**
 * Transfer Refund Schema
 * Represents a refund for a transfer
 */
const transferRefundSchema = new mongoose.Schema({
  refundId: { type: String, required: true, unique: true, index: true },
  transferId: { type: String, required: true, index: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  status: { 
    type: String, 
    required: true,
    enum: ['pending', 'posted', 'settled', 'cancelled', 'failed', 'returned'],
    index: true
  },
  failureReason: {
    achReturnCode: String,
    description: String
  },
  created: { type: Date, required: true },
  expectedSettlementDate: Date,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

/**
 * Transfer Event Schema
 * Represents events related to transfers
 */
const transferEventSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true, index: true },
  eventType: { 
    type: String, 
    required: true,
    enum: [
      'pending', 'cancelled', 'failed', 'posted', 'settled', 'returned',
      'swept', 'return_swept', 'refund_pending', 'refund_posted', 
      'refund_settled', 'refund_cancelled', 'refund_failed', 'refund_returned'
    ],
    index: true
  },
  transferId: { type: String, required: true, index: true },
  transferType: { 
    type: String, 
    required: true,
    enum: ['debit', 'credit'] 
  },
  transferAmount: { type: Number, required: true },
  failureReason: {
    achReturnCode: String,
    description: String
  },
  sweepId: String,
  sweepAmount: Number,
  refundId: String,
  originatorClientId: String,
  accountId: String,
  fundingAccountId: String,
  timestamp: { type: Date, required: true, index: true },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

/**
 * Transfer Sweep Schema
 * Represents a sweep of transfer funds
 */
const transferSweepSchema = new mongoose.Schema({
  sweepId: { type: String, required: true, unique: true, index: true },
  fundingAccountId: { type: String, required: true, index: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  status: { 
    type: String, 
    required: true,
    enum: ['pending', 'posted', 'settled', 'returned', 'failed'],
    index: true
  },
  trigger: {
    type: String,
    enum: ['manual', 'automatic']
  },
  created: { type: Date, required: true },
  settledDate: Date,
  transferIds: [{ type: String }],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

/**
 * Transfer Intent Schema
 * Represents a transfer intent for Transfer UI
 */
const transferIntentSchema = new mongoose.Schema({
  intentId: { type: String, required: true, unique: true, index: true },
  userId: { type: String, required: true, index: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  mode: { 
    type: String, 
    required: true,
    enum: ['payment', 'disbursement'] 
  },
  achClass: { 
    type: String, 
    enum: ['ccd', 'ppd', 'web'] 
  },
  accountId: String,
  description: String,
  metadata: { type: Map, of: String },
  status: { 
    type: String, 
    required: true,
    enum: ['pending', 'succeeded', 'failed'],
    index: true
  },
  authorizationId: String,
  transferId: String,
  created: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

/**
 * Transfer Originator Schema
 * Represents a platform originator
 */
const transferOriginatorSchema = new mongoose.Schema({
  originatorClientId: { type: String, required: true, unique: true, index: true },
  companyName: { type: String, required: true },
  status: { 
    type: String, 
    required: true,
    enum: ['pending', 'approved', 'denied', 'needs_info'],
    index: true
  },
  statusUpdates: [{
    status: String,
    timestamp: Date,
    reason: String
  }],
  onboardingInfo: {
    businessType: String,
    taxId: String,
    website: String,
    address: {
      street: String,
      city: String,
      region: String,
      postalCode: String,
      country: String
    }
  },
  fundingAccounts: [{
    fundingAccountId: String,
    accountNumber: String,
    routingNumber: String,
    accountName: String,
    status: String
  }],
  created: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

/**
 * Transfer Ledger Schema
 * Represents ledger balance held with Plaid
 */
const transferLedgerSchema = new mongoose.Schema({
  ledgerId: { type: String, required: true, unique: true, index: true },
  originatorClientId: { type: String, index: true },
  availableBalance: { type: Number, required: true, default: 0 },
  pendingBalance: { type: Number, required: true, default: 0 },
  currency: { type: String, default: 'USD' },
  lastUpdated: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

/**
 * Transfer Ledger Event Schema
 * Represents events affecting ledger balance
 */
const transferLedgerEventSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true, index: true },
  ledgerId: { type: String, required: true, index: true },
  eventType: { 
    type: String, 
    required: true,
    enum: ['deposit', 'withdraw', 'distribute', 'sweep', 'transfer', 'refund', 'fee'],
    index: true
  },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  balanceAfter: {
    available: Number,
    pending: Number
  },
  relatedId: String, // transferId, sweepId, etc.
  description: String,
  timestamp: { type: Date, required: true, index: true },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

/**
 * Transfer Test Clock Schema
 * Represents a test clock for sandbox testing
 */
const transferTestClockSchema = new mongoose.Schema({
  testClockId: { type: String, required: true, unique: true, index: true },
  virtualTime: { type: Date, required: true },
  name: String,
  created: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

// Create indexes for better query performance
transferSchema.index({ accountId: 1, created: -1 });
transferSchema.index({ status: 1, created: -1 });
transferSchema.index({ recurringTransferId: 1, created: -1 });
transferEventSchema.index({ transferId: 1, timestamp: -1 });
transferEventSchema.index({ eventType: 1, timestamp: -1 });
recurringTransferSchema.index({ status: 1, nextOriginationDate: 1 });

// Create models
const Transfer = mongoose.model('Transfer', transferSchema);
const TransferAuthorization = mongoose.model('TransferAuthorization', transferAuthorizationSchema);
const RecurringTransfer = mongoose.model('RecurringTransfer', recurringTransferSchema);
const TransferRefund = mongoose.model('TransferRefund', transferRefundSchema);
const TransferEvent = mongoose.model('TransferEvent', transferEventSchema);
const TransferSweep = mongoose.model('TransferSweep', transferSweepSchema);
const TransferIntent = mongoose.model('TransferIntent', transferIntentSchema);
const TransferOriginator = mongoose.model('TransferOriginator', transferOriginatorSchema);
const TransferLedger = mongoose.model('TransferLedger', transferLedgerSchema);
const TransferLedgerEvent = mongoose.model('TransferLedgerEvent', transferLedgerEventSchema);
const TransferTestClock = mongoose.model('TransferTestClock', transferTestClockSchema);

module.exports = {
  Transfer,
  TransferAuthorization,
  RecurringTransfer,
  TransferRefund,
  TransferEvent,
  TransferSweep,
  TransferIntent,
  TransferOriginator,
  TransferLedger,
  TransferLedgerEvent,
  TransferTestClock
};
