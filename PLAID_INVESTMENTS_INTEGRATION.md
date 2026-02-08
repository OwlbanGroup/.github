# Plaid Investments API Integration

This document provides comprehensive documentation for the Plaid Investments API integration implemented in the AI Dashboard application.

## Overview

The Investments product allows you to obtain holding, security, and transactions data for investment-type accounts in financial institutions within the United States and Canada. This data can be used for personal financial management tools and wealth management analysis.

## Features Implemented

### 1. Securities and Holdings Data
- Retrieve detailed security information (ticker, price, ISIN, CUSIP, etc.)
- Get user-specific holding data (shares, cost basis, market value)
- Automatic enrichment of holdings with security details

### 2. Investment Transactions
- Access up to 24 months of investment transaction history
- Support for multiple transaction types (buy, sell, dividend, etc.)
- Transaction categorization and summary statistics

### 3. Data Refresh
- On-demand data refresh capability (requires add-on access)
- Automatic overnight data updates by Plaid

### 4. Webhook Integration
- Real-time notifications for holdings updates
- Investment transaction change notifications
- Historical data readiness alerts

## Architecture

### Service Layer (`financial-services.js`)

#### PlaidService Class Extensions

The `PlaidService` class has been extended with the following Investments-specific methods:

```javascript
// Get investment holdings and securities
async getInvestmentHoldings(accessToken)

// Get investment transactions
async getInvestmentTransactions(accessToken, startDate, endDate, options = {})

// Refresh investment data on-demand
async refreshInvestments(accessToken)

// Create Link token for Investments product
async createInvestmentsLinkToken(userId, products = ['investments'])
```

#### FinancialDataManager Class Extensions

High-level wrapper methods with data processing:

```javascript
// Get investment holdings with enriched security details
async getInvestmentHoldings(accessToken)

// Get investment transactions with categorization and summary
async getInvestmentTransactions(accessToken, startDate, endDate, options = {})

// Refresh investment data
async refreshInvestmentData(accessToken)

// Create Investments Link token
async createInvestmentsLinkToken(userId, products = ['investments'])
```

### Data Models (`financial-models.js`)

Three new MongoDB schemas have been added:

#### 1. InvestmentSecurity
Stores security-level information:
- Security identifiers (ISIN, CUSIP, SEDOL)
- Security details (name, ticker, type)
- Pricing information
- Option contract details (for options)

#### 2. InvestmentHolding
Stores user-specific holding data:
- Account and user association
- Security reference
- Quantity and cost basis
- Market value and unrealized gains/losses

#### 3. InvestmentTransaction
Stores investment transaction history:
- Transaction identifiers
- Transaction type and subtype (40+ subtypes supported)
- Amount, price, quantity
- Fees and dates

### API Endpoints (`app.js`)

#### POST `/api/financial/investments/link-token`
Create a Link token for the Investments product.

**Request:**
```json
{
  "userId": "user123"
}
```

**Response:**
```json
{
  "linkToken": "link-sandbox-xxx..."
}
```

#### GET `/api/financial/investments/holdings`
Retrieve investment holdings and securities.

**Query Parameters:**
- `accessToken` (required): Plaid access token

**Response:**
```json
{
  "holdings": [
    {
      "accountId": "xxx",
      "securityId": "yyy",
      "quantity": 100,
      "institutionValue": 17550.00,
      "costBasis": 15000.00,
      "security": {
        "name": "Apple Inc.",
        "ticker": "AAPL",
        "type": "equity",
        "closePrice": 175.50
      }
    }
  ],
  "securities": [...],
  "accounts": [...],
  "totalValue": 125000.50,
  "timestamp": "2026-02-08T..."
}
```

#### GET `/api/financial/investments/transactions`
Retrieve investment transactions.

**Query Parameters:**
- `accessToken` (required): Plaid access token
- `startDate` (optional): Start date (YYYY-MM-DD), defaults to 24 months ago
- `endDate` (optional): End date (YYYY-MM-DD), defaults to today

**Response:**
```json
{
  "transactions": [
    {
      "investmentTransactionId": "xxx",
      "accountId": "yyy",
      "date": "2026-01-15",
      "name": "Buy Apple Inc.",
      "amount": 17550.00,
      "type": "buy",
      "subtype": "buy",
      "security": {
        "name": "Apple Inc.",
        "ticker": "AAPL",
        "type": "equity"
      }
    }
  ],
  "summary": {
    "totalTransactions": 45,
    "byType": {
      "buy": 20,
      "sell": 15,
      "dividend": 10
    },
    "totalCashImpact": -15000.00
  }
}
```

#### POST `/api/financial/investments/refresh`
Trigger on-demand refresh of investment data.

**Request:**
```json
{
  "accessToken": "access-sandbox-xxx..."
}
```

**Response:**
```json
{
  "status": "success",
  "message": "Investment data refresh initiated"
}
```

**Note:** This endpoint requires add-on access from Plaid. Contact your Plaid account manager to request access.

#### POST `/api/webhooks/plaid`
Webhook endpoint for Plaid notifications.

**Supported Webhook Types:**
- `HOLDINGS` / `DEFAULT_UPDATE`: Holdings data updated
- `INVESTMENTS_TRANSACTIONS` / `DEFAULT_UPDATE`: New transactions detected
- `ITEM` / `ERROR`: Item error occurred
- `ITEM` / `PENDING_EXPIRATION`: Access consent expiring
- `HISTORICAL_UPDATE`: Initial historical data ready

**Webhook Payload Example:**
```json
{
  "webhook_type": "HOLDINGS",
  "webhook_code": "DEFAULT_UPDATE",
  "item_id": "xxx",
  "error": null
}
```

## WebSocket Events

The application emits real-time WebSocket events for investment updates:

### `investments-holdings-update`
Emitted when holdings data is updated.

```javascript
{
  "itemId": "xxx",
  "timestamp": "2026-02-08T...",
  "message": "Holdings data has been updated"
}
```

### `investments-transactions-update`
Emitted when new transactions are detected.

```javascript
{
  "itemId": "xxx",
  "timestamp": "2026-02-08T...",
  "message": "New investment transactions detected"
}
```

### `investments-error`
Emitted when an item error occurs.

```javascript
{
  "itemId": "xxx",
  "error": {...},
  "timestamp": "2026-02-08T..."
}
```

### `investments-consent-expiring`
Emitted when access consent is about to expire.

```javascript
{
  "itemId": "xxx",
  "timestamp": "2026-02-08T..."
}
```

### `investments-historical-ready`
Emitted when initial historical data is ready.

```javascript
{
  "itemId": "xxx",
  "timestamp": "2026-02-08T..."
}
```

## Data Flow

### Typical Integration Flow

1. **User Authentication**
   - User logs in to the application
   - Application authenticates user via JWT

2. **Link Account**
   - Frontend requests Link token via `/api/financial/investments/link-token`
   - User completes Plaid Link flow
   - Frontend exchanges public token for access token

3. **Fetch Holdings**
   - Application calls `/api/financial/investments/holdings` with access token
   - Data is enriched with security details
   - Holdings displayed to user

4. **Fetch Transactions**
   - Application calls `/api/financial/investments/transactions` with date range
   - Transactions are categorized and summarized
   - Transaction history displayed to user

5. **Real-time Updates**
   - Plaid sends webhooks when data changes
   - Application processes webhooks and emits WebSocket events
   - Frontend receives real-time updates

## Security Best Practices

### 1. Access Token Storage
- Never store access tokens in frontend code or local storage
- Store access tokens securely in backend database with encryption
- Associate access tokens with user accounts

### 2. Webhook Security
- Verify webhook signatures (implementation pending)
- Use HTTPS for webhook endpoints in production
- Implement rate limiting on webhook endpoint

### 3. API Key Management
- Store Plaid credentials in environment variables
- Never commit API keys to version control
- Use different credentials for sandbox/development/production

## Environment Variables

Add the following to your `.env` file:

```bash
# Plaid Configuration
PLAID_CLIENT_ID=your_client_id
PLAID_SECRET=your_secret_key
PLAID_ENV=sandbox  # sandbox, development, or production
```

## Testing

### Sandbox Testing

Plaid provides a sandbox environment for testing:

1. Use the sandbox credentials in your environment variables
2. Set `PLAID_ENV=sandbox`
3. Use the custom user feature for realistic data
4. Provide real-world ticker symbols for realistic securities data

### Custom User Example

When using the custom Sandbox user, Plaid automatically populates securities with realistic data:

```javascript
// Example: Request Link token with Investments in products array
{
  "user": { "client_user_id": "user123" },
  "client_name": "AI Dashboard",
  "products": ["investments"],  // Must be in products array for custom user
  "country_codes": ["US"],
  "language": "en"
}
```

## Institution Coverage

- **Default Coverage:** 2,400+ institutions in US and Canada
- **Special Access:** Fidelity Investments (requires account manager approval)

## Pricing Considerations

- **Billing Model:** Subscription-based for Investments product
- **Refresh Add-on:** Per-request flat fee for `/investments/refresh` endpoint
- Contact Plaid Sales or submit product access request for exact pricing

## Known Limitations

### 1. Initialization Behavior
- Investments operates synchronously by default
- Initial data fetch may take 1-2 minutes
- Asynchronous mode available with `async_update=true` parameter

### 2. Data Freshness
- Plaid checks for updates overnight after market hours
- On-demand refresh requires add-on access

### 3. Transaction History
- Maximum 24 months of historical data available
- Different schema from Transactions product

### 4. Investment Types
- Only investment-type accounts supported
- Use Transactions product for other account types

## Troubleshooting

### Common Issues

#### 1. "Access token required" Error
**Solution:** Ensure access token is included in request query/body.

#### 2. "Failed to fetch investment holdings"
**Possible Causes:**
- Invalid or expired access token
- Item requires re-authentication
- Network connectivity issues

**Solution:** Check access token validity and item status.

#### 3. Webhook Not Received
**Possible Causes:**
- Webhook URL not configured in Plaid Dashboard
- Firewall blocking incoming requests
- Incorrect webhook endpoint URL

**Solution:** Verify webhook configuration in Plaid Dashboard.

#### 4. Empty Holdings/Transactions
**Possible Causes:**
- Account has no investment holdings
- Data not yet synchronized
- Using wrong account type

**Solution:** Verify account type and wait for initial sync.

## Migration Path

If you're adding Investments to an existing Item:

1. Call `/investments/holdings/get` or `/investments/transactions/get`
2. Optionally use `async_update=true` for asynchronous behavior
3. Listen for `HISTORICAL_UPDATE` webhook
4. Fetch data once webhook is received

## Production Checklist

- [ ] Configure production Plaid credentials
- [ ] Set up webhook URL in Plaid Dashboard
- [ ] Implement webhook signature verification
- [ ] Set up SSL/TLS for webhook endpoint
- [ ] Implement proper access token storage and encryption
- [ ] Add monitoring and alerting for API errors
- [ ] Test with real financial institutions
- [ ] Review and comply with financial data regulations
- [ ] Implement data retention policies
- [ ] Set up backup and disaster recovery

## Additional Resources

- [Plaid Investments Documentation](https://plaid.com/docs/investments/)
- [Plaid API Reference](https://plaid.com/docs/api/)
- [Plaid Link Integration Guide](https://plaid.com/docs/link/)
- [Plaid Webhooks Guide](https://plaid.com/docs/api/webhooks/)

## Support

For issues or questions:
- Plaid Support: https://dashboard.plaid.com/support
- Plaid Community: https://community.plaid.com/
- Internal Documentation: See API.md for general API documentation

## Version History

- **v1.0.0** (2026-02-08): Initial Plaid Investments integration
  - Securities and holdings retrieval
  - Investment transactions support
  - Webhook handlers for real-time updates
  - MongoDB schemas for data persistence
  - Comprehensive API endpoints
