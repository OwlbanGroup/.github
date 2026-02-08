/**
 * Simple logger utility for the application
 */

const winston = require('winston');
const path = require('path');
const fs = require('fs');

// Ensure logs directory exists
const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'ai-dashboard' },
  transports: [
    new winston.transports.File({ filename: path.join(logsDir, 'error.log'), level: 'error' }),
    new winston.transports.File({ filename: path.join(logsDir, 'combined.log') }),
  ],
});

// If we're not in production then log to the console with a simple format
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }));
}

// Log error utility function
const logError = (error, req = null, context = 'Unknown') => {
  const errorInfo = {
    context,
    message: error && error.message ? error.message : String(error),
    stack: error && error.stack ? error.stack : undefined,
    timestamp: new Date().toISOString()
  };

  if (req) {
    errorInfo.method = req.method;
    errorInfo.url = req.originalUrl;
    errorInfo.ip = req.ip;
  }

  logger.error('Error occurred', errorInfo);
};

// Log info utility function
const logInfo = (message, meta = {}) => {
  logger.info(message, meta);
};

// Log warning utility function
const logWarn = (message, meta = {}) => {
  logger.warn(message, meta);
};

// Log debug utility function
const logDebug = (message, meta = {}) => {
  logger.debug(message, meta);
};

module.exports = {
  logger,
  logError,
  logInfo,
  logWarn,
  logDebug
};
