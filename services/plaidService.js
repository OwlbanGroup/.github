/**
 * Production-Ready Plaid Service
 *
 * Implements the full Plaid Production Launch Checklist:
 * - OAuth support with redirect URI handling
 * - Duplicate Item prevention
 * - Transaction sync with cursor-based pagination
 * - Update mode for Items in error state
 * - Item management (create, remove, get)
 * - Retry logic with exponential backoff
 * - Proper logging of link_session_id, request_id, account_id, item_id
 * - Balance fetching with min_last_updated_datetime
 * - Products initialization optimization
 * - Account number masking (never display full numbers)
 * - Webhook URL configuration per Item
 */

const {
  PlaidApi,
  PlaidEnvironments,
  Configuration,
  Products,
  CountryCode
} = require('plaid');

const { PlaidItem } = require('../models/plaidItem');
const { BankingTransaction } = require('../financial-models');
const { logError, logInfo, logWarn } = require('../logger');

// Plaid client configuration
const PLAID_CLIENT_ID = process.env.PLAID_CLIENT_ID;
const PLAID_SECRET = process.env.PLAID_SECRET;
const PLAID_ENV = process.env.PLAID_ENV || 'sandbox';
const PLAID_WEBHOOK_URL = process.env.PLAID_WEBHOOK_URL || '';
const PLAID_REDIRECT_URI = process.env.PLAID_REDIRECT_URI || '';
const PLAID_CLIENT_NAME = process.env.PLAID_CLIENT_NAME || 'Owlban Group Dashboard';

// Products to request — only include products you intend to use
const PLAID_PRODUCTS = (process.env.PLAID_PRODUCTS || 'transactions')
  .split(',')
  .map(p => p.trim());

// Country codes
const PLAID_COUNTRY_CODES = (process.env.PLAID_COUNTRY_CODES || 'US')
  .split(',')
  .map(c => c.trim());

// Retry configuration
const MAX_RETRIES = 3;
const BASE_RETRY_DELAY_MS = 1000;

class PlaidProductionService {
  constructor() {
    const configuration = new Configuration({
      basePath: PlaidEnvironments[PLAID_ENV],
      baseOptions: {
        headers: {
          'PLAID-CLIENT-ID': PLAID_CLIENT_ID,
          'PLAID-SECRET': PLAID_SECRET,
          'Plaid-Version': '2020-09-14'
        }
      }
    });

    this.client = new PlaidApi(configuration);
    this.environment = PLAID_ENV;

    logInfo('Plaid service initialized', {
      environment: PLAID_ENV,
      products: PLAID_PRODUCTS,
      countryCodes: PLAID_COUNTRY_CODES,
      webhookConfigured: !!PLAID_WEBHOOK_URL,
      oauthConfigured: !!PLAID_REDIRECT_URI
    });
  }

  // ─── Retry Logic with Exponential Backoff ──────────────────────────

  /**
   * Execute a Plaid API call with retry logic.
   * Retries on transient errors (network, rate limit, internal server errors).
   */
  async _executeWithRetry(apiCall, context = 'plaid_api_call') {
    let lastError;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const response = await apiCall();
        this._logPlaidResponse(response, context);
        return response.data;
      } catch (error) {
        lastError = error;
        const plaidError = error.response?.data;

        this._logPlaidError(plaidError || error, context, attempt);

        // Don't retry on client errors (4xx) except rate limits (429)
        if (error.response?.status && error.response.status < 500 && error.response.status !== 429) {
          if (plaidError?.error_type === 'RATE_LIMIT_EXCEEDED') {
            // Rate limit — wait longer
            const delay = BASE_RETRY_DELAY_MS * Math.pow(3, attempt);
            await this._sleep(delay);
            continue;
          }
          throw this._formatPlaidError(plaidError || error);
        }

        // Exponential backoff for retryable errors
        if (attempt < MAX_RETRIES) {
          const delay = BASE_RETRY_DELAY_MS * Math.pow(2, attempt - 1);
          logWarn(`Retrying Plaid API call (attempt ${attempt + 1}/${MAX_RETRIES})`, {
            context,
            delay,
            errorType: plaidError?.error_type
          });
          await this._sleep(delay);
        }
      }
    }

    throw this._formatPlaidError(lastError.response?.data || lastError);
  }

  _sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // ─── Logging Helpers ───────────────────────────────────────────────

  /**
   * Log Plaid response with request_id (required per checklist).
   */
  _logPlaidResponse(response, context) {
    const requestId = response.data?.request_id || response.headers?.['x-request-id'];
    logInfo(`Plaid API success: ${context}`, {
      request_id: requestId,
      status: response.status
    });
  }

  /**
   * Log Plaid errors with full context for Support tickets.
   */
  _logPlaidError(error, context, attempt) {
    logError(
      new Error(error.error_message || error.message || 'Plaid API error'),
      null,
      `Plaid API error: ${context} (attempt ${attempt}/${MAX_RETRIES})`
    );
    logInfo('Plaid error details', {
      context,
      attempt,
      request_id: error.request_id,
      error_type: error.error_type,
      error_code: error.error_code,
      error_message: error.error_message,
      display_message: error.display_message
    });
  }

  _formatPlaidError(plaidError) {
    const error = new Error(plaidError.error_message || plaidError.message || 'Plaid API error');
    error.plaidError = {
      error_type: plaidError.error_type,
      error_code: plaidError.error_code,
      error_message: plaidError.error_message,
      display_message: plaidError.display_message,
      request_id: plaidError.request_id
    };
    error.statusCode = plaidError.status_code || 500;
    return error;
  }

  // ─── Link Token Creation ───────────────────────────────────────────

  /**
   * Create a Link token for initializing Plaid Link.
   *
   * Per checklist:
   * - client_name displays company name in Link
   * - products includes only products you intend to use
   * - webhook URL configured for receiving webhooks
   * - OAuth redirect_uri for mobile OAuth flows
   * - country_codes and language match Link customization settings
   */
  async createLinkToken(userId, options = {}) {
    const {
      products = PLAID_PRODUCTS,
      countryCodes = PLAID_COUNTRY_CODES,
      language = 'en',
      redirectUri = PLAID_REDIRECT_URI,
      webhookUrl = PLAID_WEBHOOK_URL,
      accessToken = null,  // For update mode
      linkCustomizationName = null
    } = options;

    const request = {
      user: { client_user_id: userId.toString() },
      client_name: PLAID_CLIENT_NAME,
      language,
      country_codes: countryCodes.map(c => CountryCode[c] || c),
      webhook: webhookUrl || undefined
    };

    // Update mode: pass access_token instead of products
    if (accessToken) {
      request.access_token = accessToken;
    } else {
      request.products = products.map(p => Products[p] || p);
    }

    // OAuth redirect URI for mobile flows
    if (redirectUri) {
      request.redirect_uri = redirectUri;
    }

    // Link customization
    if (linkCustomizationName) {
      request.link_customization_name = linkCustomizationName;
    }

    const data = await this._executeWithRetry(
      () => this.client.linkTokenCreate(request),
      'link_token_create'
    );

    logInfo('Link token created', {
      link_token: data.link_token ? '[REDACTED]' : null,
      request_id: data.request_id,
      expiration: data.expiration,
      userId: userId.toString(),
      isUpdateMode: !!accessToken
    });

    return data;
  }

  /**
   * Create a Link token for update mode.
   * Used when an Item enters error state (ITEM_LOGIN_REQUIRED, etc.)
   *
   * Per checklist:
   * - Handle ITEM_LOGIN_REQUIRED, PENDING_DISCONNECT, PENDING_EXPIRATION
   *   by launching update mode
   */
  async createUpdateModeLinkToken(userId, itemId) {
    const plaidItem = await PlaidItem.findByItemId(itemId);
    if (!plaidItem) {
      throw new Error(`Item not found: ${itemId}`);
    }

    if (plaidItem.userId.toString() !== userId.toString()) {
      throw new Error('Unauthorized: Item does not belong to user');
    }

    return this.createLinkToken(userId, {
      accessToken: plaidItem.accessToken
    });
  }

  // ─── Token Exchange with Duplicate Prevention ──────────────────────

  /**
   * Exchange a public token for an access token and store the Item.
   *
   * Per checklist:
   * - Implement logic for preventing duplicate Items
   * - Store access_token and item_id securely, never expose client-side
   * - Log item_id and request_id
   */
  async exchangePublicToken(userId, publicToken, metadata = {}) {
    const { institution, accounts, link_session_id } = metadata;

    // Log link_session_id (required per checklist)
    logInfo('Exchanging public token', {
      link_session_id,
      userId: userId.toString(),
      institutionId: institution?.institution_id,
      institutionName: institution?.name,
      accountCount: accounts?.length
    });

    // Duplicate Item prevention
    if (institution?.institution_id) {
      const isDuplicate = await PlaidItem.isDuplicate(userId, institution.institution_id);
      if (isDuplicate) {
        logWarn('Duplicate Item detected', {
          userId: userId.toString(),
          institutionId: institution.institution_id,
          institutionName: institution.name
        });
        throw Object.assign(
          new Error(`You already have a linked account at ${institution.name || 'this institution'}. Please remove the existing connection first.`),
          { statusCode: 409, code: 'DUPLICATE_ITEM' }
        );
      }
    }

    // Exchange token
    const data = await this._executeWithRetry(
      () => this.client.itemPublicTokenExchange({ public_token: publicToken }),
      'public_token_exchange'
    );

    logInfo('Public token exchanged', {
      item_id: data.item_id,
      request_id: data.request_id,
      link_session_id
    });

    // Store the Item
    const plaidItem = new PlaidItem({
      itemId: data.item_id,
      accessToken: data.access_token,
      userId,
      institutionId: institution?.institution_id || 'unknown',
      institutionName: institution?.name || '',
      products: PLAID_PRODUCTS,
      status: 'active',
      webhookUrl: PLAID_WEBHOOK_URL,
      accounts: (accounts || []).map(acc => ({
        accountId: acc.id,
        name: acc.name,
        type: acc.type,
        subtype: acc.subtype,
        mask: acc.mask  // Use mask, never display full account numbers
      }))
    });

    await plaidItem.save();

    logInfo('Plaid Item stored', {
      item_id: data.item_id,
      userId: userId.toString(),
      institutionId: institution?.institution_id
    });

    // Return safe data (no access_token)
    return {
      itemId: data.item_id,
      institutionId: institution?.institution_id,
      institutionName: institution?.name,
      accounts: (accounts || []).map(acc => ({
        id: acc.id,
        name: acc.name,
        type: acc.type,
        subtype: acc.subtype,
        mask: acc.mask
      })),
      request_id: data.request_id
    };
  }

  // ─── OAuth Redirect Handling ───────────────────────────────────────

  /**
   * Handle OAuth redirect by creating a new Link token with the
   * receivedRedirectUri for completing the OAuth flow on mobile.
   *
   * Per checklist:
   * - Implement client-side redirect logic for users on mobile devices
   * - Test with all OAuth test cases
   */
  async handleOAuthRedirect(userId, receivedRedirectUri) {
    const request = {
      user: { client_user_id: userId.toString() },
      client_name: PLAID_CLIENT_NAME,
      language: 'en',
      country_codes: PLAID_COUNTRY_CODES.map(c => CountryCode[c] || c),
      received_redirect_uri: receivedRedirectUri
    };

    const data = await this._executeWithRetry(
      () => this.client.linkTokenCreate(request),
      'oauth_redirect_link_token'
    );

    logInfo('OAuth redirect Link token created', {
      request_id: data.request_id,
      userId: userId.toString()
    });

    return data;
  }

  // ─── Item Management ───────────────────────────────────────────────

  /**
   * Get Item details from Plaid.
   */
  async getItem(itemId) {
    const plaidItem = await PlaidItem.findByItemId(itemId);
    if (!plaidItem) {
      throw Object.assign(new Error('Item not found'), { statusCode: 404 });
    }

    const data = await this._executeWithRetry(
      () => this.client.itemGet({ access_token: plaidItem.accessToken }),
      'item_get'
    );

    logInfo('Item retrieved', {
      item_id: data.item.item_id,
      request_id: data.request_id
    });

    return {
      item: data.item,
      status: data.status,
      request_id: data.request_id
    };
  }

  /**
   * Remove an Item using /item/remove.
   *
   * Per checklist:
   * - Delete Items when no longer being used
   * - Delete when user removes linked Items, deletes account, or becomes inactive
   * - Delete Items in extended error state
   * - Security best practice and prevents subscription billing
   */
  async removeItem(userId, itemId) {
    const plaidItem = await PlaidItem.findByItemId(itemId);
    if (!plaidItem) {
      throw Object.assign(new Error('Item not found'), { statusCode: 404 });
    }

    if (plaidItem.userId.toString() !== userId.toString()) {
      throw Object.assign(new Error('Unauthorized'), { statusCode: 403 });
    }

    // Remove from Plaid
    const data = await this._executeWithRetry(
      () => this.client.itemRemove({ access_token: plaidItem.accessToken }),
      'item_remove'
    );

    logInfo('Item removed from Plaid', {
      item_id: itemId,
      request_id: data.request_id,
      userId: userId.toString()
    });

    // Soft-remove from our database
    await plaidItem.softRemove();

    return { removed: true, request_id: data.request_id };
  }

  /**
   * Get all active Items for a user.
   */
  async getUserItems(userId) {
    const items = await PlaidItem.findActiveByUser(userId);
    // Never expose access_token
    return items.map(item => ({
      itemId: item.itemId,
      institutionId: item.institutionId,
      institutionName: item.institutionName,
      products: item.products,
      status: item.status,
      error: item.error,
      accounts: item.accounts.map(acc => ({
        accountId: acc.accountId,
        name: acc.name,
        type: acc.type,
        subtype: acc.subtype,
        mask: acc.mask  // Always use mask, never full account numbers
      })),
      consentExpirationTime: item.consentExpirationTime,
      createdAt: item.createdAt,
      lastSuccessfulUpdate: item.lastSuccessfulUpdate
    }));
  }

  // ─── Accounts ──────────────────────────────────────────────────────

  /**
   * Get accounts for an Item.
   * Per checklist: use mask field, never display full/truncated account numbers.
   */
  async getAccounts(itemId) {
    const plaidItem = await PlaidItem.findByItemId(itemId);
    if (!plaidItem) {
      throw Object.assign(new Error('Item not found'), { statusCode: 404 });
    }

    const data = await this._executeWithRetry(
      () => this.client.accountsGet({ access_token: plaidItem.accessToken }),
      'accounts_get'
    );

    logInfo('Accounts retrieved', {
      item_id: data.item.item_id,
      request_id: data.request_id,
      account_count: data.accounts.length
    });

    // Update stored accounts
    plaidItem.accounts = data.accounts.map(acc => ({
      accountId: acc.account_id,
      name: acc.name,
      officialName: acc.official_name,
      type: acc.type,
      subtype: acc.subtype,
      mask: acc.mask,
      balances: {
        available: acc.balances.available,
        current: acc.balances.current,
        limit: acc.balances.limit,
        isoCurrencyCode: acc.balances.iso_currency_code
      },
      lastUpdated: new Date()
    }));
    await plaidItem.save();

    return {
      accounts: data.accounts.map(acc => ({
        account_id: acc.account_id,
        name: acc.name,
        official_name: acc.official_name,
        type: acc.type,
        subtype: acc.subtype,
        mask: acc.mask,  // Use mask, never full account numbers
        balances: acc.balances
      })),
      item: { item_id: data.item.item_id },
      request_id: data.request_id
    };
  }

  // ─── Balance ───────────────────────────────────────────────────────

  /**
   * Get account balances.
   *
   * Per checklist:
   * - For non-depository accounts (credit, loan), specify min_last_updated_datetime
   *   to ensure balance calls to Capital One can succeed.
   */
  async getBalance(itemId, options = {}) {
    const plaidItem = await PlaidItem.findByItemId(itemId);
    if (!plaidItem) {
      throw Object.assign(new Error('Item not found'), { statusCode: 404 });
    }

    const request = {
      access_token: plaidItem.accessToken
    };

    // For non-depository accounts, set min_last_updated_datetime
    if (options.minLastUpdatedDatetime) {
      request.options = {
        min_last_updated_datetime: options.minLastUpdatedDatetime
      };
    }

    // Filter to specific account IDs if provided
    if (options.accountIds && options.accountIds.length > 0) {
      request.options = request.options || {};
      request.options.account_ids = options.accountIds;
    }

    const data = await this._executeWithRetry(
      () => this.client.accountsBalanceGet(request),
      'accounts_balance_get'
    );

    logInfo('Balance retrieved', {
      item_id: data.item.item_id,
      request_id: data.request_id,
      account_count: data.accounts.length
    });

    return {
      accounts: data.accounts.map(acc => ({
        account_id: acc.account_id,
        name: acc.name,
        type: acc.type,
        subtype: acc.subtype,
        mask: acc.mask,
        balances: acc.balances
      })),
      item: { item_id: data.item.item_id },
      request_id: data.request_id
    };
  }

  // ─── Transaction Sync (Cursor-Based Pagination) ────────────────────

  /**
   * Sync transactions using /transactions/sync with cursor-based pagination.
   *
   * Per checklist:
   * - Implement pagination logic for fetching transactions
   * - Handle TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION by restarting
   * - Use webhooks to know when new transactions are available
   */
  async syncTransactions(itemId) {
    const plaidItem = await PlaidItem.findByItemId(itemId);
    if (!plaidItem) {
      throw Object.assign(new Error('Item not found'), { statusCode: 404 });
    }

    let cursor = plaidItem.transactionsCursor || '';
    let hasMore = true;
    const added = [];
    const modified = [];
    const removed = [];

    while (hasMore) {
      try {
        const data = await this._executeWithRetry(
          () => this.client.transactionsSync({
            access_token: plaidItem.accessToken,
            cursor: cursor || undefined,
            count: 500
          }),
          'transactions_sync'
        );

        added.push(...data.added);
        modified.push(...data.modified);
        removed.push(...data.removed);

        hasMore = data.has_more;
        cursor = data.next_cursor;

        logInfo('Transaction sync page', {
          item_id: itemId,
          request_id: data.request_id,
          added: data.added.length,
          modified: data.modified.length,
          removed: data.removed.length,
          hasMore: data.has_more
        });
      } catch (error) {
        // Handle TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION
        // by restarting the pagination loop from the last saved cursor
        if (error.plaidError?.error_code === 'TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION') {
          logWarn('Transaction sync mutation during pagination, restarting', {
            item_id: itemId
          });
          cursor = plaidItem.transactionsCursor || '';
          added.length = 0;
          modified.length = 0;
          removed.length = 0;
          hasMore = true;
          continue;
        }
        throw error;
      }
    }

    // Persist cursor for next sync
    plaidItem.transactionsCursor = cursor;
    plaidItem.lastSuccessfulUpdate = new Date();
    await plaidItem.save();

    // Persist transactions to database
    await this._persistTransactions(plaidItem, added, modified, removed);

    logInfo('Transaction sync complete', {
      item_id: itemId,
      totalAdded: added.length,
      totalModified: modified.length,
      totalRemoved: removed.length
    });

    return {
      added: added.length,
      modified: modified.length,
      removed: removed.length,
      cursor
    };
  }

  /**
   * Persist synced transactions to MongoDB.
   */
  async _persistTransactions(plaidItem, added, modified, removed) {
    // Upsert added transactions
    for (const tx of added) {
      await BankingTransaction.findOneAndUpdate(
        { transactionId: tx.transaction_id },
        {
          accountId: tx.account_id,
          transactionId: tx.transaction_id,
          amount: tx.amount,
          currency: tx.iso_currency_code || 'USD',
          date: new Date(tx.date),
          description: tx.name,
          category: this._categorizeTransaction(tx),
          merchantName: tx.merchant_name,
          pending: tx.pending,
          institution: plaidItem.institutionId,
          metadata: {
            personal_finance_category: tx.personal_finance_category,
            payment_channel: tx.payment_channel,
            location: tx.location,
            authorized_date: tx.authorized_date
          }
        },
        { upsert: true, new: true }
      );
    }

    // Update modified transactions
    for (const tx of modified) {
      await BankingTransaction.findOneAndUpdate(
        { transactionId: tx.transaction_id },
        {
          amount: tx.amount,
          description: tx.name,
          category: this._categorizeTransaction(tx),
          merchantName: tx.merchant_name,
          pending: tx.pending,
          date: new Date(tx.date),
          updatedAt: new Date()
        }
      );
    }

    // Remove deleted transactions
    for (const tx of removed) {
      await BankingTransaction.deleteOne({ transactionId: tx.transaction_id });
    }
  }

  _categorizeTransaction(transaction) {
    if (transaction.personal_finance_category) {
      const primary = transaction.personal_finance_category.primary;
      if (primary === 'INCOME') return 'income';
      if (primary === 'TRANSFER_IN' || primary === 'TRANSFER_OUT') return 'transfer';
      if (primary === 'LOAN_PAYMENTS') return 'expense';
      if (primary === 'BANK_FEES') return 'fee';
      return 'expense';
    }

    const name = (transaction.name || '').toLowerCase();
    if (name.includes('dividend') || name.includes('interest')) return 'dividend';
    if (name.includes('fee') || name.includes('charge')) return 'fee';
    if (name.includes('tax')) return 'tax';
    if (transaction.amount < 0) return 'income';
    return 'expense';
  }

  // ─── Auth ──────────────────────────────────────────────────────────

  /**
   * Get Auth data (account and routing numbers).
   *
   * Per checklist:
   * - Never display account numbers in UI, even truncated/masked
   * - Use values from mask field instead
   * - Listen for USER_ACCOUNT_REVOKED and USER_PERMISSION_REVOKED webhooks
   * - Listen for AUTH: DEFAULT_UPDATE webhook for changed routing numbers
   */
  async getAuth(itemId) {
    const plaidItem = await PlaidItem.findByItemId(itemId);
    if (!plaidItem) {
      throw Object.assign(new Error('Item not found'), { statusCode: 404 });
    }

    const data = await this._executeWithRetry(
      () => this.client.authGet({ access_token: plaidItem.accessToken }),
      'auth_get'
    );

    logInfo('Auth data retrieved', {
      item_id: data.item.item_id,
      request_id: data.request_id,
      account_count: data.accounts.length
    });

    return {
      accounts: data.accounts,
      numbers: data.numbers,
      item: { item_id: data.item.item_id },
      request_id: data.request_id
    };
  }

  // ─── Identity ──────────────────────────────────────────────────────

  /**
   * Get Identity data for an Item.
   */
  async getIdentity(itemId) {
    const plaidItem = await PlaidItem.findByItemId(itemId);
    if (!plaidItem) {
      throw Object.assign(new Error('Item not found'), { statusCode: 404 });
    }

    const data = await this._executeWithRetry(
      () => this.client.identityGet({ access_token: plaidItem.accessToken }),
      'identity_get'
    );

    logInfo('Identity data retrieved', {
      item_id: data.item.item_id,
      request_id: data.request_id
    });

    return {
      accounts: data.accounts,
      item: { item_id: data.item.item_id },
      request_id: data.request_id
    };
  }

  // ─── Webhook Management ────────────────────────────────────────────

  /**
   * Update the webhook URL for an Item.
   */
  async updateWebhook(itemId, webhookUrl) {
    const plaidItem = await PlaidItem.findByItemId(itemId);
    if (!plaidItem) {
      throw Object.assign(new Error('Item not found'), { statusCode: 404 });
    }

    const data = await this._executeWithRetry(
      () => this.client.itemWebhookUpdate({
        access_token: plaidItem.accessToken,
        webhook: webhookUrl
      }),
      'item_webhook_update'
    );

    plaidItem.webhookUrl = webhookUrl;
    await plaidItem.save();

    logInfo('Webhook URL updated', {
      item_id: data.item.item_id,
      request_id: data.request_id,
      webhookUrl
    });

    return { item: data.item, request_id: data.request_id };
  }

  // ─── Webhook Processing ────────────────────────────────────────────

  /**
   * Process incoming Plaid webhooks.
   *
   * Per checklist:
   * - PENDING_DISCONNECT: send Item through update mode
   * - ITEM_LOGIN_REQUIRED: launch update mode
   * - PENDING_EXPIRATION: launch update mode before consent expires
   * - NEW_ACCOUNTS_AVAILABLE: launch Link in update mode for new accounts
   * - TRANSACTIONS webhooks: sync transactions
   * - AUTH webhooks: refresh auth data
   * - USER_ACCOUNT_REVOKED: send through update mode, don't use revoked tokens
   * - USER_PERMISSION_REVOKED: create new Item
   */
  async processWebhook(webhookType, webhookCode, body) {
    const itemId = body.item_id;

    logInfo('Processing Plaid webhook', {
      webhook_type: webhookType,
      webhook_code: webhookCode,
      item_id: itemId
    });

    switch (webhookType) {
      case 'ITEM':
        return this._handleItemWebhook(webhookCode, body);
      case 'TRANSACTIONS':
        return this._handleTransactionsWebhook(webhookCode, body);
      case 'AUTH':
        return this._handleAuthWebhook(webhookCode, body);
      case 'HOLDINGS':
        return this._handleHoldingsWebhook(webhookCode, body);
      case 'INVESTMENTS_TRANSACTIONS':
        return this._handleInvestmentsWebhook(webhookCode, body);
      case 'ASSETS':
        return this._handleAssetsWebhook(webhookCode, body);
      case 'INCOME':
        return this._handleIncomeWebhook(webhookCode, body);
      case 'PAYMENT_INITIATION':
        return this._handlePaymentWebhook(webhookCode, body);
      case 'WALLET':
        return this._handleWalletWebhook(webhookCode, body);
      default:
        logWarn('Unhandled webhook type', { webhook_type: webhookType, webhook_code: webhookCode });
        return { handled: false };
    }
  }

  async _handleItemWebhook(code, body) {
    const plaidItem = await PlaidItem.findByItemId(body.item_id);
    if (!plaidItem) {
      logWarn('Webhook received for unknown Item', { item_id: body.item_id });
      return { handled: false };
    }

    switch (code) {
      case 'PENDING_DISCONNECT':
        // Item will soon be disconnected — prompt user to update
        await plaidItem.setError({
          error_type: 'ITEM_ERROR',
          error_code: 'PENDING_DISCONNECT',
          error_message: 'Item will be disconnected soon. User should re-authenticate.',
          display_message: 'Your bank connection will expire soon. Please re-link your account.'
        });
        logWarn('Item pending disconnect', { item_id: body.item_id });
        return { handled: true, action: 'update_mode_required' };

      case 'PENDING_EXPIRATION':
        // Consent is about to expire
        plaidItem.status = 'pending_expiration';
        plaidItem.consentExpirationTime = body.consent_expiration_time
          ? new Date(body.consent_expiration_time) : null;
        await plaidItem.save();
        logWarn('Item consent pending expiration', {
          item_id: body.item_id,
          expiration: body.consent_expiration_time
        });
        return { handled: true, action: 'update_mode_required' };

      case 'ERROR':
        // Item error (e.g., ITEM_LOGIN_REQUIRED)
        if (body.error) {
          await plaidItem.setError(body.error);
          logWarn('Item error webhook', {
            item_id: body.item_id,
            error_code: body.error.error_code,
            error_type: body.error.error_type
          });
        }
        return { handled: true, action: 'update_mode_required' };

      case 'NEW_ACCOUNTS_AVAILABLE':
        // New accounts available — launch update mode to request access
        logInfo('New accounts available', { item_id: body.item_id });
        return { handled: true, action: 'update_mode_new_accounts' };

      case 'WEBHOOK_UPDATE_ACKNOWLEDGED':
        logInfo('Webhook update acknowledged', { item_id: body.item_id });
        return { handled: true };

      case 'USER_ACCOUNT_REVOKED':
        // Temporary account number invalidated — don't use revoked tokens
        logWarn('User account revoked', { item_id: body.item_id });
        await plaidItem.setError({
          error_type: 'ITEM_ERROR',
          error_code: 'USER_ACCOUNT_REVOKED',
          error_message: 'Account access has been revoked. Send through update mode.',
          display_message: 'Your account access has been revoked. Please re-link.'
        });
        return { handled: true, action: 'update_mode_required' };

      case 'USER_PERMISSION_REVOKED':
        // Permissions revoked — must create a new Item
        logWarn('User permission revoked', { item_id: body.item_id });
        await plaidItem.softRemove();
        return { handled: true, action: 'new_item_required' };

      default:
        logWarn('Unhandled ITEM webhook code', { code, item_id: body.item_id });
        return { handled: false };
    }
  }

  async _handleTransactionsWebhook(code, body) {
    const plaidItem = await PlaidItem.findByItemId(body.item_id);
    if (!plaidItem) return { handled: false };

    switch (code) {
      case 'SYNC_UPDATES_AVAILABLE':
        // New transactions available — trigger sync
        logInfo('Transaction sync updates available', {
          item_id: body.item_id,
          initial_update_complete: body.initial_update_complete,
          historical_update_complete: body.historical_update_complete
        });
        // Auto-sync transactions
        try {
          await this.syncTransactions(body.item_id);
        } catch (err) {
          logError(err, null, 'Auto-sync transactions on webhook');
        }
        return { handled: true, action: 'transactions_synced' };

      case 'DEFAULT_UPDATE':
        logInfo('Transactions default update', { item_id: body.item_id });
        try {
          await this.syncTransactions(body.item_id);
        } catch (err) {
          logError(err, null, 'Transactions default update sync');
        }
        return { handled: true };

      case 'INITIAL_UPDATE':
        logInfo('Transactions initial update', { item_id: body.item_id });
        return { handled: true };

      case 'HISTORICAL_UPDATE':
        logInfo('Transactions historical update', { item_id: body.item_id });
        return { handled: true };

      case 'TRANSACTIONS_REMOVED':
        logInfo('Transactions removed', {
          item_id: body.item_id,
          removed_count: body.removed_transactions?.length
        });
        if (body.removed_transactions) {
          for (const txId of body.removed_transactions) {
            await BankingTransaction.deleteOne({ transactionId: txId });
          }
        }
        return { handled: true };

      default:
        logWarn('Unhandled TRANSACTIONS webhook code', { code });
        return { handled: false };
    }
  }

  async _handleAuthWebhook(code, body) {
    switch (code) {
      case 'DEFAULT_UPDATE':
        // Account or routing number changed — refresh auth data
        logInfo('Auth default update — account/routing number may have changed', {
          item_id: body.item_id
        });
        return { handled: true, action: 'refresh_auth' };

      case 'AUTOMATICALLY_VERIFIED':
        logInfo('Auth automatically verified (micro-deposits)', {
          item_id: body.item_id
        });
        return { handled: true };

      case 'VERIFICATION_EXPIRED':
        logWarn('Auth verification expired', { item_id: body.item_id });
        return { handled: true };

      default:
        logWarn('Unhandled AUTH webhook code', { code });
        return { handled: false };
    }
  }

  async _handleHoldingsWebhook(code, body) {
    // Per checklist: Handle HOLDINGS DEFAULT_UPDATE to keep holdings up-to-date
    if (code === 'DEFAULT_UPDATE') {
      logInfo('Holdings default update', { item_id: body.item_id });
      return { handled: true, action: 'refresh_holdings' };
    }
    return { handled: false };
  }

  async _handleInvestmentsWebhook(code, body) {
    // Per checklist: Handle INVESTMENTS_TRANSACTIONS DEFAULT_UPDATE
    if (code === 'DEFAULT_UPDATE') {
      logInfo('Investments transactions default update', { item_id: body.item_id });
      return { handled: true, action: 'refresh_investments' };
    }
    return { handled: false };
  }

  async _handleAssetsWebhook(code, body) {
    switch (code) {
      case 'PRODUCT_READY':
        // Per checklist: Handle ASSETS PRODUCT_READY to call /asset_report/get
        logInfo('Asset report ready', { asset_report_id: body.asset_report_id });
        return { handled: true, action: 'fetch_asset_report' };
      case 'ERROR':
        logError(new Error('Asset report error'), null, 'Assets webhook error');
        return { handled: true, action: 'asset_report_error' };
      default:
        return { handled: false };
    }
  }

  async _handleIncomeWebhook(code, body) {
    // Per checklist: Handle INCOME income_verification webhook
    if (code === 'INCOME_VERIFICATION') {
      logInfo('Income verification complete', {
        item_id: body.item_id,
        verification_status: body.verification_status
      });
      return { handled: true, action: 'income_verified' };
    }
    return { handled: false };
  }

  async _handlePaymentWebhook(code, body) {
    // Per checklist: Handle PAYMENT_STATUS_UPDATE
    if (code === 'PAYMENT_STATUS_UPDATE') {
      logInfo('Payment status update', {
        payment_id: body.payment_id,
        new_payment_status: body.new_payment_status,
        old_payment_status: body.old_payment_status
      });
      return { handled: true, action: 'payment_status_updated' };
    }
    return { handled: false };
  }

  async _handleWalletWebhook(code, body) {
    // Per checklist: Handle WALLET_TRANSACTION_STATUS_UPDATE
    if (code === 'WALLET_TRANSACTION_STATUS_UPDATE') {
      logInfo('Wallet transaction status update', {
        transaction_id: body.transaction_id,
        new_status: body.new_status,
        old_status: body.old_status
      });
      return { handled: true, action: 'wallet_transaction_updated' };
    }
    return { handled: false };
  }
}

module.exports = { PlaidProductionService };
