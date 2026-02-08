/**
 * Production Configuration Module
 * Centralized configuration for production deployment settings
 */

'use strict';

const productionConfig = Object.freeze({
  cors: {
    allowedOrigins: (process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:3000')
      .split(',')
      .map(origin => origin.trim()),
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-API-Version',
      'X-Request-ID',
      'X-Requested-With',
      'Accept',
      'Origin'
    ],
    exposedHeaders: [
      'X-Request-ID',
      'X-RateLimit-Limit',
      'X-RateLimit-Remaining',
      'X-RateLimit-Reset',
      'X-API-Deprecated',
      'X-API-Latest-Version'
    ],
    credentials: true,
    maxAge: 86400 // 24 hours preflight cache
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW || '15', 10) * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many requests, please try again later',
      retryAfter: 'See Retry-After header'
    }
  },

  compression: {
    level: 6,
    threshold: 1024, // Only compress responses > 1KB
    filter: (req, res) => {
      if (req.headers['x-no-compression']) return false;
      const compression = require('compression');
      return compression.filter(req, res);
    }
  },

  security: {
    trustProxy: process.env.TRUST_PROXY === 'true' || process.env.NODE_ENV === 'production',
    bodyLimit: process.env.BODY_LIMIT || '10mb',
    parameterLimit: 50
  },

  gracefulShutdown: {
    timeoutMs: parseInt(process.env.SHUTDOWN_TIMEOUT || '30000', 10),
    signals: ['SIGTERM', 'SIGINT']
  },

  server: {
    port: parseInt(process.env.PORT || '3000', 10),
    env: process.env.NODE_ENV || 'development'
  }
});

module.exports = productionConfig;
