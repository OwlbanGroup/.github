/**
 * Production Configuration Module
 * Centralizes environment variable validation and configuration
 */

const { logWarn, logInfo } = require('../logger');

const requiredInProduction = [
  'JWT_SECRET',
  'MONGODB_URI',
];

const optionalWithWarnings = [
  'REDIS_URL',
  'OPENAI_API_KEY',
  'HF_API_KEY',
  'ALPHA_VANTAGE_API_KEY',
  'NVIDIA_API_KEY',
];

/**
 * Validate that required environment variables are set in production.
 * Logs warnings for optional variables that are missing.
 */
function validateEnvironment() {
  const isProduction = process.env.NODE_ENV === 'production';
  const missing = [];
  const warnings = [];

  for (const key of requiredInProduction) {
    if (!process.env[key] || process.env[key].startsWith('your-') || process.env[key].startsWith('YOUR_')) {
      missing.push(key);
    }
  }

  for (const key of optionalWithWarnings) {
    if (!process.env[key] || process.env[key].startsWith('your-') || process.env[key].startsWith('YOUR_')) {
      warnings.push(key);
    }
  }

  if (warnings.length > 0) {
    logWarn('Optional environment variables not configured', { variables: warnings });
    console.warn(`⚠️  Optional env vars not set: ${warnings.join(', ')}`);
  }

  if (isProduction && missing.length > 0) {
    const msg = `Missing required environment variables in production: ${missing.join(', ')}`;
    console.error(`❌ ${msg}`);
    throw new Error(msg);
  }

  if (missing.length > 0) {
    console.warn(`⚠️  Required env vars not set (non-production): ${missing.join(', ')}`);
  }

  return { missing, warnings };
}

/**
 * Build a typed configuration object from environment variables.
 */
function getConfig() {
  const isProduction = process.env.NODE_ENV === 'production';

  return {
    env: process.env.NODE_ENV || 'development',
    isProduction,

    server: {
      port: parseInt(process.env.PORT, 10) || 3000,
      host: process.env.HOST || '0.0.0.0',
    },

    database: {
      mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/dashboard',
      redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
    },

    auth: {
      jwtSecret: process.env.JWT_SECRET || 'dev-jwt-secret-do-not-use-in-production',
      jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
      bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS, 10) || 12,
    },

    security: {
      rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
      rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) || 100,
      allowedOrigins: process.env.ALLOWED_ORIGINS
        ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim())
        : ['http://localhost:3000'],
      corsCredentials: process.env.CORS_CREDENTIALS === 'true',
      maxRequestBodySize: process.env.MAX_REQUEST_BODY_SIZE || '10mb',
    },

    ai: {
      openaiApiKey: process.env.OPENAI_API_KEY,
      hfApiKey: process.env.HF_API_KEY,
      azureOpenaiApiKey: process.env.AZURE_OPENAI_API_KEY,
      azureOpenaiEndpoint: process.env.AZURE_OPENAI_ENDPOINT,
      awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID,
      awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      awsRegion: process.env.AWS_REGION || 'us-east-1',
      googleCloudProject: process.env.GOOGLE_CLOUD_PROJECT,
    },

    nvidia: {
      apiKey: process.env.NVIDIA_API_KEY,
      orgId: process.env.NVIDIA_ORG_ID,
      baseUrl: 'https://api.ngc.nvidia.com/v2',
    },

    financial: {
      alphaVantageApiKey: process.env.ALPHA_VANTAGE_API_KEY,
      plaidClientId: process.env.PLAID_CLIENT_ID,
      plaidSecret: process.env.PLAID_SECRET,
      plaidEnv: process.env.PLAID_ENV || 'sandbox',
    },

    monitoring: {
      logLevel: process.env.LOG_LEVEL || 'info',
      jaegerEndpoint: process.env.JAEGER_ENDPOINT,
      zipkinEndpoint: process.env.ZIPKIN_ENDPOINT,
    },

    gracefulShutdown: {
      timeoutMs: 30000,
    },
  };
}

module.exports = {
  validateEnvironment,
  getConfig,
};
