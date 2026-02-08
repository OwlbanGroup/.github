/**
 * Plaid Layer Service
 * Handles Plaid Layer integration for instant user onboarding via phone number.
 *
 * Layer checks whether a user is part of the Plaid Network, authenticates their
 * device, performs real-time risk analysis, and lets the user share identity and
 * financial account data — all starting from just a phone number.
 *
 * @see https://plaid.com/docs/layer/
 */

const axios = require('axios');
const crypto = require('crypto');
const { financialConfig, providerStatus, rateLimiters } = require('../financial-config');
const { logError, logInfo } = require('../logger');

// Sandbox test phone numbers provided by Plaid for Layer testing
const SANDBOX_TEST_NUMBERS = {
  '415-555-0000': { notes: 'Missing all identity and bank data' },
  '415-555-0011': { notes: 'Default number for testing' },
  '415-555-0012': { notes: 'Missing PII; 3 connected banks' },
  '415-555-0015': { notes: 'Standard profile with a single bank' },
  '515-555-0013': { notes: 'Missing email' },
  '515-555-0015': { notes: 'Missing DOB' },
  '515-555-0016': { notes: 'Missing SSN' },
  '515-555-0017': { notes: 'Missing address' },
  '515-555-0018': { notes: 'Missing name' },
  '515-555-0019': { notes: 'Standard profile, but savings account only' }
};

// Sandbox OTP code for all phone numbers
const SANDBOX_OTP_CODE = '123456';

// Sandbox date of birth for Extended Autofill testing
const SANDBOX_DOB = '1975-01-18';

// Rate limiting utility (mirrors the pattern in financial-services.js)
const checkRateLimit = (provider) => {
  const limiter = rateLimiters[provider];
  if (!limiter) return true;

  const now = Date.now();
  const oneMinuteAgo = now - 60000;

  limiter.requests = limiter.requests.filter(time => time > oneMinuteAgo);

  if (limiter.requests.length >= limiter.limit) {
    return false;
  }

  limiter.requests.push(now);
  return true;
};

class PlaidLayerService {
  constructor() {
    this.clientId = financialConfig.plaid.clientId;
    this.secret = financialConfig.plaid.secret;
    this.environment = financialConfig.plaid.environment;
    this.baseUrl = financialConfig.plaid.baseUrl[this.environment];
    this.templateId = process.env.PLAID_LAYER_TEMPLATE_ID || null;
    this.webhookSecret = process.env.PLAID_LAYER_WEBHOOK_SECRET || null;
  }

  /**
   * Make an authenticated request to the Plaid API.
   * Uses client_id / secret in the JSON body (Plaid's preferred auth method).
   */
  async makeRequest(endpoint, data = {}) {
    if (!this.clientId || !this.secret) {
      throw new Error('Plaid credentials not configured');
    }

    if (!checkRateLimit('plaid')) {
      throw new Error('Plaid rate limit exceeded');
    }

    try {
      const response = await axios.post(`${this.baseUrl}${endpoint}`, {
        client_id: this.clientId,
        secret: this.secret,
        ...data
      }, {
        headers: { 'Content-Type': 'application/json' },
        timeout: financialConfig.errorHandling.timeout
      });

      providerStatus.plaid.lastChecked = new Date();
      providerStatus.plaid.available = true;
      providerStatus.plaid.errorCount = 0;

      return response.data;
    } catch (error) {
      providerStatus.plaid.errorCount++;
      if (providerStatus.plaid.errorCount >= financialConfig.errorHandling.circuitBreakerThreshold) {
        providerStatus.plaid.available = false;
      }

      const plaidError = error.response?.data || {};
      const wrappedError = new Error(
        plaidError.error_message || error.message
      );
      wrappedError.plaidErrorType = plaidError.error_type;
      wrappedError.plaidErrorCode = plaidError.error_code;
      wrappedError.statusCode = error.response?.status || 500;
      throw wrappedError;
    }
  }

  // ---------------------------------------------------------------------------
  // Session Token
  // ---------------------------------------------------------------------------

  /**
   * Create a Layer session token.
   *
   * Calls POST /session/token/create with the configured Layer template ID.
   * Returns a link object containing a link_token that the client uses to
   * initialise Plaid Link for the Layer flow.
   *
   * @param {string} templateId - The Layer template ID configured in the Plaid Dashboard.
   * @param {string} userId     - A unique identifier for the end user in your system.
   * @returns {object} { link_token, expiration, request_id, session_id }
   */
  async createSessionToken(templateId, userId) {
    if (!templateId && !this.templateId) {
      throw new Error('Layer template ID is required. Configure PLAID_LAYER_TEMPLATE_ID or pass templateId.');
    }

    const data = {
      template_id: templateId || this.templateId,
      user: {
        client_user_id: userId
      }
    };

    logInfo('Creating Layer session token', { userId, templateId: data.template_id });

    const response = await this.makeRequest('/session/token/create', data);

    return {
      linkToken: response.link_token,
      expiration: response.expiration,
      requestId: response.request_id,
      sessionId: response.session_id || null
    };
  }

  // ---------------------------------------------------------------------------
  // Session Data Retrieval
  // ---------------------------------------------------------------------------

  /**
   * Retrieve user profile information and linked Items after a completed Layer
   * session.
   *
   * Calls POST /user_account/session/get with the public_token received from
   * the onSuccess callback or SESSION_FINISHED webhook.
   *
   * @param {string} publicToken - The public_token from the completed Layer session.
   * @returns {object} User profile data and linked accounts.
   */
  async getSessionData(publicToken) {
    if (!publicToken) {
      throw new Error('public_token is required to retrieve Layer session data');
    }

    logInfo('Retrieving Layer session data', { publicToken: publicToken.substring(0, 12) + '...' });

    const response = await this.makeRequest('/user_account/session/get', {
      public_token: publicToken
    });

    return {
      profile: response.identity || null,
      accounts: response.accounts || [],
      items: response.items || [],
      requestId: response.request_id
    };
  }

  // ---------------------------------------------------------------------------
  // Public Token Exchange
  // ---------------------------------------------------------------------------

  /**
   * Exchange a Layer public_token for a permanent access_token.
   *
   * This is the same /item/public_token/exchange endpoint used by standard
   * Plaid Link, but called after a Layer session completes.
   *
   * @param {string} publicToken - The public_token from the Layer session.
   * @returns {object} { accessToken, itemId, requestId }
   */
  async exchangePublicToken(publicToken) {
    if (!publicToken) {
      throw new Error('public_token is required');
    }

    logInfo('Exchanging Layer public token');

    const response = await this.makeRequest('/item/public_token/exchange', {
      public_token: publicToken
    });

    return {
      accessToken: response.access_token,
      itemId: response.item_id,
      requestId: response.request_id
    };
  }

  // ---------------------------------------------------------------------------
  // Webhook Handling
  // ---------------------------------------------------------------------------

  /**
   * Verify a Plaid webhook signature.
   *
   * @param {string} body      - Raw request body string.
   * @param {string} signature - The Plaid-Verification header value.
   * @returns {boolean}
   */
  verifyWebhookSignature(body, signature) {
    if (!this.webhookSecret) {
      logInfo('Webhook secret not configured — skipping signature verification');
      return true;
    }

    try {
      const expectedSignature = crypto
        .createHmac('sha256', this.webhookSecret)
        .update(body)
        .digest('hex');

      return crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
      );
    } catch (error) {
      logError(error, null, 'Webhook signature verification failed');
      return false;
    }
  }

  /**
   * Process an incoming Layer webhook.
   *
   * Supported webhook types:
   *  - LAYER_AUTHENTICATION_PASSED — user has been authenticated (OTP / SNA)
   *  - SESSION_FINISHED            — Layer session completed successfully
   *
   * @param {string} webhookType - The webhook_type field.
   * @param {string} webhookCode - The webhook_code field.
   * @param {object} webhookBody - The full webhook payload.
   * @returns {object} Processed webhook result.
   */
  async handleWebhook(webhookType, webhookCode, webhookBody) {
    logInfo('Processing Layer webhook', { webhookType, webhookCode });

    switch (webhookCode) {
      case 'LAYER_AUTHENTICATION_PASSED':
        return this._handleAuthenticationPassed(webhookBody);

      case 'SESSION_FINISHED':
        return this._handleSessionFinished(webhookBody);

      default:
        logInfo('Unhandled Layer webhook code', { webhookType, webhookCode });
        return {
          handled: false,
          webhookType,
          webhookCode,
          message: `Webhook code ${webhookCode} is not handled`
        };
    }
  }

  /**
   * Handle LAYER_AUTHENTICATION_PASSED webhook.
   *
   * Indicates the user has demonstrated ownership of their phone number via
   * OTP or SNA. You can skip any additional phone verification steps.
   */
  async _handleAuthenticationPassed(webhookBody) {
    const { user_id, session_id, timestamp } = webhookBody;

    logInfo('Layer authentication passed', { userId: user_id, sessionId: session_id });

    return {
      handled: true,
      event: 'LAYER_AUTHENTICATION_PASSED',
      userId: user_id,
      sessionId: session_id,
      authenticatedAt: timestamp || new Date().toISOString(),
      message: 'User phone number has been verified — OTP step can be skipped'
    };
  }

  /**
   * Handle SESSION_FINISHED webhook.
   *
   * Indicates the Layer session completed. The payload contains the
   * public_token which can be used to retrieve user data.
   */
  async _handleSessionFinished(webhookBody) {
    const { user_id, session_id, public_token, timestamp } = webhookBody;

    logInfo('Layer session finished', { userId: user_id, sessionId: session_id });

    let sessionData = null;
    if (public_token) {
      try {
        sessionData = await this.getSessionData(public_token);
      } catch (error) {
        logError(error, null, 'Failed to retrieve session data from SESSION_FINISHED webhook');
      }
    }

    return {
      handled: true,
      event: 'SESSION_FINISHED',
      userId: user_id,
      sessionId: session_id,
      publicToken: public_token,
      finishedAt: timestamp || new Date().toISOString(),
      sessionData,
      message: 'Layer session completed — user data is available'
    };
  }

  // ---------------------------------------------------------------------------
  // Utility Helpers
  // ---------------------------------------------------------------------------

  /**
   * Validate and normalise a US phone number for Layer.
   *
   * Layer only supports US phone numbers with the +1 country code.
   *
   * @param {string} phoneNumber - The raw phone number input.
   * @returns {{ valid: boolean, normalized: string|null, error: string|null }}
   */
  static validatePhoneNumber(phoneNumber) {
    if (!phoneNumber || typeof phoneNumber !== 'string') {
      return { valid: false, normalized: null, error: 'Phone number is required' };
    }

    // Strip all non-digit characters except leading +
    let cleaned = phoneNumber.replace(/[^\d+]/g, '');

    // If it starts with +1, keep as-is
    if (cleaned.startsWith('+1') && cleaned.length === 12) {
      return { valid: true, normalized: cleaned, error: null };
    }

    // If it starts with 1 and is 11 digits, prepend +
    if (cleaned.startsWith('1') && cleaned.length === 11) {
      return { valid: true, normalized: '+' + cleaned, error: null };
    }

    // If it's 10 digits (no country code), prepend +1
    if (/^\d{10}$/.test(cleaned)) {
      return { valid: true, normalized: '+1' + cleaned, error: null };
    }

    // If it starts with a non-US country code
    if (cleaned.startsWith('+') && !cleaned.startsWith('+1')) {
      return {
        valid: false,
        normalized: null,
        error: 'Layer only supports US phone numbers (+1 country code)'
      };
    }

    return {
      valid: false,
      normalized: null,
      error: 'Invalid phone number format. Expected a 10-digit US number or +1XXXXXXXXXX.'
    };
  }

  /**
   * Validate a date of birth string for Extended Autofill.
   *
   * @param {string} dateOfBirth - Date string in YYYY-MM-DD format.
   * @returns {{ valid: boolean, error: string|null }}
   */
  static validateDateOfBirth(dateOfBirth) {
    if (!dateOfBirth || typeof dateOfBirth !== 'string') {
      return { valid: false, error: 'Date of birth is required' };
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
      return { valid: false, error: 'Date of birth must be in YYYY-MM-DD format' };
    }

    const parsed = new Date(dateOfBirth);
    if (isNaN(parsed.getTime())) {
      return { valid: false, error: 'Invalid date' };
    }

    // Basic age sanity check (must be at least 13 years old)
    const ageDiff = Date.now() - parsed.getTime();
    const ageDate = new Date(ageDiff);
    const age = Math.abs(ageDate.getUTCFullYear() - 1970);
    if (age < 13) {
      return { valid: false, error: 'User must be at least 13 years old' };
    }

    return { valid: true, error: null };
  }

  /**
   * Return the list of Sandbox test phone numbers and their descriptions.
   */
  static getSandboxTestNumbers() {
    return {
      testNumbers: SANDBOX_TEST_NUMBERS,
      otpCode: SANDBOX_OTP_CODE,
      dateOfBirth: SANDBOX_DOB,
      notes: [
        'In Sandbox, the authentication code for all phone numbers is 123456.',
        'The default test phone number is 415-555-0011.',
        'The date of birth for Extended Autofill testing is 1975-01-18.',
        'Note the area code is not the same in all test numbers (415 vs 515).'
      ]
    };
  }

  /**
   * Get Layer-specific event descriptions for client-side integration reference.
   */
  static getLayerEvents() {
    return {
      linkEvents: {
        LAYER_READY: 'Plaid found data matching template requirements; call handler.open() to present Layer',
        LAYER_NOT_AVAILABLE: 'No data found matching template requirements based on the phone number; prompt for date of birth or use non-Layer flow',
        LAYER_AUTOFILL_NOT_AVAILABLE: 'No data found matching template requirements based on the phone number + date of birth; use non-Layer flow',
        SUBMIT_OTP: 'User has entered an OTP code to verify their phone number',
        VERIFY_PHONE: 'User has successfully verified their phone number'
      },
      webhooks: {
        LAYER_AUTHENTICATION_PASSED: 'A user has been authenticated',
        SESSION_FINISHED: 'A Layer session has finished'
      }
    };
  }
}

module.exports = {
  PlaidLayerService,
  SANDBOX_TEST_NUMBERS,
  SANDBOX_OTP_CODE,
  SANDBOX_DOB
};
