# Plaid Transfer API Implementation

This document provides comprehensive information about the Plaid Transfer API implementation in the AI Dashboard application.

## 📋 Overview

The Transfer API enables ACH, same-day ACH, RTP (Real-Time Payments), and wire transfers using Plaid's infrastructure. This implementation provides a complete solution for:

- **Transfer Authorization**: Pre-authorize transfers before execution
- **Transfer Operations**: Create, cancel, and manage transfers
- **Recurring Transfers**: Set up scheduled recurring payments
- **Refunds**: Process refunds for completed transfers
- **Transfer Events**: Track transfer lifecycle events
- **Sweeps**: Manage fund sweeps to funding accounts
- **Account Linking**: Link bank accounts for transfers
- **Webhooks**: Receive real-time notifications

## 🏗️ Architecture

### Components

1. **transfer-models.js**: MongoDB schemas for all transfer-related data
   - Transfer
   - TransferAuthorization
   - RecurringTransfer
   - TransferRefund
   - TransferEvent
   - TransferSweep
   - TransferIntent
   - TransferOriginator
   - TransferLedger
   - TransferLedgerEvent
   - TransferTestClock

2. **transfer-service.js**: Plaid Transfer API integration service
   - Handles all Plaid API calls
   - Manages error handling and retries
   - Syncs data with MongoDB

3. **transfer-routes.js**: Express routes for Transfer endpoints
   - Input validation
   - Authentication middleware
   - Request/response handling

4. **financial-config.js**: Transfer-specific configuration
   - Network settings (ACH, same-day ACH, RTP, wire)
   - ACH class configuration
   - Webhook settings
   - Rate limits

## 🚀 Getting Started

### Prerequisites

1. **Plaid Account**: Sign up at [Plaid Dashboard](https://dashboard.plaid.com)
2. **Transfer Product**: Request access to Transfer product
3. **MongoDB**: Running MongoDB instance
4. **Node.js**: Version 14 or higher

### Environment Variables

Add the following to your `.env` file:

```bash
# Plaid Credentials
PLAID_CLIENT_ID=your-plaid-client-id
PLAID_SECRET=your-plaid-secret
PLAID_ENV=sandbox  # sandbox, development, or production

# Transfer Configuration
PLAID_WEBHOOK_URL=https://your-domain.com/api/transfer/webhooks
PLAID_TRANSFER_NETWORK=ach
PLAID_TRANSFER_ACH_CLASS=ppd
PLAID_TRANSFER_MAX_AMOUNT=1000000
PLAID_TRANSFER_ENABLE_GUARANTEE=true
PLAID_TRANSFER_ENABLE_RTP=false

# MongoDB
MONGODB_URI=mongodb://localhost:27017/dashboard
```

### Installation

The Transfer API is already integrated into the main application. No additional installation required.

## 📚 API Endpoints

All endpoints require JWT authentication via `Authorization: Bearer <token>` header.

### Transfer Authorization

#### Create Authorization
```http
POST /api/transfer/authorization/create
```

Creates a transfer authorization to validate transfer eligibility.

**Request Body:**
```json
{
  "accessToken": "access-token-xxx",
  "accountId": "account-id-xxx",
  "type": "debit",
  "network": "ach",
  "amount": 100.00,
  "achClass": "ppd",
  "user": {
    "legalName": "John Doe",
    "emailAddress": "john@example.com"
  }
}
```

**Response:**
```json
{
  "success": true,
  "authorization": {
    "authorizationId": "auth-xxx",
    "decision": "approved",
    "created": "2024-01-15T10:30:00Z"
  }
}
```

#### Cancel Authorization
```http
POST /api/transfer/authorization/cancel
```

### Transfer Operations

#### Create Transfer
```http
POST /api/transfer/create
```

Creates a new transfer.

**Request Body:**
```json
{
  "accessToken": "access-token-xxx",
  "accountId": "account-id-xxx",
  "authorizationId": "auth-xxx",
  "type": "debit",
  "network": "ach",
  "amount": 100.00,
  "description": "Payment for services"
}
```

#### Cancel Transfer
```http
POST /api/transfer/cancel
```

#### Get Transfer
```http
POST /api/transfer/get
```

#### List Transfers
```http
POST /api/transfer/list
```

### Transfer Events

#### List Events
```http
POST /api/transfer/event/list
```

#### Sync Events
```http
POST /api/transfer/event/sync
```

### Recurring Transfers

#### Create Recurring Transfer
```http
POST /api/transfer/recurring/create
```

**Request Body:**
```json
{
  "accessToken": "access-token-xxx",
  "accountId": "account-id-xxx",
  "type": "debit",
  "network": "ach",
  "amount": 100.00,
  "description": "Monthly subscription",
  "schedule": {
    "intervalUnit": "month",
    "intervalCount": 1,
    "intervalExecutionDay": 1,
    "startDate": "2024-02-01"
  }
}
```

#### Cancel Recurring Transfer
```http
POST /api/transfer/recurring/cancel
```

#### Get Recurring Transfer
```http
POST /api/transfer/recurring/get
```

#### List Recurring Transfers
```http
POST /api/transfer/recurring/list
```

### Refunds

#### Create Refund
```http
POST /api/transfer/refund/create
```

#### Cancel Refund
```http
POST /api/transfer/refund/cancel
```

#### Get Refund
```http
POST /api/transfer/refund/get
```

### Sweeps

#### Get Sweep
```http
POST /api/transfer/sweep/get
```

#### List Sweeps
```http
POST /api/transfer/sweep/list
```

### Account Linking

#### Get Capabilities
```http
POST /api/transfer/capabilities/get
```

Checks if an account is eligible for RTP and other transfer networks.

#### Create Intent
```http
POST /api/transfer/intent/create
```

Creates a transfer intent for Transfer UI integration.

#### Get Intent
```http
POST /api/transfer/intent/get
```

#### Migrate Account
```http
POST /api/transfer/migrate_account
```

Migrates an account using account and routing numbers.

## 🔔 Webhooks

Transfer webhooks are sent to the configured `PLAID_WEBHOOK_URL` when events occur.

### Webhook Endpoint
```http
POST /api/transfer/webhooks
```

### Webhook Types

1. **TRANSFER_EVENTS_UPDATE**
   - Sent when new transfer events are available
   - Trigger event sync to get latest status

2. **RECURRING_CANCELLED**
   - Sent when a recurring transfer is cancelled by Plaid
   - Update local database status

3. **RECURRING_NEW_TRANSFER**
   - Sent when a new transfer is created from a recurring schedule
   - Track individual transfers from recurring schedules

### Webhook Payload Example
```json
{
  "webhook_type": "TRANSFER",
  "webhook_code": "TRANSFER_EVENTS_UPDATE",
  "transfer_id": "transfer-xxx",
  "item_id": "item-xxx",
  "environment": "sandbox"
}
```

## 🔒 Security

### Authentication
- All endpoints require JWT authentication
- Webhook endpoint is public but should validate Plaid signatures in production

### Data Protection
- Sensitive data encrypted in MongoDB
- Access tokens stored securely
- PII (Personally Identifiable Information) handled per compliance requirements

### Rate Limiting
- 100 requests per minute per IP
- Circuit breaker pattern for Plaid API failures
- Automatic retry with exponential backoff

## 🧪 Testing

### Sandbox Environment

Use Plaid's sandbox environment for testing:

```bash
PLAID_ENV=sandbox
```

### Test Scenarios

1. **Successful Transfer**
   ```javascript
   // Create authorization
   const auth = await createAuthorization({...});
   
   // Create transfer
   const transfer = await createTransfer({
     authorizationId: auth.authorizationId,
     ...
   });
   
   // Check status
   const status = await getTransfer(transfer.transferId);
   ```

2. **Failed Transfer**
   - Test with insufficient funds
   - Test with invalid account
   - Test with network errors

3. **Recurring Transfer**
   - Create recurring schedule
   - Verify first transfer creation
   - Cancel recurring transfer

4. **Refund Flow**
   - Create transfer
   - Wait for settlement
   - Create refund
   - Verify refund status

### Sandbox Simulation

Plaid provides sandbox endpoints to simulate transfer events:

```javascript
// Simulate transfer posted event
POST /sandbox/transfer/simulate
{
  "transfer_id": "transfer-xxx",
  "event_type": "posted"
}
```

## 📊 Monitoring

### Metrics

Track the following metrics:

- Transfer success rate
- Average settlement time
- Refund rate
- Authorization approval rate
- Webhook delivery success

### Logging

All transfer operations are logged with:
- Request/response data
- Error details
- User context
- Timestamp

### Alerts

Set up alerts for:
- High failure rates
- Webhook delivery failures
- Unusual transfer patterns
- Rate limit approaching

## 🔄 Transfer Lifecycle

### Standard Transfer Flow

1. **Authorization** (Optional but recommended)
   - Validate transfer eligibility
   - Check for sufficient funds
   - Get guarantee decision

2. **Creation**
   - Create transfer with authorization
   - Receive transfer ID
   - Status: `pending`

3. **Processing**
   - Plaid processes transfer
   - Status: `posted`
   - Funds debited/credited

4. **Settlement**
   - Transfer settles
   - Status: `settled`
   - Final state

### Transfer Statuses

- `pending`: Transfer created, awaiting processing
- `posted`: Transfer processed, funds moved
- `settled`: Transfer fully settled
- `cancelled`: Transfer cancelled before posting
- `failed`: Transfer failed
- `returned`: Transfer returned (ACH return)

## 💡 Best Practices

### 1. Always Use Authorization
```javascript
// ✅ Good
const auth = await createAuthorization({...});
const transfer = await createTransfer({
  authorizationId: auth.authorizationId,
  ...
});

// ❌ Avoid
const transfer = await createTransfer({...}); // No authorization
```

### 2. Handle Webhooks Properly
```javascript
app.post('/api/transfer/webhooks', async (req, res) => {
  // Acknowledge immediately
  res.json({ received: true });
  
  // Process asynchronously
  processWebhookAsync(req.body);
});
```

### 3. Implement Idempotency
```javascript
const refund = await createRefund({
  transferId: 'transfer-xxx',
  amount: 50.00,
  idempotencyKey: `refund-${orderId}-${timestamp}`
});
```

### 4. Monitor Transfer Events
```javascript
// Regularly sync events
setInterval(async () => {
  const events = await syncTransferEvents({
    afterId: lastEventId,
    count: 100
  });
  
  // Process events
  for (const event of events) {
    await handleTransferEvent(event);
  }
}, 60000); // Every minute
```

### 5. Handle Errors Gracefully
```javascript
try {
  const transfer = await createTransfer({...});
} catch (error) {
  if (error.message.includes('INSUFFICIENT_FUNDS')) {
    // Handle insufficient funds
  } else if (error.message.includes('INVALID_ACCOUNT')) {
    // Handle invalid account
  } else {
    // Handle other errors
  }
}
```

## 🐛 Troubleshooting

### Common Issues

1. **Authorization Declined**
   - Check account balance
   - Verify account is eligible for transfers
   - Check network availability (RTP requires approval)

2. **Transfer Failed**
   - Review failure reason in transfer object
   - Check ACH return codes
   - Verify account details

3. **Webhook Not Received**
   - Verify webhook URL is publicly accessible
   - Check webhook configuration in Plaid Dashboard
   - Review server logs for incoming requests

4. **Rate Limit Exceeded**
   - Implement exponential backoff
   - Use batch operations where possible
   - Contact Plaid for rate limit increase

## 📖 Additional Resources

- [Plaid Transfer API Documentation](https://plaid.com/docs/transfer/)
- [Plaid Transfer Quickstart](https://plaid.com/docs/transfer/quickstart/)
- [ACH Return Codes](https://plaid.com/docs/transfer/ach-return-codes/)
- [Transfer Webhooks](https://plaid.com/docs/transfer/webhooks/)

## 🤝 Support

For issues or questions:

1. Check the [API Documentation](API.md)
2. Review Plaid's documentation
3. Contact Plaid support for API-specific issues
4. Create an issue in the repository

## 📝 License

This implementation is part of the AI Dashboard project and follows the same license.
