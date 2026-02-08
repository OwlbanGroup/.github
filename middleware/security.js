/**
 * Production Security Middleware
 * Provides CORS, request sanitization, request IDs, and additional hardening
 */

const cors = require('cors');
const hpp = require('hpp');
const mongoSanitize = require('express-mongo-sanitize');
const crypto = require('crypto');

/**
 * Configure CORS middleware with environment-based allowed origins.
 */
function configureCors(allowedOrigins = [], credentials = false) {
  return cors({
    origin: function (origin, callback) {
      // Allow requests with no origin (server-to-server, curl, mobile apps)
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-API-Version',
      'X-Request-ID',
    ],
    exposedHeaders: [
      'X-Request-ID',
      'X-RateLimit-Limit',
      'X-RateLimit-Remaining',
      'X-RateLimit-Reset',
      'X-API-Deprecated',
      'X-API-Latest-Version',
    ],
    maxAge: 86400, // 24 hours preflight cache
  });
}

/**
 * Attach a unique request ID to every incoming request for tracing.
 */
function requestIdMiddleware(req, res, next) {
  const requestId = req.headers['x-request-id'] || crypto.randomUUID();
  req.id = requestId;
  res.setHeader('X-Request-ID', requestId);
  next();
}

/**
 * HTTP Parameter Pollution protection.
 */
function hppProtection() {
  return hpp({
    whitelist: [
      'symbols',
      'categories',
      'version',
    ],
  });
}

/**
 * MongoDB query injection sanitization.
 */
function mongoSanitization() {
  return mongoSanitize({
    replaceWith: '_',
    onSanitize: ({ req, key }) => {
      console.warn(`Sanitized key "${key}" in request from ${req.ip}`);
    },
  });
}

/**
 * Additional security headers beyond what Helmet provides.
 */
function additionalSecurityHeaders(req, res, next) {
  // Prevent browsers from MIME-sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Prevent clickjacking
  res.setHeader('X-Frame-Options', 'DENY');
  // Enable XSS filter in older browsers
  res.setHeader('X-XSS-Protection', '1; mode=block');
  // Restrict permissions
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // Referrer policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
}

module.exports = {
  configureCors,
  requestIdMiddleware,
  hppProtection,
  mongoSanitization,
  additionalSecurityHeaders,
};
