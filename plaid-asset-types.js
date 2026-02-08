/**
 * @fileoverview TypeScript-style JSDoc type definitions for Plaid Assets API
 * These types are based on the Plaid API Reference for Assets
 * @see https://plaid.com/docs/assets/
 */

/**
 * @typedef {Object} AssetReportUser
 * @property {string|null} client_user_id - User identifier
 * @property {string|null} first_name - User's first name
 * @property {string|null} middle_name - User's middle name
 * @property {string|null} last_name - User's last name
 * @property {string|null} ssn - User's Social Security Number (last 4 digits)
 * @property {string|null} phone_number - User's phone number
 * @property {string|null} email - User's email address
 */

/**
 * @typedef {Object} AssetReportAddress
 * @property {Object} data - Address data
 * @property {string} data.city - City name
 * @property {string} data.country - Country code (e.g., 'US')
 * @property {string} data.postal_code - Postal/ZIP code
 * @property {string} data.region - State/Region code
 * @property {string} data.street - Street address
 * @property {boolean} primary - Whether this is the primary address
 */

/**
 * @typedef {Object} AssetReportEmail
 * @property {string} data - Email address
 * @property {boolean} primary - Whether this is the primary email
 * @property {string} type - Email type (e.g., 'primary', 'secondary')
 */

/**
 * @typedef {Object} AssetReportPhoneNumber
 * @property {string} data - Phone number
 * @property {boolean} primary - Whether this is the primary phone
 * @property {string} type - Phone type (e.g., 'home', 'work', 'mobile')
 */

/**
 * @typedef {Object} AssetReportOwner
 * @property {AssetReportAddress[]} addresses - Array of addresses
 * @property {AssetReportEmail[]} emails - Array of email addresses
 * @property {string[]} names - Array of owner names
 * @property {AssetReportPhoneNumber[]} phone_numbers - Array of phone numbers
 */

/**
 * @typedef {Object} AssetReportBalance
 * @property {number|null} available - Available balance
 * @property {number} current - Current balance
 * @property {string} iso_currency_code - ISO currency code (e.g., 'USD')
 * @property {number|null} limit - Credit limit (for credit accounts)
 * @property {string|null} unofficial_currency_code - Unofficial currency code if ISO not available
 */

/**
 * @typedef {Object} AssetReportHistoricalBalance
 * @property {number} current - Balance amount
 * @property {string} date - Date in YYYY-MM-DD format
 * @property {string} iso_currency_code - ISO currency code
 * @property {string|null} unofficial_currency_code - Unofficial currency code
 */

/**
 * @typedef {Object} AssetReportTransaction
 * @property {string} account_id - Account identifier
 * @property {number} amount - Transaction amount (positive for outflow, negative for inflow)
 * @property {string} date - Transaction date in YYYY-MM-DD format
 * @property {string} iso_currency_code - ISO currency code
 * @property {string} original_description - Original transaction description
 * @property {boolean} pending - Whether transaction is pending
 * @property {string} transaction_id - Unique transaction identifier
 * @property {string|null} unofficial_currency_code - Unofficial currency code
 * @property {string} [category]? - Transaction category (if insights enabled)
 * @property {string} [merchant_name]? - Merchant name (if insights enabled)
 * @property {Object} [location]? - Transaction location (if insights enabled)
 */

/**
 * @typedef {Object} AssetReportAccount
 * @property {string} account_id - Unique account identifier
 * @property {AssetReportBalance} balances - Account balance information
 * @property {number} days_available - Number of days of transactions available
 * @property {AssetReportHistoricalBalance[]} historical_balances - Historical balance data
 * @property {string} mask - Last 2-4 characters of account number
 * @property {string} name - Account name
 * @property {string|null} official_name - Official account name from institution
 * @property {AssetReportOwner[]} owners - Account owner information
 * @property {string|null} ownership_type - Ownership type (e.g., 'individual', 'joint')
 * @property {string} subtype - Account subtype (e.g., 'checking', 'savings', 'credit card')
 * @property {AssetReportTransaction[]} transactions - Array of transactions
 * @property {string} type - Account type (e.g., 'depository', 'credit', 'investment')
 */

/**
 * @typedef {Object} AssetReportItem
 * @property {AssetReportAccount[]} accounts - Array of accounts for this item
 * @property {string} date_last_updated - ISO 8601 timestamp of last update
 * @property {string} institution_id - Institution identifier
 * @property {string} institution_name - Institution name
 * @property {string} item_id - Unique item identifier
 */

/**
 * @typedef {Object} AssetReport
 * @property {string} asset_report_id - Unique asset report identifier
 * @property {string|null} client_report_id - Client-provided report identifier
 * @property {string} date_generated - ISO 8601 timestamp of report generation
 * @property {number} days_requested - Number of days of transaction history requested
 * @property {AssetReportItem[]} items - Array of items included in the report
 * @property {AssetReportUser} user - User information
 */

/**
 * @typedef {Object} AssetReportWarning
 * @property {string} warning_type - Type of warning
 * @property {string} warning_code - Warning code
 * @property {Object} cause - Information about the cause of the warning
 */

/**
 * @typedef {Object} AssetReportGetResponse
 * @property {AssetReport} report - The Asset Report data
 * @property {AssetReportWarning[]} warnings - Array of warnings (if any)
 * @property {string} request_id - Unique request identifier
 */

/**
 * @typedef {Object} AssetReportCreateOptions
 * @property {string} [client_report_id] - Client-provided identifier for the report
 * @property {string} [webhook] - Webhook URL for notifications
 * @property {AssetReportUser} [user] - User information to include in the report
 * @property {string[]} [add_ons] - Array of add-ons (e.g., ['fast_assets'])
 */

/**
 * @typedef {Object} AssetReportCreateResponse
 * @property {string} asset_report_token - Token for accessing the asset report
 * @property {string} asset_report_id - Unique asset report identifier
 * @property {string} request_id - Unique request identifier
 */

/**
 * @typedef {Object} AssetReportRefreshResponse
 * @property {string} asset_report_token - New token for the refreshed report
 * @property {string} asset_report_id - Asset report identifier
 * @property {string} request_id - Unique request identifier
 */

/**
 * @typedef {Object} AssetReportAuditCopyCreateResponse
 * @property {string} audit_copy_token - Token for accessing the audit copy
 * @property {string} request_id - Unique request identifier
 */

/**
 * @typedef {Object} AssetReportRemoveResponse
 * @property {boolean} removed - Whether the report was successfully removed
 * @property {string} request_id - Unique request identifier
 */

/**
 * @typedef {Object} AssetReportFilterResponse
 * @property {string} asset_report_token - New token for the filtered report
 * @property {string} asset_report_id - Asset report identifier
 * @property {string} request_id - Unique request identifier
 */

/**
 * @typedef {Object} PlaidWebhookAssets
 * @property {string} webhook_type - Always 'ASSETS'
 * @property {string} webhook_code - Webhook code (e.g., 'PRODUCT_READY', 'ERROR')
 * @property {string} asset_report_id - Asset report identifier
 * @property {string} [asset_report_token] - Asset report token (for PRODUCT_READY)
 * @property {Object} [error] - Error details (for ERROR webhook)
 * @property {string} [error.error_type] - Error type
 * @property {string} [error.error_code] - Error code
 * @property {string} [error.error_message] - Error message
 * @property {string} [error.display_message] - User-friendly error message
 */

/**
 * @typedef {Object} PlaidError
 * @property {string} error_type - Error type (e.g., 'INVALID_REQUEST', 'API_ERROR')
 * @property {string} error_code - Specific error code (e.g., 'PRODUCT_NOT_READY')
 * @property {string} error_message - Developer-friendly error message
 * @property {string} [display_message] - User-friendly error message
 * @property {string} [request_id] - Request ID for debugging
 * @property {Object} [causes] - Additional error details
 */

module.exports = {
  // Export empty object - these are type definitions only for JSDoc
  // They provide IntelliSense and documentation in IDEs
};
