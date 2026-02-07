# Plaid Signal Transaction Scores and Balance API Integration

This document provides comprehensive information about the Plaid Signal Transaction Scores and Balance endpoints implemented in the AI Dashboard.

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Endpoints](#endpoints)
- [Authentication](#authentication)
- [Usage Examples](#usage-examples)
- [Error Handling](#error-handling)
- [Testing](#testing)
- [Configuration](#configuration)

## Overview

The Plaid Signal Transaction Scores and Balance products help assess ACH transaction risk and retrieve real-time account balance information. This integration provides:

- **Signal Transaction Scores**: ML-powered risk assessment for ACH transactions
- **Balance**: Real-time account balance data with forced refresh
- **Signal Rules**: No-code transaction business logic configuration

## Features

### Signal Transaction Scores

1. **Transaction Evaluation** (`/signal/evaluate`)
   - Evaluate planned ACH transactions for return risk
   - Get risk scores for customer-initiated and bank-initiated returns
   - Access 80+ core attributes for risk assessment
   - Support for custom rulesets

2. **Decision Reporting** (`/signal/decision/report`)
   - Report whether transactions were initiated
   - Improve model accuracy with feedback
   - Track transaction outcomes

3. **Return Reporting** (`/signal/return/report`)
   - Report ACH returns with return codes
   - Help tune risk models
   - Track return patterns

4. **Signal Preparation** (`/signal/prepare`)
   - Opt-in Items to Signal data collection
   - Improve initial score accuracy

### Balance

1. **Real-Time Balance** (`/accounts/balance/get`)
   - Force-refresh account balances
   - Get current and available balances
   - Support for multiple accounts
   - Timestamp tracking

## Endpoints

### 1. Evaluate ACH Transaction

**Endpoint:** `POST /api/plaid/signal/evaluate`

**Description:** Evaluate a planned ACH transaction for return risk.

**Required Fields:**
- `access_token` (string): Plaid access token
- `account_id` (string): Account ID for the funding source
- `client_transaction_id` (string): Unique transaction ID (max 36 chars)
- `amount` (number): Transaction amount in USD

**Optional Fields:**
- `client_user_id` (string): End user identifier
- `is_recurring` (boolean): Whether transaction is recurring
- `default_payment_method` (string): Payment method (SAME_DAY_ACH, STANDARD_ACH, MULTIPLE_PAYMENT_METHODS)
- `user` (object): User details (name, phone, email, address)
- `device` (object): Device details (ip_address, user_agent)
- `ruleset_key` (string): Ruleset to use for evaluation

**Response:**
```json
{
  "request_id": "mdqfuVxeoza6mhu",
  "scores": {
    "customer_initiated_return_risk": {
      "score": 9,
      "risk_tier": 1
    },
    "bank_initiated_return_risk": {
      "score": 82,
      "risk_tier": 7
    }
  },
  "core_attributes": {
    "available_balance": 2200,
    "current_balance": 2000
  },
  "ruleset": {
    "ruleset_key": "normal_risk",
    "result": "ACCEPT",
    "triggered_rule_details": {
      "internal_note": "Transaction approved"
    }
  },
  "warnings": []
}
```

### 2. Report Transaction Decision

**Endpoint:** `POST /api/plaid/signal/decision/report`

**Description:** Report whether you initiated an ACH transaction.

**Required Fields:**
- `client_transaction_id` (string): Transaction ID from evaluate call
- `initiated` (boolean): Whether transaction was initiated

**Optional Fields:**
- `days_funds_on_hold` (number): Days before funds available
- `decision_outcome` (string): APPROVE, REVIEW, REJECT, TAKE_OTHER_RISK_MEASURES, NOT_EVALUATED
- `payment_method` (string): Payment method used
- `amount_instantly_available` (number): Amount made available instantly

**Response:**
```json
{
  "request_id": "mdqfuVxeoza6mhu"
}
```

### 3. Report Transaction Return

**Endpoint:** `POST /api/plaid/signal/return/report`

**Description:** Report a return for an ACH transaction.

**Required Fields:**
- `client_transaction_id` (string): Transaction ID from evaluate call
- `return_code` (string): ACH return code (e.g., "R01")

**Optional Fields:**
- `returned_at` (string): ISO 8601 timestamp of return

**Response:**
```json
{
  "request_id": "mdqfuVxeoza6mhu"
}
```

### 4. Prepare Item for Signal

**Endpoint:** `POST /api/plaid/signal/prepare`

**Description:** Opt-in an Item to Signal Transaction Scores data collection.

**Required Fields:**
- `access_token` (string): Plaid access token

**Response:**
```json
{
  "request_id": "mdqfuVxeoza6mhu"
}
```

### 5. Get Real-Time Balance

**Endpoint:** `POST /api/plaid/accounts/balance/get`

**Description:** Retrieve real-time balance data with forced refresh.

**Required Fields:**
- `access_token` (string): Plaid access token

**Optional Fields:**
- `options` (object):
  - `account_ids` (array): Specific account IDs to retrieve
  - `min_last_updated_datetime` (string): Minimum acceptable balance timestamp

**Response:**
```json
{
  "accounts": [
    {
      "account_id": "3gE5gnRzNyfXpBK5wEEKcymJ5albGVUqg77gr",
      "balances": {
        "available": 2200.50,
        "current": 2000.00,
        "limit": null,
        "iso_currency_code": "USD",
        "last_updated_datetime": "2024-01-15T14:30:00Z"
      },
      "mask": "0000",
      "name": "Plaid Checking",
      "type": "depository",
      "subtype": "checking"
    }
  ],
  "item": {
    "item_id": "eVBnVMp7zdTJLkRNr33Rs6zr7KNJqBFL9DrE6",
    "institution_id": "ins_3"
  },
  "request_id": "mdqfuVxeoza6mhu"
}
```

## Authentication

All endpoints require JWT authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

To obtain a JWT token:

1. Register a user:
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username": "testuser", "password": "testpass"}'
```

2. Login to get token:
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "testuser", "password": "testpass"}'
```

## Usage Examples

### Example 1: Evaluate Transaction and Report Decision

```javascript
const axios = require('axios');

const BASE_URL = 'http://localhost:3000';
const TOKEN = 'your_jwt_token';

async function evaluateAndReportTransaction() {
  // Step 1: Evaluate transaction
  const evaluateResponse = await axios.post(
    `${BASE_URL}/api/plaid/signal/evaluate`,
    {
      access_token: 'access-sandbox-xxx',
      account_id: '3gE5gnRzNyfXpBK5wEEKcymJ5albGVUqg77gr',
      client_transaction_id: 'txn12345',
      amount: 500.00,
      ruleset_key: 'normal_risk'
    },
    {
      headers: { 'Authorization': `Bearer ${TOKEN}` }
    }
  );

  console.log('Risk Score:', evaluateResponse.data.scores);
  console.log('Ruleset Result:', evaluateResponse.data.ruleset.result);

  // Step 2: Report decision based on evaluation
  const decision = evaluateResponse.data.ruleset.result === 'ACCEPT';
  
  const reportResponse = await axios.post(
    `${BASE_URL}/api/plaid/signal/decision/report`,
    {
      client_transaction_id: 'txn12345',
      initiated: decision,
      decision_outcome: decision ? 'APPROVE' : 'REJECT'
    },
    {
      headers: { 'Authorization': `Bearer ${TOKEN}` }
    }
  );

  console.log('Decision reported:', reportResponse.data);
}
```

### Example 2: Check Balance Before Transaction

```javascript
async function checkBalanceAndEvaluate() {
  // Step 1: Get real-time balance
  const balanceResponse = await axios.post(
    `${BASE_URL}/api/plaid/accounts/balance/get`,
    {
      access_token: 'access-sandbox-xxx',
      options: {
        account_ids: ['3gE5gnRzNyfXpBK5wEEKcymJ5albGVUqg77gr']
      }
    },
    {
      headers: { 'Authorization': `Bearer ${TOKEN}` }
    }
  );

  const availableBalance = balanceResponse.data.accounts[0].balances.available;
  console.log('Available Balance:', availableBalance);

  // Step 2: Evaluate transaction if sufficient balance
  const transactionAmount = 500.00;
  
  if (availableBalance >= transactionAmount) {
    const evaluateResponse = await axios.post(
      `${BASE_URL}/api/plaid/signal/evaluate`,
      {
        access_token: 'access-sandbox-xxx',
        account_id: '3gE5gnRzNyfXpBK5wEEKcymJ5albGVUqg77gr',
        client_transaction_id: 'txn12346',
        amount: transactionAmount
      },
      {
        headers: { 'Authorization': `Bearer ${TOKEN}` }
      }
    );
    
    console.log('Transaction evaluated:', evaluateResponse.data);
  } else {
    console.log('Insufficient balance');
  }
}
```

### Example 3: Report ACH Return

```javascript
async function reportReturn() {
  const reportResponse = await axios.post(
    `${BASE_URL}/api/plaid/signal/return/report`,
    {
      client_transaction_id: 'txn12345',
      return_code: 'R01', // Insufficient funds
      returned_at: new Date().toISOString()
    },
    {
      headers: { 'Authorization': `Bearer ${TOKEN}` }
    }
  );

  console.log('Return reported:', reportResponse.data);
}
```

## Error Handling

All endpoints return appropriate HTTP status codes and error messages:

### Common Error Responses

**400 Bad Request** - Missing or invalid required fields:
```json
{
  "error": "access_token is required"
}
```

**401 Unauthorized** - Missing or invalid JWT token:
```json
{
  "error": "Access token required"
}
```

**500 Internal Server Error** - Server or Plaid API error:
```json
{
  "error": "Failed to evaluate transaction",
  "details": "Plaid API error message"
}
```

### Validation Rules

1. **client_transaction_id**: Must be 1-36 characters
2. **initiated**: Must be a boolean value
3. **amount**: Must be a valid number
4. **return_code**: Must be a valid ACH return code
5. **access_token**: Required for all endpoints

## Testing

### Running Tests

1. Start the server:
```bash
npm start
```

2. Run the test file:
```bash
node test-plaid-signal-endpoints.js
```

### Test Coverage

The test file includes:
- Validation error tests (no credentials required)
- Endpoint functionality tests (requires valid Plaid credentials)
- Example request/response patterns

### Sandbox Testing

Use Plaid Sandbox credentials for testing:
- Environment: `sandbox`
- Access Token: `access-sandbox-xxx`
- Account ID: `3gE5gnRzNyfXpBK5wEEKcymJ5albGVUqg77gr`

## Configuration

### Environment Variables

Configure Plaid credentials in your environment or `.env` file:

```bash
# Plaid Configuration
PLAID_CLIENT_ID=your_client_id
PLAID_SECRET=your_secret
PLAID_ENVIRONMENT=sandbox  # or development, production
```

### Financial Config

The Plaid configuration is managed in `financial-config.js`:

```javascript
plaid: {
  clientId: process.env.PLAID_CLIENT_ID,
  secret: process.env.PLAID_SECRET,
  environment: process.env.PLAID_ENVIRONMENT || 'sandbox',
  baseUrl: {
    sandbox: 'https://sandbox.plaid.com',
    development: 'https://development.plaid.com',
    production: 'https://production.plaid.com'
  }
}
```

## Best Practices

1. **Always call /signal/prepare** for Items not initialized with Signal
2. **Report decisions** after evaluation to improve model accuracy
3. **Report returns** to help tune risk models
4. **Use rulesets** for consistent transaction logic
5. **Check balance** before evaluating high-value transactions
6. **Handle errors gracefully** with appropriate fallbacks
7. **Monitor rate limits** to avoid API throttling
8. **Use client_transaction_id** consistently across calls

## Common ACH Return Codes

- **R01**: Insufficient funds
- **R02**: Account closed
- **R03**: No account/unable to locate account
- **R04**: Invalid account number
- **R05**: Unauthorized debit to consumer account
- **R07**: Authorization revoked by customer
- **R08**: Payment stopped
- **R09**: Uncollected funds
- **R10**: Customer advises not authorized

## Support

For issues or questions:
1. Check the [Plaid API Documentation](https://plaid.com/docs/api/)
2. Review the API.md file for endpoint details
3. Run the test file to verify setup
4. Check server logs for detailed error messages

## License

This implementation follows the project's main license. See LICENSE file for details.
