const { describe, it, before } = require('node:test');
const assert = require('node:assert');
const path = require('path');

// ============ Logger Tests ============

describe('Logger Module', () => {
  let loggerModule;

  before(() => {
    loggerModule = require('../../logger');
  });

  it('should export logger instance', () => {
    assert.ok(loggerModule.logger);
    assert.strictEqual(typeof loggerModule.logger.info, 'function');
    assert.strictEqual(typeof loggerModule.logger.error, 'function');
    assert.strictEqual(typeof loggerModule.logger.warn, 'function');
  });

  it('should export logError function', () => {
    assert.strictEqual(typeof loggerModule.logError, 'function');
  });

  it('should export logInfo function', () => {
    assert.strictEqual(typeof loggerModule.logInfo, 'function');
  });

  it('should export logWarn function', () => {
    assert.strictEqual(typeof loggerModule.logWarn, 'function');
  });

  it('should export logDebug function', () => {
    assert.strictEqual(typeof loggerModule.logDebug, 'function');
  });

  it('logError should not throw with error and request', () => {
    assert.doesNotThrow(() => {
      loggerModule.logError(new Error('test error'), {
        method: 'GET',
        originalUrl: '/test',
        ip: '127.0.0.1'
      }, 'Test Context');
    });
  });

  it('logError should not throw without request', () => {
    assert.doesNotThrow(() => {
      loggerModule.logError(new Error('test error'), null, 'Test Context');
    });
  });

  it('logInfo should not throw', () => {
    assert.doesNotThrow(() => {
      loggerModule.logInfo('Test info message', { key: 'value' });
    });
  });

  it('logWarn should not throw', () => {
    assert.doesNotThrow(() => {
      loggerModule.logWarn('Test warning', { key: 'value' });
    });
  });
});

// ============ HealthChecker Tests ============

describe('HealthChecker Module', () => {
  let HealthChecker;

  before(() => {
    HealthChecker = require('../../healthcheck');
  });

  it('should export HealthChecker class', () => {
    assert.strictEqual(typeof HealthChecker, 'function');
  });

  it('should create instance with startTime', () => {
    const checker = new HealthChecker();
    assert.ok(checker.startTime);
    assert.strictEqual(checker.redisClient, null);
  });

  it('should check system resources', async () => {
    const checker = new HealthChecker();
    const resources = await checker.checkSystemResources();
    assert.ok(resources.cpu);
    assert.ok(resources.memory);
    assert.ok(resources.uptime);
    assert.ok(resources.platform);
    assert.ok(resources.memory.rss);
    assert.ok(resources.memory.heapTotal);
    assert.ok(resources.memory.heapUsed);
    assert.ok(resources.platform.nodeVersion);
  });

  it('should check dependencies', async () => {
    const checker = new HealthChecker();
    const deps = await checker.checkDependencies();
    assert.ok(deps.express);
    assert.strictEqual(deps.express.status, 'available');
    assert.ok(deps.mongoose);
    assert.ok(deps.axios);
  });

  it('should check disk space without error', async () => {
    const checker = new HealthChecker();
    const disk = await checker.checkDiskSpace();
    assert.ok(disk.status);
  });

  it('should handle database check gracefully when not connected', async () => {
    const checker = new HealthChecker();
    const dbCheck = await checker.checkDatabase();
    assert.ok(dbCheck.status);
  });

  it('should handle Redis check when not initialized', async () => {
    const checker = new HealthChecker();
    const redisCheck = await checker.checkRedis();
    assert.strictEqual(redisCheck.status, 'unavailable');
  });

  it('should perform basic health check', async () => {
    const checker = new HealthChecker();
    const health = await checker.performHealthCheck(false);
    assert.ok(health.timestamp);
    assert.ok(health.status);
    assert.ok(health.checks);
    assert.ok(health.checks.system);
  });

  it('should generate JSON health response', async () => {
    const checker = new HealthChecker();
    const json = await checker.getHealthJSON(false);
    assert.ok(json.status);
    assert.ok(json.timestamp);
    assert.ok(json.version);
    assert.ok(json.environment);
    assert.ok(json.checks);
  });

  it('should generate HTML health response', async () => {
    const checker = new HealthChecker();
    const html = await checker.getHealthHTML(false);
    assert.ok(typeof html === 'string');
    assert.ok(html.includes('AI Dashboard Health Check'));
    assert.ok(html.includes('<!DOCTYPE html>'));
  });
});

// ============ Financial Config Tests ============

describe('Financial Config Module', () => {
  let config;

  before(() => {
    config = require('../../financial-config');
  });

  it('should export configuration object', () => {
    assert.ok(config);
    assert.strictEqual(typeof config, 'object');
  });

  it('should have API provider configurations', () => {
    assert.ok(config.financialConfig || config.providerStatus || config.rateLimiters);
  });
});

// ============ Financial Models Tests ============

describe('Financial Models Module', () => {
  let models;

  before(() => {
    models = require('../../financial-models');
  });

  it('should export model definitions', () => {
    assert.ok(models);
    assert.strictEqual(typeof models, 'object');
  });
});

// ============ API Versioning Tests ============

describe('API Versioning Middleware', () => {
  let versioning;

  before(() => {
    versioning = require('../../middleware/apiVersioning');
  });

  it('should export validateApiVersion middleware', () => {
    assert.strictEqual(typeof versioning.validateApiVersion, 'function');
  });

  it('should export API_VERSIONS config', () => {
    assert.ok(versioning.API_VERSIONS);
    assert.ok(versioning.API_VERSIONS['1.0.0']);
    assert.ok(versioning.API_VERSIONS['2.0.0']);
  });

  it('should have default version set to 2.0.0', () => {
    assert.strictEqual(versioning.DEFAULT_VERSION, '2.0.0');
  });

  it('should validate API version from header', () => {
    const { req, res, next, getState } = createMocks({
      headers: { 'x-api-version': '2.0.0' }
    });
    versioning.validateApiVersion(req, res, next);
    assert.strictEqual(getState().nextCalled, true);
    assert.ok(req.apiVersion);
    assert.strictEqual(req.apiVersion.version, '2.0.0');
  });

  it('should use default version when no header provided', () => {
    const { req, res, next, getState } = createMocks();
    versioning.validateApiVersion(req, res, next);
    assert.strictEqual(getState().nextCalled, true);
    assert.strictEqual(req.apiVersion.version, '2.0.0');
  });

  it('should reject invalid version format', () => {
    const { req, res, next, getState } = createMocks({
      headers: { 'x-api-version': 'invalid' }
    });
    versioning.validateApiVersion(req, res, next);
    assert.strictEqual(getState().statusCode, 400);
    assert.ok(getState().jsonData.error.includes('Invalid'));
  });

  it('should reject unsupported version', () => {
    const { req, res, next, getState } = createMocks({
      headers: { 'x-api-version': '9.9.9' }
    });
    versioning.validateApiVersion(req, res, next);
    assert.strictEqual(getState().statusCode, 404);
  });
});

// Helper to create mock req/res/next (same as middleware tests)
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
