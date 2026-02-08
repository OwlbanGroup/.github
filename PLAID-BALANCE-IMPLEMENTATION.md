# Plaid Balance Integration - Implementation Summary

## Overview

This document describes the implementation of Plaid Balance integration following the official Plaid documentation. The implementation supports both integration approaches:
1. **Signal Evaluate** (`/signal/evaluate`) - Recommended for ACH transaction risk evaluation
2. **Accounts Balance Get** (`/accounts/balance/get`) - For non-ACH use cases

## Key Implementation Details

### Products Configuration

**IMPORTANT:** For Plaid Balance integration, you must use `signal` and `auth` products. Do **NOT** include `balance` in the products array.

```javascript
// Correct configuration for Balance
products: ['signal', 'auth']

// Incorrect - Do NOT do this
products: ['balance']  // ❌ Wrong!
```

### Architecture

The implementation consists of three main components:

1. **PlaidService** (`financial-services.js`)
   - Core service handling Plaid API communication
   - Methods for Link token creation, Signal evaluation, balance retrieval
   - Support for reporting decisions and returns

2. **API Endpoints** (`app.js`)
   - RESTful endpoints for client integration
   - Authentication and input validation
   - Response formatting and error handling

3. **Configuration** (`financial-config.js`)
   - Environment settings
   - Rate limiting
   - Risk thresholds

## Implementation Files Modified

### 1. financial-services.js

Added the following methods to `PlaidService`:

#### `createLinkTokenForBalance(userId, options)`
Creates a Link token specifically for Balance integration with Signal and Auth products.

```javascript
await plaidService.createLinkTokenForBalance('user_123', {
  redirectUri: 'https://app.com/callback',
  webhook: 'https://app.com/webhook'
});
```

#### `evaluateSignal(accessToken, accountId, amount, options)`
Evaluates a proposed ACH transaction and returns balance + risk scores.

```javascript
await plaidService.evaluateSignal(
  accessToken,
  'account_123',
  500.00,
  {
    userPresent: true,
    isRecurring: false
  }
);
```

#### `getAccountsBalance(accessToken, accountIds)`
Gets real-time balance data for accounts (non-ACH use cases).

```javascript
await plaidService.getAccountsBalance(accessToken, ['account_123']);
```

#### `reportSignalDecision(accessToken, clientTransactionId, initiated, daysUntilInitiated)`
Reports transaction decisions back to Plaid.

#### `reportSignalReturn(accessToken, clientTransactionId, returnCode)`
Reports ACH returns to improve Signal accuracy.

### 2. app.js

Added the following API endpoints:

#### `POST /api/financial/banking/link-token/balance`
Creates a Link token for Balance integration.

**Request:**
```json
{
  "userId": "user_123",
  "redirectUri": "https://app.com/callback",
  "webhook": "https://app.com/webhook"
}
```

#### `POST /api/financial/banking/signal/evaluate`
Evaluates ACH transaction with real-time balance and risk assessment.

**Request:**
```json
{
  "accessToken": "access-sandbox-...",
  "accountId": "account_123",
  "amount": 500.00,
  "userPresent": true,
  "isRecurring": false
}
```

**Response:**
```json
{
  "requestId": "req_abc",
  "scores": {
    "customer_initiated_return_risk": 0.15
  },
  "balance": {
    "current": 2500.50,
    "available": 2300.00,
    "iso_currency_code": "USD"
  },
  "riskAssessment": {
    "riskLevel": "low",
    "recommendation": "approve"
  }
}
```

#### `POST /api/financial/banking/balance/get`
Gets real-time balance for non-ACH use cases.

#### `POST /api/financial/banking/signal/decision/report`
Reports transaction decision.

#### `POST /api/financial/banking/signal/return/report`
Reports ACH returns.

### 3. financial-config.js

Added Balance-specific configuration:

```javascript
plaid: {
  balance: {
    products: ['signal', 'auth'],
    timeout: 15000, // 15s for higher latency
    defaultAccountFilters: {
      depository: {
        account_subtypes: ['checking', 'savings']
      }
    },
    riskThresholds: {
      low: 0.2,
      medium: 0.5,
      high: 0.7
    }
  }
}
```

## Integration Flow

### For ACH Transaction Risk Evaluation (Recommended)

1. **Create Link Token**
   ```
   POST /api/financial/banking/link-token/balance
   ```

2. **Initialize Plaid Link** (client-side)
   - Use Link token to launch Plaid Link UI
   - User connects their bank account

3. **Exchange Public Token**
   ```
   POST /api/financial/banking/exchange-token
   ```

4. **Evaluate Transaction**
   ```
   POST /api/financial/banking/signal/evaluate
   ```
   - Returns balance + risk scores
   - Use risk scores to make approval decision

5. **Report Decision**
   ```
   POST /api/financial/banking/signal/decision/report
   ```

6. **Report Returns** (if ACH returns occur)
   ```
   POST /api/financial/banking/signal/return/report
   ```

### For Non-ACH Use Cases

Follow steps 1-3 above, then use:

4. **Get Balance**
   ```
   POST /api/financial/banking/balance/get
   ```

## Risk Assessment Logic

The implementation includes helper functions for risk assessment:

- **Risk Levels:**
  - `low`: customer_initiated_return_risk < 0.2
  - `medium`: 0.2 ≤ risk < 0.5
  - `high`: risk ≥ 0.5

- **Recommendations:**
  - `approve`: risk < 0.2
  - `review`: 0.2 ≤ risk < 0.5
  - `decline`: risk ≥ 0.5

These thresholds are configurable in `financial-config.js`.

## Environment Variables

Add to `.env`:

```bash
PLAID_CLIENT_ID=your-plaid-client-id
PLAID_SECRET=your-plaid-secret
PLAID_ENV=sandbox  # sandbox, development, or production
```

## Important Notes

1. **Latency:** Balance has higher latency (p50 ~3s, p95 ~11s) compared to other Plaid endpoints
2. **Products:** Use `signal` and `auth` - NOT `balance`
3. **Pricing:** Billed per successful API call to `/signal/evaluate` or `/accounts/balance/get`
4. **Signal Rules:** Consider upgrading to Signal Rules in the Plaid Dashboard for easier business logic customization
5. **Account Filters:** Configure Link to enable one account selection for better UX

## Testing

Use Plaid Sandbox environment for testing:
- Set `PLAID_ENV=sandbox`
- Use Plaid-provided test credentials
- Test various balance scenarios

## Migration from Legacy Balance

If migrating from `/accounts/balance/get` to `/signal/evaluate`:

1. Update Link token creation to use Signal and Auth products
2. Replace balance API calls with Signal evaluate calls
3. Implement decision and return reporting
4. Configure Signal Rules in Dashboard (optional)

## API Documentation

Full API documentation for all Balance endpoints is available in `API.md`.

## References

- [Plaid Balance Documentation](https://plaid.com/docs/balance/)
- [Signal Evaluate API](https://plaid.com/docs/api/products/signal/#signalevaluate)
- [Accounts Balance Get API](https://plaid.com/docs/api/products/balance/#accountsbalanceget)
- [Signal Rules](https://plaid.com/docs/signal/rules/)

## Support

For issues or questions:
- Check Plaid documentation
- Review error messages in API responses
- Verify environment configuration
- Contact Plaid support or your account manager
