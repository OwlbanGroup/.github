/**
 * Security Middleware
 * Provides additional security layers: HPP protection, request IDs, security headers
 */

'use strict';

const crypto = require('crypto');
const hpp = require('hpp');

/**
 * Adds a unique X-Request-ID header to every request for tracing
 */
const requestId = (req, res, next) => {
  const id = req.headers['x-request-id'] || crypto.randomUUID();
  req.id = id;
  res.setHeader('X-Request-ID', id);
  next();
};

/**
 * Additional security headers beyond what helmet provides
 */
const securityHeaders = (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Download-Options', 'noopen');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  if (process.env.NODE_ENV === 'production') {
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains; preload'
    );
  }

  // Remove server identification
  res.removeHeader('X-Powered-By');

  next();
};

/**
 * HTTP Parameter Pollution protection with sensible whitelist
 */
const hppProtection = hpp({
  whitelist: [
    'symbols',
    'categories',
    'fields',
    'sort',
    'filter',
    'source'
  ]
});

module.exports = {
  requestId,
  securityHeaders,
  hppProtection
};
