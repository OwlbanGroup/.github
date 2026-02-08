const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');

const {
  validateRequest,
  preventSQLInjection,
  preventXSS,
  sanitizeInput,
  validateInput
} = require('../../middleware/validation');

const {
  AppError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  RateLimitError,
  ExternalServiceError,
  errorHandler,
  asyncHandler,
  notFoundHandler
} = require('../../middleware/errorHandler');

// Helper to create mock req/res/next
function createMocks(overrides = {}) {
  const req = {
    body: {},
    query: {},
    params: {},
    headers: {},
    method: 'GET',
    originalUrl: '/test',
    ip: '127.0.0.1',
    get: (header) => req.headers[header.toLowerCase()] || '',
    ...overrides
  };

  let statusCode = 200;
  let jsonData = null;
  let headersSent = {};

  const res = {
    status: (code) => { statusCode = code; return res; },
    json: (data) => { jsonData = data; return res; },
    set: (headers) => { Object.assign(headersSent, headers); return res; },
    getStatusCode: () => statusCode,
    getJsonData: () => jsonData,
    getHeaders: () => headersSent
  };

  let nextCalled = false;
  let nextError = null;
  const next = (err) => { nextCalled = true; nextError = err; };

  return { req, res, next, getState: () => ({ statusCode, jsonData, headersSent, nextCalled, nextError }) };
}

// ============ Validation Middleware Tests ============

describe('Validation Middleware', () => {
  describe('validateRequest', () => {
    it('should pass valid register data', () => {
      const { req, res, next, getState } = createMocks({
        method: 'POST',
        body: { username: 'testuser', password: 'testpass123' }
      });
      const middleware = validateRequest('register');
      middleware(req, res, next);
      assert.strictEqual(getState().nextCalled, true);
      assert.strictEqual(getState().jsonData, null);
    });

    it('should reject missing username on register', () => {
      const { req, res, next, getState } = createMocks({
        method: 'POST',
        body: { password: 'testpass123' }
      });
      const middleware = validateRequest('register');
      middleware(req, res, next);
      assert.strictEqual(getState().statusCode, 400);
      assert.strictEqual(getState().jsonData.error, 'Validation failed');
      assert.ok(getState().jsonData.details.some(d => d.includes('username')));
    });

    it('should reject short password on register', () => {
      const { req, res, next, getState } = createMocks({
        method: 'POST',
        body: { username: 'testuser', password: 'ab' }
      });
      const middleware = validateRequest('register');
      middleware(req, res, next);
      assert.strictEqual(getState().statusCode, 400);
      assert.ok(getState().jsonData.details.some(d => d.includes('password')));
    });

    it('should pass valid login data', () => {
      const { req, res, next, getState } = createMocks({
        method: 'POST',
        body: { username: 'testuser', password: 'testpass123' }
      });
      const middleware = validateRequest('login');
      middleware(req, res, next);
      assert.strictEqual(getState().nextCalled, true);
    });

    it('should pass valid AI text generation data', () => {
      const { req, res, next, getState } = createMocks({
        method: 'POST',
        body: { prompt: 'Hello AI, generate some text' }
      });
      const middleware = validateRequest('aiTextGeneration');
      middleware(req, res, next);
      assert.strictEqual(getState().nextCalled, true);
    });

    it('should reject empty prompt for text generation', () => {
      const { req, res, next, getState } = createMocks({
        method: 'POST',
        body: { prompt: '' }
      });
      const middleware = validateRequest('aiTextGeneration');
      middleware(req, res, next);
      assert.strictEqual(getState().statusCode, 400);
    });

    it('should return 500 for unknown validation rules', () => {
      const { req, res, next, getState } = createMocks({
        body: { foo: 'bar' }
      });
      const middleware = validateRequest('nonExistentRule');
      middleware(req, res, next);
      assert.strictEqual(getState().statusCode, 500);
    });
  });

  describe('preventSQLInjection', () => {
    it('should allow normal input', () => {
      const { req, res, next, getState } = createMocks({
        body: { username: 'normaluser', message: 'Hello world' }
      });
      preventSQLInjection(req, res, next);
      assert.strictEqual(getState().nextCalled, true);
    });

    it('should block SQL injection in body', () => {
      const { req, res, next, getState } = createMocks({
        body: { username: "admin'; DROP TABLE users;--" }
      });
      preventSQLInjection(req, res, next);
      assert.strictEqual(getState().statusCode, 400);
      assert.ok(getState().jsonData.error.includes('malicious'));
    });

    it('should block SQL injection in query params', () => {
      const { req, res, next, getState } = createMocks({
        query: { search: "1 OR 1=1" }
      });
      preventSQLInjection(req, res, next);
      assert.strictEqual(getState().statusCode, 400);
    });
  });

  describe('preventXSS', () => {
    it('should allow normal input', () => {
      const { req, res, next, getState } = createMocks({
        body: { message: 'Hello world' }
      });
      preventXSS(req, res, next);
      assert.strictEqual(getState().nextCalled, true);
    });

    it('should block script tags', () => {
      const { req, res, next, getState } = createMocks({
        body: { message: '<script>alert("xss")</script>' }
      });
      preventXSS(req, res, next);
      assert.strictEqual(getState().statusCode, 400);
      assert.ok(getState().jsonData.error.includes('XSS'));
    });

    it('should block javascript: protocol', () => {
      const { req, res, next, getState } = createMocks({
        body: { url: 'javascript:alert(1)' }
      });
      preventXSS(req, res, next);
      assert.strictEqual(getState().statusCode, 400);
    });
  });

  describe('sanitizeInput', () => {
    it('should escape HTML entities in strings', () => {
      const result = sanitizeInput('<b>bold</b>', 'string');
      assert.ok(!result.includes('<b>'));
    });

    it('should trim whitespace', () => {
      const result = sanitizeInput('  hello  ', 'string');
      assert.ok(!result.startsWith(' '));
    });

    it('should return non-string values unchanged', () => {
      const result = sanitizeInput(42, 'number');
      assert.strictEqual(result, 42);
    });
  });

  describe('validateInput', () => {
    it('should return empty array for valid data', () => {
      const errors = validateInput(
        { name: 'test' },
        { name: { required: true, type: 'string', minLength: 1 } }
      );
      assert.strictEqual(errors.length, 0);
    });

    it('should return errors for missing required fields', () => {
      const errors = validateInput(
        {},
        { name: { required: true, type: 'string' } }
      );
      assert.ok(errors.length > 0);
      assert.ok(errors[0].includes('name'));
    });

    it('should validate array types', () => {
      const errors = validateInput(
        { items: 'not-an-array' },
        { items: { required: true, type: 'array' } }
      );
      assert.ok(errors.length > 0);
    });

    it('should validate array with valid data', () => {
      const errors = validateInput(
        { items: [1, 2, 3] },
        { items: { required: true, type: 'array', minLength: 1 } }
      );
      assert.strictEqual(errors.length, 0);
    });
  });
});

// ============ Error Handler Tests ============

describe('Error Handler', () => {
  describe('Custom Error Classes', () => {
    it('should create AppError with correct properties', () => {
      const error = new AppError('Test error', 500, true);
      assert.strictEqual(error.message, 'Test error');
      assert.strictEqual(error.statusCode, 500);
      assert.strictEqual(error.isOperational, true);
      assert.strictEqual(error.name, 'AppError');
    });

    it('should create ValidationError with 400 status', () => {
      const error = new ValidationError('Invalid input');
      assert.strictEqual(error.statusCode, 400);
      assert.strictEqual(error.name, 'ValidationError');
    });

    it('should create AuthenticationError with 401 status', () => {
      const error = new AuthenticationError();
      assert.strictEqual(error.statusCode, 401);
      assert.strictEqual(error.message, 'Authentication failed');
    });

    it('should create AuthorizationError with 403 status', () => {
      const error = new AuthorizationError();
      assert.strictEqual(error.statusCode, 403);
    });

    it('should create NotFoundError with 404 status', () => {
      const error = new NotFoundError('Page not found');
      assert.strictEqual(error.statusCode, 404);
    });

    it('should create RateLimitError with 429 status', () => {
      const error = new RateLimitError();
      assert.strictEqual(error.statusCode, 429);
    });

    it('should create ExternalServiceError with 502 status', () => {
      const error = new ExternalServiceError('OpenAI', 'API timeout');
      assert.strictEqual(error.statusCode, 502);
      assert.ok(error.message.includes('OpenAI'));
      assert.strictEqual(error.service, 'OpenAI');
    });
  });

  describe('errorHandler middleware', () => {
    it('should handle AppError correctly', () => {
      const error = new AppError('Test error', 422, true);
      const { req, res, next, getState } = createMocks();
      errorHandler(error, req, res, next);
      assert.strictEqual(getState().statusCode, 422);
      assert.strictEqual(getState().jsonData.success, false);
    });

    it('should handle generic errors with 500 status', () => {
      const error = new Error('Unknown error');
      const { req, res, next, getState } = createMocks();
      errorHandler(error, req, res, next);
      assert.strictEqual(getState().statusCode, 500);
    });

    it('should handle JWT errors with 401 status', () => {
      const error = new Error('jwt malformed');
      error.name = 'JsonWebTokenError';
      const { req, res, next, getState } = createMocks();
      errorHandler(error, req, res, next);
      assert.strictEqual(getState().statusCode, 401);
    });

    it('should handle MongoDB duplicate key errors', () => {
      const error = new Error('Duplicate key');
      error.name = 'MongoServerError';
      error.code = 11000;
      const { req, res, next, getState } = createMocks();
      errorHandler(error, req, res, next);
      assert.strictEqual(getState().statusCode, 409);
    });

    it('should add retry info for 503 errors', () => {
      const error = new Error('Service unavailable');
      error.code = 'ECONNREFUSED';
      const { req, res, next, getState } = createMocks();
      errorHandler(error, req, res, next);
      assert.strictEqual(getState().statusCode, 503);
      assert.strictEqual(getState().jsonData.error.retry, true);
    });
  });

  describe('asyncHandler', () => {
    it('should pass resolved promises to next middleware', async () => {
      let called = false;
      const handler = asyncHandler(async (req, res, next) => {
        called = true;
        res.json({ ok: true });
      });
      const { req, res, next } = createMocks();
      await handler(req, res, next);
      assert.strictEqual(called, true);
    });

    it('should catch rejected promises and pass to next', async () => {
      const handler = asyncHandler(async () => {
        throw new Error('Async error');
      });
      const { req, res, next, getState } = createMocks();
      await handler(req, res, next);
      assert.strictEqual(getState().nextCalled, true);
      assert.ok(getState().nextError instanceof Error);
    });
  });

  describe('notFoundHandler', () => {
    it('should set 404 status and call next with error', () => {
      const { req, res, next, getState } = createMocks({ originalUrl: '/unknown' });
      notFoundHandler(req, res, next);
      assert.strictEqual(getState().statusCode, 404);
      assert.strictEqual(getState().nextCalled, true);
      assert.ok(getState().nextError instanceof NotFoundError);
    });
  });
});
