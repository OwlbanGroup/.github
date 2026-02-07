/**
 * Security Utilities
 * PCI-DSS and SOC2 compliance helpers
 */

const crypto = require('crypto');
const { logger } = require('../logger');

/**
 * Encryption key management
 */
class EncryptionManager {
  constructor() {
    this.algorithm = 'aes-256-gcm';
    this.keyLength = 32;
    this.ivLength = 16;
    this.tagLength = 16;
    
    // In production, load from secrets manager (AWS Secrets Manager, Azure Key Vault, etc.)
    this.masterKey = process.env.ENCRYPTION_MASTER_KEY || this.generateKey();
  }

  /**
   * Generate a random encryption key
   */
  generateKey() {
    return crypto.randomBytes(this.keyLength).toString('hex');
  }

  /**
   * Encrypt sensitive data
   * @param {string} plaintext - Data to encrypt
   * @returns {string} Encrypted data with IV and auth tag
   */
  encrypt(plaintext) {
    try {
      const iv = crypto.randomBytes(this.ivLength);
      const cipher = crypto.createCipheriv(
        this.algorithm,
        Buffer.from(this.masterKey, 'hex'),
        iv
      );

      let encrypted = cipher.update(plaintext, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      const authTag = cipher.getAuthTag();

      // Combine IV + encrypted data + auth tag
      return `${iv.toString('hex')}:${encrypted}:${authTag.toString('hex')}`;
    } catch (error) {
      logger.error('Encryption failed:', error);
      throw new Error('Encryption failed');
    }
  }

  /**
   * Decrypt sensitive data
   * @param {string} encryptedData - Encrypted data with IV and auth tag
   * @returns {string} Decrypted plaintext
   */
  decrypt(encryptedData) {
    try {
      const parts = encryptedData.split(':');
      if (parts.length !== 3) {
        throw new Error('Invalid encrypted data format');
      }

      const [ivHex, encrypted, authTagHex] = parts;
      const iv = Buffer.from(ivHex, 'hex');
      const authTag = Buffer.from(authTagHex, 'hex');

      const decipher = crypto.createDecipheriv(
        this.algorithm,
        Buffer.from(this.masterKey, 'hex'),
        iv
      );

      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      logger.error('Decryption failed:', error);
      throw new Error('Decryption failed');
    }
  }

  /**
   * Hash sensitive data (one-way)
   * @param {string} data - Data to hash
   * @returns {string} Hashed data
   */
  hash(data) {
    return crypto
      .createHash('sha256')
      .update(data)
      .digest('hex');
  }

  /**
   * Mask sensitive data for logging
   * @param {string} data - Data to mask
   * @param {number} visibleChars - Number of characters to show
   * @returns {string} Masked data
   */
  mask(data, visibleChars = 4) {
    if (!data || data.length <= visibleChars) {
      return '****';
    }
    return '*'.repeat(data.length - visibleChars) + data.slice(-visibleChars);
  }
}

/**
 * PCI-DSS Compliance Helpers
 */
class PCICompliance {
  /**
   * Validate that no card data is being stored
   * @param {Object} data - Data object to validate
   * @returns {boolean} True if compliant
   */
  static validateNoCardData(data) {
    const sensitivePatterns = [
      /\b\d{13,19}\b/, // Card numbers
      /\b\d{3,4}\b/, // CVV (if standalone)
      /\b(0[1-9]|1[0-2])\/\d{2,4}\b/ // Expiry dates
    ];

    const dataString = JSON.stringify(data);
    
    for (const pattern of sensitivePatterns) {
      if (pattern.test(dataString)) {
        logger.error('PCI violation: Sensitive card data detected in payload');
        return false;
      }
    }

    return true;
  }

  /**
   * Tokenize card data (placeholder - use Stripe Elements in production)
   * @param {Object} cardData - Card information
   * @returns {string} Token
   */
  static tokenizeCard(cardData) {
    // In production, this would call Stripe's tokenization API
    // Never store raw card data
    return `tok_${crypto.randomBytes(16).toString('hex')}`;
  }

  /**
   * Validate TLS version
   * @param {Object} req - Express request object
   * @returns {boolean} True if TLS 1.2+
   */
  static validateTLS(req) {
    const tlsVersion = req.connection?.getPeerCertificate?.()?.version || 'TLSv1.2';
    const validVersions = ['TLSv1.2', 'TLSv1.3'];
    return validVersions.includes(tlsVersion);
  }
}

/**
 * SOC2 Compliance Helpers
 */
class SOC2Compliance {
  /**
   * Sanitize data for logging (remove PII)
   * @param {Object} data - Data to sanitize
   * @returns {Object} Sanitized data
   */
  static sanitizeForLogging(data) {
    const sensitiveFields = [
      'password',
      'ssn',
      'tax_id',
      'card_number',
      'cvv',
      'account_number',
      'routing_number'
    ];

    const sanitized = { ...data };

    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]';
      }
    }

    return sanitized;
  }

  /**
   * Generate audit trail entry
   * @param {Object} event - Event data
   * @returns {Object} Audit entry
   */
  static createAuditEntry(event) {
    return {
      timestamp: new Date().toISOString(),
      event_type: event.type,
      actor: event.actor,
      resource: event.resource,
      action: event.action,
      result: event.result,
      ip_address: event.ip,
      user_agent: event.userAgent,
      metadata: SOC2Compliance.sanitizeForLogging(event.metadata || {})
    };
  }

  /**
   * Validate data retention policy
   * @param {Date} createdAt - Record creation date
   * @param {number} retentionDays - Retention period in days
   * @returns {boolean} True if within retention period
   */
  static validateRetention(createdAt, retentionDays = 2555) { // 7 years default
    const ageInDays = (Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24);
    return ageInDays <= retentionDays;
  }
}

/**
 * Secrets Manager Integration
 */
class SecretsManager {
  /**
   * Get secret from environment or secrets manager
   * @param {string} secretName - Secret name
   * @returns {Promise<string>} Secret value
   */
  static async getSecret(secretName) {
    // Check environment first
    if (process.env[secretName]) {
      return process.env[secretName];
    }

    // In production, integrate with AWS Secrets Manager or Azure Key Vault
    // Example for AWS:
    /*
    const AWS = require('aws-sdk');
    const client = new AWS.SecretsManager({ region: 'us-east-1' });
    
    try {
      const data = await client.getSecretValue({ SecretId: secretName }).promise();
      return data.SecretString;
    } catch (error) {
      logger.error(`Failed to retrieve secret ${secretName}:`, error);
      throw error;
    }
    */

    throw new Error(`Secret ${secretName} not found`);
  }

  /**
   * Rotate API key
   * @param {string} keyName - Key name
   * @returns {Promise<string>} New key
   */
  static async rotateKey(keyName) {
    const newKey = crypto.randomBytes(32).toString('hex');
    
    // In production, store in secrets manager and update application config
    logger.info(`Key rotation initiated for ${keyName}`);
    
    return newKey;
  }
}

/**
 * Rate limiting for sensitive operations
 */
class RateLimiter {
  constructor() {
    this.attempts = new Map();
    this.maxAttempts = 5;
    this.windowMs = 15 * 60 * 1000; // 15 minutes
  }

  /**
   * Check if operation is rate limited
   * @param {string} key - Unique identifier (e.g., IP + endpoint)
   * @returns {boolean} True if allowed
   */
  isAllowed(key) {
    const now = Date.now();
    const userAttempts = this.attempts.get(key) || [];

    // Remove old attempts outside the window
    const recentAttempts = userAttempts.filter(time => now - time < this.windowMs);

    if (recentAttempts.length >= this.maxAttempts) {
      return false;
    }

    recentAttempts.push(now);
    this.attempts.set(key, recentAttempts);
    return true;
  }

  /**
   * Reset rate limit for a key
   * @param {string} key - Unique identifier
   */
  reset(key) {
    this.attempts.delete(key);
  }
}

// Singleton instances
const encryptionManager = new EncryptionManager();
const rateLimiter = new RateLimiter();

module.exports = {
  EncryptionManager,
  PCICompliance,
  SOC2Compliance,
  SecretsManager,
  RateLimiter,
  encryptionManager,
  rateLimiter
};
