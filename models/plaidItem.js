/**
 * Plaid Item Model
 * Stores Plaid Items (linked financial institution connections) with
 * duplicate prevention, error state tracking, and consent management.
 *
 * Per Plaid Production Launch Checklist:
 * - Access tokens and Item IDs stored securely, never exposed client-side
 * - Duplicate Item prevention via institution_id + userId unique constraint
 * - Error state tracking for update mode flows
 * - Consent expiration tracking for PENDING_EXPIRATION webhook
 */

const mongoose = require('mongoose');

const plaidItemSchema = new mongoose.Schema({
  // Core identifiers — stored securely, never exposed client-side
  itemId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  accessToken: {
    type: String,
    required: true
  },

  // User association
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  // Institution info for duplicate prevention
  institutionId: {
    type: String,
    required: true,
    index: true
  },
  institutionName: {
    type: String,
    default: ''
  },

  // Products enabled on this Item
  products: [{
    type: String,
    enum: [
      'transactions', 'auth', 'identity', 'assets', 'investments',
      'liabilities', 'payment_initiation', 'transfer', 'income_verification',
      'identity_verification', 'balance', 'signal'
    ]
  }],

  // Item status tracking
  status: {
    type: String,
    enum: ['active', 'error', 'pending_expiration', 'revoked', 'removed'],
    default: 'active',
    index: true
  },

  // Error state for update mode (ITEM_LOGIN_REQUIRED, etc.)
  error: {
    errorType: String,
    errorCode: String,
    errorMessage: String,
    displayMessage: String,
    occurredAt: Date
  },

  // Consent and expiration tracking
  consentExpirationTime: {
    type: Date,
    default: null
  },

  // Transaction sync cursor for /transactions/sync
  transactionsCursor: {
    type: String,
    default: null
  },

  // Webhook URL configured for this Item
  webhookUrl: {
    type: String,
    default: null
  },

  // Available accounts on this Item
  accounts: [{
    accountId: { type: String, required: true },
    name: String,
    officialName: String,
    type: String,       // depository, credit, loan, investment, other
    subtype: String,
    mask: String,       // Last 4 digits — use mask, never display full account numbers
    balances: {
      available: Number,
      current: Number,
      limit: Number,
      isoCurrencyCode: String
    },
    lastUpdated: { type: Date, default: Date.now }
  }],

  // Metadata
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  lastSuccessfulUpdate: {
    type: Date,
    default: null
  },
  removedAt: {
    type: Date,
    default: null
  }
});

// Compound unique index: prevent duplicate Items per user per institution
plaidItemSchema.index({ userId: 1, institutionId: 1 }, {
  unique: true,
  partialFilterExpression: { status: { $ne: 'removed' } }
});

// Index for finding Items in error state (for update mode)
plaidItemSchema.index({ status: 1, 'error.errorCode': 1 });

// Index for consent expiration monitoring
plaidItemSchema.index({ consentExpirationTime: 1 }, {
  partialFilterExpression: { consentExpirationTime: { $ne: null } }
});

// Pre-save hook to update timestamps
plaidItemSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

// Instance method: mark Item as errored (triggers update mode flow)
plaidItemSchema.methods.setError = function (errorData) {
  this.status = 'error';
  this.error = {
    errorType: errorData.error_type,
    errorCode: errorData.error_code,
    errorMessage: errorData.error_message,
    displayMessage: errorData.display_message,
    occurredAt: new Date()
  };
  return this.save();
};

// Instance method: clear error after successful update mode
plaidItemSchema.methods.clearError = function () {
  this.status = 'active';
  this.error = undefined;
  this.lastSuccessfulUpdate = new Date();
  return this.save();
};

// Instance method: soft-remove Item
plaidItemSchema.methods.softRemove = function () {
  this.status = 'removed';
  this.removedAt = new Date();
  return this.save();
};

// Static method: find active Items for a user
plaidItemSchema.statics.findActiveByUser = function (userId) {
  return this.find({ userId, status: { $ne: 'removed' } }).sort({ createdAt: -1 });
};

// Static method: find Items in error state for a user
plaidItemSchema.statics.findErroredByUser = function (userId) {
  return this.find({ userId, status: 'error' }).sort({ 'error.occurredAt': -1 });
};

// Static method: check for duplicate Item (same user + institution)
plaidItemSchema.statics.isDuplicate = async function (userId, institutionId) {
  const existing = await this.findOne({
    userId,
    institutionId,
    status: { $ne: 'removed' }
  });
  return !!existing;
};

// Static method: find by Plaid item_id
plaidItemSchema.statics.findByItemId = function (itemId) {
  return this.findOne({ itemId });
};

// Static method: find by access token
plaidItemSchema.statics.findByAccessToken = function (accessToken) {
  return this.findOne({ accessToken });
};

const PlaidItem = mongoose.model('PlaidItem', plaidItemSchema);

module.exports = { PlaidItem };
