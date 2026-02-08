/**
 * Plaid Production Launch Checklist Model
 * Based on Plaid.com's official launch checklist
 */

const mongoose = require('mongoose');

// Checklist Item Schema
const checklistItemSchema = new mongoose.Schema({
  id: { type: String, required: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  category: { type: String, required: true },
  priority: { type: String, enum: ['required', 'recommended', 'optional'], default: 'recommended' },
  productSpecific: { type: [String], default: [] }, // Which Plaid products this applies to
  documentationUrl: { type: String },
  completed: { type: Boolean, default: false },
  completedAt: { type: Date },
  notes: { type: String }
});

// Plaid Checklist Progress Schema
const plaidChecklistSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  projectName: { type: String, default: 'Default Project' },
  plaidProducts: { type: [String], default: [] }, // Auth, Transactions, Identity, etc.
  environment: { type: String, enum: ['sandbox', 'development', 'production'], default: 'sandbox' },
  items: [checklistItemSchema],
  overallProgress: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Update the updatedAt timestamp before saving
plaidChecklistSchema.pre('save', function(next) {
  this.updatedAt = Date.now();

  // Calculate overall progress
  if (this.items && this.items.length > 0) {
    const completedItems = this.items.filter(item => item.completed).length;
    this.overallProgress = Math.round((completedItems / this.items.length) * 100);
  }

  next();
});

const PlaidChecklist = mongoose.model('PlaidChecklist', plaidChecklistSchema);

// Default Checklist Items based on Plaid.com documentation
const defaultChecklistItems = [
  // Production Setup
  {
    id: 'prod-access',
    title: 'Request Production Access',
    description: 'Submit request for Production access through Plaid Dashboard',
    category: 'production-setup',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://dashboard.plaid.com/team/keys'
  },
  {
    id: 'app-profile',
    title: 'Complete Application Profile',
    description: 'Complete your application profile and company profile (required for OAuth institutions)',
    category: 'production-setup',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://dashboard.plaid.com/settings/profile'
  },
  {
    id: 'security-questionnaire',
    title: 'Complete Security Questionnaire',
    description: 'Complete security questionnaire (required for US OAuth institutions)',
    category: 'production-setup',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://dashboard.plaid.com/settings/compliance'
  },
  {
    id: 'eu-compliance',
    title: 'EU/UK Production Access',
    description: 'File support ticket for European Production access (if applicable)',
    category: 'production-setup',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/link/oauth/#europe'
  },
  {
    id: 'prod-environment',
    title: 'Configure Production Environment',
    description: 'Configure both Plaid Link and server-side code to use Production environment',
    category: 'production-setup',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/quickstart/'
  },
  {
    id: 'prod-secret',
    title: 'Use Production Secret',
    description: 'Ensure using Production secret from dashboard (not Sandbox secret)',
    category: 'production-setup',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://dashboard.plaid.com/team/keys'
  },
  {
    id: 'remove-sandbox',
    title: 'Remove Sandbox Functionality',
    description: 'Remove usage of Sandbox-specific features (test users, /sandbox/ endpoints)',
    category: 'production-setup',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/sandbox/'
  },
  {
    id: 'add-teammates',
    title: 'Add Team Members to Dashboard',
    description: 'Add teammates to the Plaid Dashboard for shared access',
    category: 'production-setup',
    priority: 'recommended',
    productSpecific: ['all'],
    documentationUrl: 'https://dashboard.plaid.com/team/members'
  },

  // Link Setup
  {
    id: 'oauth-support',
    title: 'Implement OAuth Support',
    description: 'Implement OAuth for institutions that require it (mobile redirect logic)',
    category: 'link-setup',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/link/oauth/'
  },
  {
    id: 'oauth-testing',
    title: 'Test OAuth Integration',
    description: 'Verify OAuth integration works with all recommended test cases',
    category: 'link-setup',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/link/oauth/#testing'
  },
  {
    id: 'prevent-duplicates',
    title: 'Prevent Duplicate Items',
    description: 'Implement logic to prevent users from creating duplicate Items',
    category: 'link-setup',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/link/best-practices/#avoiding-duplicate-items'
  },
  {
    id: 'link-customization',
    title: 'Configure Link Customizations',
    description: 'Configure Link customizations in dashboard (countries, languages match /link/token/create)',
    category: 'link-setup',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/link/customization/'
  },
  {
    id: 'client-name',
    title: 'Set Client Name',
    description: 'Set client_name parameter in /link/token/create to display company name',
    category: 'link-setup',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/api/tokens/#linktokencreate'
  },
  {
    id: 'products-param',
    title: 'Configure Products Parameter',
    description: 'Ensure products parameter only includes products you intend to use',
    category: 'link-setup',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/api/tokens/#linktokencreate'
  },
  {
    id: 'product-initialization',
    title: 'Optimize Product Initialization',
    description: 'Review best practices for initializing multiple Plaid products',
    category: 'link-setup',
    priority: 'recommended',
    productSpecific: ['multiple'],
    documentationUrl: 'https://plaid.com/docs/link/best-practices/#product-initialization'
  },
  {
    id: 'privacy-policy',
    title: 'Provide Privacy Notice',
    description: 'Provide notice and obtain consent per Plaid\'s End User Privacy Policy',
    category: 'link-setup',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/legal/#end-user-privacy-policy'
  },
  {
    id: 'optimize-conversion',
    title: 'Optimize Link Conversion',
    description: 'Implement practices to maximize Link conversion (pre-Link messaging, etc.)',
    category: 'link-setup',
    priority: 'recommended',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/link/best-practices/#conversion'
  },

  // Callbacks
  {
    id: 'handle-callbacks',
    title: 'Handle Link Callbacks',
    description: 'Handle onExit() and onEvent() callbacks beyond just onSuccess',
    category: 'callbacks',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/link/web/#onexit'
  },
  {
    id: 'error-handling-callbacks',
    title: 'Implement Error Handling in Callbacks',
    description: 'Listen for error_type and error_code in onExit() and onEvent() callbacks',
    category: 'callbacks',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/errors/'
  },
  {
    id: 'conversion-analytics',
    title: 'Implement Conversion Analytics',
    description: 'Listen to onEvent() for exit_status or use Dashboard analytics',
    category: 'callbacks',
    priority: 'recommended',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/link/web/#onevent'
  },

  // Webhook Configuration
  {
    id: 'configure-webhooks',
    title: 'Configure Webhook URL',
    description: 'Initialize Link with webhook URL via /link/token/create',
    category: 'webhooks',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/'
  },
  {
    id: 'account-webhooks',
    title: 'Configure Account-Level Webhooks',
    description: 'Configure account-level webhook URLs via Dashboard (for IDV, Transfer, Payment Initiation)',
    category: 'webhooks',
    priority: 'required',
    productSpecific: ['identity-verification', 'transfer', 'payment-initiation', 'auth'],
    documentationUrl: 'https://dashboard.plaid.com/settings/webhooks'
  },
  {
    id: 'webhook-ips',
    title: 'Whitelist Webhook IPs',
    description: 'Ensure you can receive webhooks from Plaid\'s webhook IP addresses',
    category: 'webhooks',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/#webhook-ips'
  },
  {
    id: 'webhook-best-practices',
    title: 'Review Webhook Best Practices',
    description: 'Ensure webhook handling is robust to outages and traffic spikes',
    category: 'webhooks',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/#webhook-best-practices'
  },
  {
    id: 'pending-disconnect-webhook',
    title: 'Handle PENDING_DISCONNECT Webhook',
    description: 'Listen for PENDING_DISCONNECT and send Item through update mode',
    category: 'webhooks',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/#item-pending_disconnect'
  },

  // Error Handling
  {
    id: 'api-retry-logic',
    title: 'Implement API Retry Logic',
    description: 'Implement retry logic for API calls that fail due to intermittent errors',
    category: 'error-handling',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/errors/'
  },

  // Link Update Mode
  {
    id: 'update-mode-errors',
    title: 'Handle Item Errors with Update Mode',
    description: 'Handle ITEM_LOGIN_REQUIRED, PENDING_DISCONNECT, PENDING_EXPIRATION with update mode',
    category: 'update-mode',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/link/update-mode/'
  },
  {
    id: 'new-accounts-webhook',
    title: 'Handle NEW_ACCOUNTS_AVAILABLE Webhook',
    description: 'Listen for NEW_ACCOUNTS_AVAILABLE and launch update mode',
    category: 'update-mode',
    priority: 'recommended',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/#item-new_accounts_available'
  },
  {
    id: 'product-validations',
    title: 'Implement Product Validations',
    description: 'Implement Product Validations in update mode (Auth and Identity only)',
    category: 'update-mode',
    priority: 'optional',
    productSpecific: ['auth', 'identity'],
    documentationUrl: 'https://plaid.com/docs/link/update-mode/#product-validations'
  },

  // Storage & Logging
  {
    id: 'store-tokens',
    title: 'Store Access Tokens Securely',
    description: 'Store access tokens and Item IDs securely and associate with users',
    category: 'storage-logging',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/api/tokens/#token-storage'
  },
  {
    id: 'log-identifiers',
    title: 'Log Plaid Identifiers',
    description: 'Log link_session_id, request_id, account_id, item_id for support',
    category: 'storage-logging',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/api/logs/'
  },

  // Item Management
  {
    id: 'delete-unused-items',
    title: 'Delete Unused Items',
    description: 'Use /item/remove to delete Items no longer being used',
    category: 'item-management',
    priority: 'required',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/api/items/#itemremove'
  },

  // Multi-App Use Cases
  {
    id: 'shared-backend',
    title: 'Create Shared Backend Service',
    description: 'Consider creating shared backend for multiple apps/teams (if applicable)',
    category: 'multi-app',
    priority: 'optional',
    productSpecific: ['all'],
    documentationUrl: 'https://plaid.com/docs/api/items/#multi-item-management'
  },

  // Auth Product
  {
    id: 'auth-microdeposit-flows',
    title: 'Support Micro-Deposit Flows',
    description: 'Support Automated and Same-day micro-deposit flows for US (Auth)',
    category: 'product-auth',
    priority: 'required',
    productSpecific: ['auth'],
    documentationUrl: 'https://plaid.com/docs/auth/coverage/'
  },
  {
    id: 'auth-country-codes',
    title: 'Configure Country Codes for Auth',
    description: 'Ensure country codes parameter includes only US for micro-deposit flows',
    category: 'product-auth',
    priority: 'required',
    productSpecific: ['auth'],
    documentationUrl: 'https://plaid.com/docs/api/tokens/#linktokencreate'
  },
  {
    id: 'auth-webhooks',
    title: 'Listen for Auth Webhooks',
    description: 'Listen for Auth webhooks to know when micro-deposit transaction is completed',
    category: 'product-auth',
    priority: 'required',
    productSpecific: ['auth'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/#auth'
  },
  {
    id: 'auth-mask-field',
    title: 'Use Mask Field for Account Numbers',
    description: 'Use values from mask field instead of displaying account numbers',
    category: 'product-auth',
    priority: 'required',
    productSpecific: ['auth'],
    documentationUrl: 'https://plaid.com/docs/api/accounts/#accountsmask'
  },
  {
    id: 'auth-revoked-webhook',
    title: 'Handle USER_ACCOUNT_REVOKED Webhook',
    description: 'Listen for USER_ACCOUNT_REVOKED and USER_PERMISSION_REVOKED webhooks',
    category: 'product-auth',
    priority: 'required',
    productSpecific: ['auth'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/#auth-user_account_revoked'
  },
  {
    id: 'auth-default-update',
    title: 'Handle AUTH DEFAULT_UPDATE Webhook',
    description: 'Listen for AUTH: DEFAULT_UPDATE when account/routing number changes',
    category: 'product-auth',
    priority: 'required',
    productSpecific: ['auth'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/#auth-default_update'
  },

  // Balance Product
  {
    id: 'balance-min-updated',
    title: 'Set min_last_updated_datetime for Balance',
    description: 'Specify min_last_updated_datetime for non-depository accounts (credit cards, loans)',
    category: 'product-balance',
    priority: 'recommended',
    productSpecific: ['balance'],
    documentationUrl: 'https://plaid.com/docs/api/products/balance/#accountsbalanceget'
  },

  // Transactions Product
  {
    id: 'transactions-pagination',
    title: 'Implement Transactions Pagination',
    description: 'Implement pagination logic for /transactions/get or /transactions/sync',
    category: 'product-transactions',
    priority: 'required',
    productSpecific: ['transactions'],
    documentationUrl: 'https://plaid.com/docs/api/products/transactions/'
  },
  {
    id: 'transactions-sync-errors',
    title: 'Handle Transactions Sync Errors',
    description: 'Handle TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION errors by restarting pagination',
    category: 'product-transactions',
    priority: 'required',
    productSpecific: ['transactions'],
    documentationUrl: 'https://plaid.com/docs/api/products/transactions/#transactionssync'
  },
  {
    id: 'transactions-webhooks',
    title: 'Handle Transactions Webhooks',
    description: 'Implement proper handling for Transactions webhooks',
    category: 'product-transactions',
    priority: 'required',
    productSpecific: ['transactions'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/#transactions'
  },

  // Investments Product
  {
    id: 'investments-holdings-webhook',
    title: 'Handle HOLDINGS DEFAULT_UPDATE Webhook',
    description: 'Handle HOLDINGS-type DEFAULT_UPDATE webhook for keeping holdings up-to-date',
    category: 'product-investments',
    priority: 'recommended',
    productSpecific: ['investments'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/#holdings'
  },
  {
    id: 'investments-transactions-webhook',
    title: 'Handle INVESTMENTS_TRANSACTIONS DEFAULT_UPDATE',
    description: 'Handle INVESTMENTS_TRANSACTIONS-type DEFAULT_UPDATE webhook',
    category: 'product-investments',
    priority: 'recommended',
    productSpecific: ['investments'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/#investments_transactions'
  },
  {
    id: 'investments-pagination',
    title: 'Implement Investments Pagination',
    description: 'Implement pagination for /investments/transactions/get',
    category: 'product-investments',
    priority: 'required',
    productSpecific: ['investments'],
    documentationUrl: 'https://plaid.com/docs/api/products/investments/#investmentstransactionsget'
  },

  // Assets Product
  {
    id: 'assets-product-ready',
    title: 'Handle ASSETS PRODUCT_READY Webhook',
    description: 'Handle ASSETS-type PRODUCT_READY webhook to know when to call /asset_report/get',
    category: 'product-assets',
    priority: 'required',
    productSpecific: ['assets'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/#assets-product_ready'
  },
  {
    id: 'assets-error-webhook',
    title: 'Handle ASSETS ERROR Webhook',
    description: 'Handle ASSETS-type ERROR webhook for failures in /asset_report/create',
    category: 'product-assets',
    priority: 'required',
    productSpecific: ['assets'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/#assets-error'
  },

  // Payment Initiation Product
  {
    id: 'payment-status-webhook',
    title: 'Handle PAYMENT_STATUS_UPDATE Webhook',
    description: 'Handle PAYMENT_STATUS_UPDATE webhook for payment status updates',
    category: 'product-payment-initiation',
    priority: 'required',
    productSpecific: ['payment-initiation'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/#payment_initiation-payment_status_update'
  },

  // Virtual Accounts Product
  {
    id: 'wallet-transaction-webhook',
    title: 'Handle WALLET_TRANSACTION_STATUS_UPDATE',
    description: 'Handle WALLET_TRANSACTION_STATUS_UPDATE webhook for transaction status',
    category: 'product-virtual-accounts',
    priority: 'required',
    productSpecific: ['virtual-accounts', 'transfer'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/#virtual_accounts'
  },

  // Income Product
  {
    id: 'income-verification-webhook',
    title: 'Handle INCOME Verification Webhook',
    description: 'Handle INCOME-type income_verification webhook',
    category: 'product-income',
    priority: 'required',
    productSpecific: ['income'],
    documentationUrl: 'https://plaid.com/docs/api/webhooks/#income'
  },

  // Identity Verification Product
  {
    id: 'idv-template-ids',
    title: 'Update Identity Verification Template IDs',
    description: 'Update template IDs for Production (different from Sandbox)',
    category: 'product-identity-verification',
    priority: 'required',
    productSpecific: ['identity-verification'],
    documentationUrl: 'https://plaid.com/docs/identity-verification/'
  },
  {
    id: 'idv-risk-levels',
    title: 'Configure IDV Risk Levels',
    description: 'Ensure Acceptable Risk Levels are set correctly (not "high" for production)',
    category: 'product-identity-verification',
    priority: 'required',
    productSpecific: ['identity-verification'],
    documentationUrl: 'https://plaid.com/docs/identity-verification/risk-rules/'
  },
  {
    id: 'idv-retry-logic',
    title: 'Implement IDV Retry Logic',
    description: 'Implement logic for users to retry failed identity verification',
    category: 'product-identity-verification',
    priority: 'required',
    productSpecific: ['identity-verification'],
    documentationUrl: 'https://plaid.com/docs/api/products/identity-verification/#identity_verificationretry'
  },
  {
    id: 'idv-selfie-permissions',
    title: 'Request Camera Permissions for Selfie Check',
    description: 'Request camera permissions on mobile for Selfie Check',
    category: 'product-identity-verification',
    priority: 'required',
    productSpecific: ['identity-verification'],
    documentationUrl: 'https://plaid.com/docs/identity-verification/selfie-check/'
  },
  {
    id: 'idv-matching-logic',
    title: 'Implement IDV Matching Logic',
    description: 'Ensure matching logic distinguishes no_data from no_match',
    category: 'product-identity-verification',
    priority: 'required',
    productSpecific: ['identity-verification'],
    documentationUrl: 'https://plaid.com/docs/identity-verification/watchlist-screening/'
  },

  // Monitor Product
  {
    id: 'monitor-onboarding',
    title: 'Implement Monitor Onboarding/Offboarding',
    description: 'Implement logic for adding users to program (onboarding) and disabling rescans (offboarding)',
    category: 'product-monitor',
    priority: 'required',
    productSpecific: ['monitor'],
    documentationUrl: 'https://plaid.com/docs/monitor/'
  },
  {
    id: 'monitor-review-queue',
    title: 'Check Monitor Review Queue Regularly',
    description: 'Ensure Monitor review queue is checked regularly and workflow is established',
    category: 'product-monitor',
    priority: 'required',
    productSpecific: ['monitor'],
    documentationUrl: 'https://plaid.com/docs/monitor/reviewer-workflow/'
  }
];

module.exports = {
  PlaidChecklist,
  defaultChecklistItems
};
