/**
 * Plaid Layer Session Model
 * Tracks the lifecycle of a Plaid Layer onboarding session — from session token
 * creation through authentication, profile retrieval, and account linking.
 */

const mongoose = require('mongoose');

const plaidLayerSessionSchema = new mongoose.Schema({
  // The client-side user identifier passed when creating the session token
  userId: {
    type: String,
    required: true,
    index: true
  },

  // The Layer template ID used for this session
  templateId: {
    type: String,
    required: true
  },

  // The link_token returned by /session/token/create
  linkToken: {
    type: String,
    required: true
  },

  // Plaid session ID (if returned)
  sessionId: {
    type: String,
    index: true,
    sparse: true
  },

  // The public_token received from onSuccess / SESSION_FINISHED webhook
  publicToken: {
    type: String,
    sparse: true
  },

  // The permanent access_token obtained after exchanging the public_token
  accessToken: {
    type: String,
    sparse: true
  },

  // The Plaid Item ID associated with the linked account
  itemId: {
    type: String,
    sparse: true
  },

  // Phone number used for this Layer session (stored normalised as +1XXXXXXXXXX)
  phoneNumber: {
    type: String
  },

  // Session lifecycle status
  status: {
    type: String,
    enum: [
      'created',              // Session token created, waiting for user to start
      'layer_ready',          // User is eligible for Layer
      'layer_not_available',  // User not eligible — may try Extended Autofill
      'autofill_ready',       // User eligible via Extended Autofill
      'autofill_not_available', // Neither Layer nor Extended Autofill available
      'authenticated',        // LAYER_AUTHENTICATION_PASSED received
      'finished',             // SESSION_FINISHED received — data available
      'exchanged',            // public_token exchanged for access_token
      'failed',               // Session failed (e.g. OTP failures)
      'expired'               // Session token expired without completion
    ],
    default: 'created',
    index: true
  },

  // User profile data returned by Layer after session completion
  profile: {
    fullName: String,
    firstName: String,
    lastName: String,
    email: String,
    phoneNumber: String,
    dateOfBirth: String,
    ssn: String,           // Last 4 digits only in practice
    address: {
      street: String,
      city: String,
      region: String,
      postalCode: String,
      country: String
    }
  },

  // Linked financial accounts
  accounts: [{
    accountId: String,
    name: String,
    officialName: String,
    type: String,          // e.g. 'depository', 'credit', 'investment'
    subtype: String,       // e.g. 'checking', 'savings', 'credit card'
    mask: String,          // Last 4 digits of account number
    institutionId: String,
    institutionName: String,
    balances: {
      available: Number,
      current: Number,
      limit: Number,
      currency: { type: String, default: 'USD' }
    }
  }],

  // Layer-specific event log for debugging / auditing
  events: [{
    event: String,
    timestamp: { type: Date, default: Date.now },
    metadata: mongoose.Schema.Types.Mixed
  }],

  // Authentication method used (populated from webhook / event data)
  authenticationMethod: {
    type: String,
    enum: ['sna', 'otp', 'passkey', 'unknown'],
    default: 'unknown'
  },

  // Whether the user was onboarded via Extended Autofill
  extendedAutofill: {
    type: Boolean,
    default: false
  },

  // Timestamps
  authenticatedAt: Date,
  finishedAt: Date,
  exchangedAt: Date,

  // Link token expiration
  linkTokenExpiration: Date
}, {
  timestamps: true // adds createdAt and updatedAt automatically
});

// Compound indexes for common queries
plaidLayerSessionSchema.index({ userId: 1, status: 1 });
plaidLayerSessionSchema.index({ userId: 1, createdAt: -1 });
plaidLayerSessionSchema.index({ linkToken: 1 }, { unique: true });

/**
 * Record a Layer event on this session.
 */
plaidLayerSessionSchema.methods.addEvent = function (event, metadata = {}) {
  this.events.push({ event, timestamp: new Date(), metadata });
  return this.save();
};

/**
 * Transition the session to a new status and persist.
 */
plaidLayerSessionSchema.methods.transitionTo = function (newStatus, extraFields = {}) {
  this.status = newStatus;
  Object.assign(this, extraFields);
  return this.save();
};

/**
 * Find the most recent active session for a user.
 */
plaidLayerSessionSchema.statics.findActiveSession = function (userId) {
  return this.findOne({
    userId,
    status: { $nin: ['failed', 'expired', 'exchanged'] }
  }).sort({ createdAt: -1 });
};

const PlaidLayerSession = mongoose.model('PlaidLayerSession', plaidLayerSessionSchema);

module.exports = { PlaidLayerSession };
