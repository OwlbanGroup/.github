const semver = require('semver');

const productionConfig = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: process.env.PORT || 3000,

  // Database
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/dashboard',
    options: {
      maxPoolSize: 10,
      minPoolSize: 5,
      socketTimeoutMS: 45000,
      serverSelectionTimeoutMS: 5000,
      family: 4
    }
  },

  // Redis
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
    db: process.env.REDIS_DB || 0,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 3
  },

  // Security
  security: {
    jwtSecret: process.env.JWT_SECRET || 'change-me-in-production',
    jwtExpiresIn: '1h',
    bcryptRounds: 12,
    sessionSecret: process.env.SESSION_SECRET || 'change-me-in-production'
  },

  // CORS
  cors: {
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : ['http://localhost:3000'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Version'],
    exposedHeaders: ['X-Total-Count', 'X-Page-Count'],
    maxAge: 600
  },

  // Rate limiting
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: false,
    skipFailedRequests: false
  },

  // Compression
  compression: {
    level: 6,
    threshold: 1024,
    filter: (req, res) => {
      if (req.headers['x-no-compression']) {
        return false;
      }
      return true;
    }
  },

  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: 'json',
    colorize: false,
    timestamp: true
  },

  // Health check
  healthCheck: {
    path: '/health',
    interval: 30000
  },

  // Metrics
  metrics: {
    enabled: true,
    path: '/metrics',
    collectDefaultMetrics: true,
    timeout: 10000
  },

  // Graceful shutdown
  shutdown: {
    timeout: 30000,
    signals: ['SIGTERM', 'SIGINT']
  },

  // Version validation
  versions: {
    node: '>=18.0.0',
    npm: '>=9.0.0'
  },

  // Validate environment
  validate() {
    const errors = [];

    // Check Node.js version
    if (!semver.satisfies(process.version, this.versions.node)) {
      errors.push(`Node.js version ${process.version} does not satisfy requirement ${this.versions.node}`);
    }

    // Check critical environment variables in production
    if (this.nodeEnv === 'production') {
      if (this.security.jwtSecret === 'change-me-in-production') {
        errors.push('JWT_SECRET must be set in production');
      }
      if (this.security.sessionSecret === 'change-me-in-production') {
        errors.push('SESSION_SECRET must be set in production');
      }
      if (!process.env.MONGODB_URI) {
        errors.push('MONGODB_URI must be set in production');
      }
    }

    if (errors.length > 0) {
      throw new Error(`Configuration validation failed:\n${errors.join('\n')}`);
    }

    return true;
  },

  // Get configuration based on environment
  getConfig() {
    return {
      ...this,
      isProduction: this.nodeEnv === 'production',
      isDevelopment: this.nodeEnv === 'development',
      isTest: this.nodeEnv === 'test'
    };
  }
};

module.exports = productionConfig;
