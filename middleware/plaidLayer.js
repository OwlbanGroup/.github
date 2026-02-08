/**
 * Plaid Layer Middleware
 * Express middleware for phone number validation, webhook signature
 * verification, and request validation specific to Plaid Layer endpoints.
 */

const { PlaidLayerService } = require('../services/plaidLayerService');
const { logError, logInfo } = require('../logger');

/**
 * Validate and normalise the phone number in the request body.
 *
 * Expects `req.body.phoneNumber` to be a US phone number.
 * On success, sets `req.body.phoneNumber` to the normalised +1XXXXXXXXXX form.
 */
const validatePhoneNumber = (req, res, next) => {
  const { phoneNumber } = req.body;

  const result = PlaidLayerService.validatePhoneNumber(phoneNumber);

  if (!result.valid) {
    return res.status(400).json({
      error: 'Invalid phone number',
      details: result.error
    });
  }

  // Replace with normalised value
  req.body.phoneNumber = result.normalized;
  next();
};

/**
 * Validate the date of birth in the request body (for Extended Autofill).
 *
 * Expects `req.body.dateOfBirth` in YYYY-MM-DD format.
 */
const validateDateOfBirth = (req, res, next) => {
  const { dateOfBirth } = req.body;

  // dateOfBirth is optional — skip if not provided
  if (!dateOfBirth) {
    return next();
  }

  const result = PlaidLayerService.validateDateOfBirth(dateOfBirth);

  if (!result.valid) {
    return res.status(400).json({
      error: 'Invalid date of birth',
      details: result.error
    });
  }

  next();
};

/**
 * Verify the Plaid webhook signature.
 *
 * Reads the raw body and the `Plaid-Verification` header, then delegates to
 * the service for HMAC verification. If the webhook secret is not configured,
 * verification is skipped (with a warning log).
 *
 * IMPORTANT: This middleware must be mounted BEFORE express.json() for the
 * webhook route, or the route must use `express.raw()` so the raw body is
 * available. In our implementation we capture the raw body via a custom
 * middleware.
 */
const verifyWebhookSignature = (req, res, next) => {
  const signature = req.headers['plaid-verification'];
  const rawBody = req.rawBody;

  if (!rawBody) {
    logInfo('Webhook raw body not available — skipping signature verification');
    return next();
  }

  const layerService = new PlaidLayerService();
  const isValid = layerService.verifyWebhookSignature(rawBody, signature || '');

  if (!isValid) {
    logError(new Error('Invalid webhook signature'), req, 'Plaid Layer webhook');
    return res.status(401).json({ error: 'Invalid webhook signature' });
  }

  next();
};

/**
 * Capture the raw request body so it can be used for webhook signature
 * verification. Mount this on the webhook route before the JSON parser.
 */
const captureRawBody = (req, res, next) => {
  let data = '';
  req.setEncoding('utf8');

  req.on('data', (chunk) => {
    data += chunk;
  });

  req.on('end', () => {
    req.rawBody = data;
    try {
      req.body = JSON.parse(data);
    } catch (e) {
      req.body = {};
    }
    next();
  });
};

/**
 * Validate the Layer session creation request body.
 *
 * Requires `userId` and optionally `templateId`.
 */
const validateSessionCreate = (req, res, next) => {
  const { userId, templateId } = req.body;

  if (!userId || typeof userId !== 'string' || userId.trim().length === 0) {
    return res.status(400).json({
      error: 'Validation failed',
      details: 'userId is required and must be a non-empty string'
    });
  }

  // templateId is optional (falls back to env var)
  if (templateId && typeof templateId !== 'string') {
    return res.status(400).json({
      error: 'Validation failed',
      details: 'templateId must be a string'
    });
  }

  req.body.userId = userId.trim();
  if (templateId) {
    req.body.templateId = templateId.trim();
  }

  next();
};

/**
 * Validate the public token exchange / session get request body.
 *
 * Requires `publicToken`.
 */
const validatePublicToken = (req, res, next) => {
  const { publicToken } = req.body;

  if (!publicToken || typeof publicToken !== 'string' || publicToken.trim().length === 0) {
    return res.status(400).json({
      error: 'Validation failed',
      details: 'publicToken is required and must be a non-empty string'
    });
  }

  req.body.publicToken = publicToken.trim();
  next();
};

module.exports = {
  validatePhoneNumber,
  validateDateOfBirth,
  verifyWebhookSignature,
  captureRawBody,
  validateSessionCreate,
  validatePublicToken
};
