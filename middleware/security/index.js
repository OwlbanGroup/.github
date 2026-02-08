const helmet = require('helmet');
const hpp = require('hpp');
const validator = require('validator');

/**
 * Security middleware bundle
 */
class SecurityMiddleware {
  constructor(options = {}) {
    this.options = {
      enableHelmet: options.enableHelmet !== false,
      enableHpp: options.enableHpp !== false,
      enableXssProtection: options.enableXssProtection !== false,
      helmetOptions: options.helmetOptions || {},
      ...options
    };
  }

  /**
   * Get helmet middleware with secure defaults
   */
  getHelmet() {
    if (!this.options.enableHelmet) {
      return (req, res, next) => next();
    }

    return helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"]
        }
      },
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true
      },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      noSniff: true,
      xssFilter: true,
      hidePoweredBy: true,
      frameguard: { action: 'deny' },
      ...this.options.helmetOptions
    });
  }

  /**
   * Get HPP (HTTP Parameter Pollution) middleware
   */
  getHpp() {
    if (!this.options.enableHpp) {
      return (req, res, next) => next();
    }

    return hpp({
      whitelist: ['sort', 'filter', 'page', 'limit']
    });
  }

  /**
   * Input sanitization middleware
   */
  sanitizeInputs() {
    if (!this.options.enableXssProtection) {
      return (req, res, next) => next();
    }

    return (req, res, next) => {
      // Sanitize body
      if (req.body && typeof req.body === 'object') {
        req.body = this._sanitizeObject(req.body);
      }

      // Sanitize query params
      if (req.query && typeof req.query === 'object') {
        req.query = this._sanitizeObject(req.query);
      }

      // Sanitize params
      if (req.params && typeof req.params === 'object') {
        req.params = this._sanitizeObject(req.params);
      }

      next();
    };
  }

  /**
   * Recursively sanitize object properties
   */
  _sanitizeObject(obj) {
    const sanitized = {};

    for (const [key, value] of Object.entries(obj)) {
      if (typeof value === 'string') {
        sanitized[key] = validator.escape(value);
      } else if (Array.isArray(value)) {
        sanitized[key] = value.map(item =>
          typeof item === 'string' ? validator.escape(item) : item
        );
      } else if (value !== null && typeof value === 'object') {
        sanitized[key] = this._sanitizeObject(value);
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  /**
   * Additional security headers middleware
   */
  additionalHeaders() {
    return (req, res, next) => {
      // Remove potentially dangerous headers
      res.removeHeader('X-Powered-By');
      res.removeHeader('Server');

      // Add custom security headers
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('X-XSS-Protection', '1; mode=block');
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');

      next();
    };
  }

  /**
   * Apply all security middleware
   */
  applyAll(app) {
    app.use(this.getHelmet());
    app.use(this.getHpp());
    app.use(this.sanitizeInputs());
    app.use(this.additionalHeaders());
  }
}

module.exports = SecurityMiddleware;
