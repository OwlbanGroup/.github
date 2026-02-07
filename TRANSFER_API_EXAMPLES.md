# Plaid Transfer API - Usage Examples

This document provides comprehensive examples for using the Plaid Transfer API endpoints.

## Table of Contents
- [Overview](#overview)
- [Authentication](#authentication)
- [Transfer Authorization](#transfer-authorization)
- [Transfer Creation](#transfer-creation)
- [Transfer Cancellation](#transfer-cancellation)
- [Error Handling](#error-handling)
- [Best Practices](#best-practices)

## Overview

The Plaid Transfer API allows you to initiate ACH, Same-Day ACH, RTP (Real-Time Payments), and Wire transfers. The process involves two main steps:

1. **Authorization**: Create a transfer authorization to validate the transfer
2. **Creation**: Create the actual transfer using the approved authorization

## Authentication

All Transfer API endpoints require JWT authentication. Include your token in the Authorization header:

```bash
Authorization: Bearer <your_jwt_token>
```

## Transfer Authorization

### Step 1: Create Transfer Authorization

Before creating a transfer, you must first create and receive approval for a transfer authorization.

#### Example: ACH Debit Transfer Authorization

```bash
curl -X POST http://localhost:3000/api/financial/banking/transfer/authorization/create \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "accessToken": "access-sandbox-xxx",
    "accountId": "account_id_xxx",
    "type": "debit",
    "network": "ach",
    "amount": "100.00",
    "achClass": "ppd",
    "user": {
      "legal_name": "John Doe",
      "phone_number": "555-0123",
      "email_address": "john@example.com",
      "address": {
        "street": "123 Main St",
        "city": "San Francisco",
        "region": "CA",
        "postal_code": "94103",
        "country": "US"
      }
    },
    "isoCurrencyCode": "USD",
    "idempotencyKey": "unique-key-12345"
  }'
```

**Response:**
```json
{
  "success": true,
  "authorization": {
    "id": "auth-sandbox-xxx",
    "created": "2024-01-15T10:30:00Z",
    "decision": "approved",
    "decision_rationale": null,
    "proposed_transfer": {
      "type": "debit",
      "network": "ach",
      "amount": "100.00",
      "ach_class": "ppd",
      "account_id": "account_id_xxx",
      "user": {
        "legal_name": "John Doe"
      }
    }
  },
  "requestId": "req-xxx"
}
```

#### Example: Same-Day ACH Credit Transfer Authorization

```bash
curl -X POST http://localhost:3000/api/financial/banking/transfer/authorization/create \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "accessToken": "access-sandbox-xxx",
    "accountId": "account_id_xxx",
    "type": "credit",
    "network": "same-day-ach",
    "amount": "500.00",
    "achClass": "ccd",
    "user": {
      "legal_name": "Acme Corporation"
    }
  }'
```

#### Example: Wire Transfer Authorization

```bash
curl -X POST http://localhost:3000/api/financial/banking/transfer/authorization/create \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "accessToken": "access-sandbox-xxx",
    "accountId": "account_id_xxx",
    "type": "credit",
    "network": "wire",
    "amount": "50000.00",
    "user": {
      "legal_name": "Jane Smith"
    },
    "wireDetails": {
      "message_to_beneficiary": "Invoice payment for services rendered"
    }
  }'
```

### Step 2: Handle Authorization Decisions

The authorization response will contain a `decision` field with one of three values:

#### Approved (decision: "approved")
```json
{
  "decision": "approved",
  "decision_rationale": null
}
```
✅ You can proceed to create the transfer.

#### Approved with Rationale (decision: "approved", rationale_code: non-null)
```json
{
  "decision": "approved",
  "decision_rationale": {
    "code": "MANUALLY_VERIFIED_ITEM",
    "description": "Item created via manual entry flow"
  }
}
```
⚠️ You can proceed, but should perform your own risk evaluation.

#### Declined (decision: "declined")
```json
{
  "decision": "declined",
  "decision_rationale": {
    "code": "NSF",
    "description": "Transaction likely to result in insufficient funds"
  }
}
```
❌ Cannot proceed with the transfer.

#### User Action Required (decision: "user_action_required")
```json
{
  "decision": "user_action_required"
}
```
🔄 User needs to complete an action (e.g., update authentication) before you can retry.

### Cancel Transfer Authorization

If you need to cancel an authorization before using it:

```bash
curl -X POST http://localhost:3000/api/financial/banking/transfer/authorization/cancel \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "authorizationId": "auth-sandbox-xxx"
  }'
```

**Response:**
```json
{
  "success": true,
  "requestId": "req-xxx",
  "message": "Transfer authorization cancelled successfully"
}
```

## Transfer Creation

Once you have an approved authorization, create the actual transfer.

### Example: Create Transfer with Full Amount

```bash
curl -X POST http://localhost:3000/api/financial/banking/transfer/create \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "accessToken": "access-sandbox-xxx",
    "accountId": "account_id_xxx",
    "authorizationId": "auth-sandbox-xxx",
    "description": "Payment",
    "metadata": {
      "order_id": "ORD-12345",
      "customer_id": "CUST-67890",
      "invoice_number": "INV-2024-001"
    }
  }'
```

**Response:**
```json
{
  "success": true,
  "transfer": {
    "id": "transfer-sandbox-xxx",
    "authorization_id": "auth-sandbox-xxx",
    "type": "debit",
    "network": "ach",
    "amount": "100.00",
    "description": "Payment",
    "status": "pending",
    "created": "2024-01-15T10:35:00Z",
    "cancellable": true,
    "metadata": {
      "order_id": "ORD-12345",
      "customer_id": "CUST-67890",
      "invoice_number": "INV-2024-001"
    }
  },
  "requestId": "req-xxx"
}
```

### Example: Create Transfer with Partial Amount

You can create a transfer for less than the authorized amount:

```bash
curl -X POST http://localhost:3000/api/financial/banking/transfer/create \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "accessToken": "access-sandbox-xxx",
    "accountId": "account_id_xxx",
    "authorizationId": "auth-sandbox-xxx",
    "amount": "75.00",
    "description": "Partial Pay"
  }'
```

### Example: Create Transfer with Facilitator Fee

For platform customers who want to deduct a facilitator fee:

```bash
curl -X POST http://localhost:3000/api/financial/banking/transfer/create \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "accessToken": "access-sandbox-xxx",
    "accountId": "account_id_xxx",
    "authorizationId": "auth-sandbox-xxx",
    "amount": "100.00",
    "description": "Payment",
    "facilitatorFee": "2.50"
  }'
```

## Transfer Cancellation

Cancel a transfer that is still in a cancellable state.

### Example: Cancel ACH Transfer

```bash
curl -X POST http://localhost:3000/api/financial/banking/transfer/cancel \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "transferId": "transfer-sandbox-xxx"
  }'
```

### Example: Cancel RTP Transfer with Reason Code

For RTP transfers, a reason code is required:

```bash
curl -X POST http://localhost:3000/api/financial/banking/transfer/cancel \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "transferId": "transfer-sandbox-xxx",
    "reasonCode": "CUST"
  }'
```

**Response:**
```json
{
  "success": true,
  "requestId": "req-xxx",
  "message": "Transfer cancelled successfully"
}
```

## Error Handling

### Common Error Responses

#### Missing Required Fields
```json
{
  "error": "Access token is required"
}
```

#### Invalid Transfer Type
```json
{
  "error": "Failed to create transfer authorization",
  "details": "Invalid transfer type. Must be \"debit\" or \"credit\""
}
```

#### Invalid Network
```json
{
  "error": "Failed to create transfer authorization",
  "details": "Invalid network. Must be one of: ach, same-day-ach, rtp, wire"
}
```

#### Description Too Long
```json
{
  "error": "Description must be 15 characters or less (10 for ACH, 15 for RTP)"
}
```

#### Invalid Amount Format
```json
{
  "error": "Amount must be a decimal string with two digits of precision (e.g., \"10.00\")"
}
```

#### Metadata Validation Errors
```json
{
  "error": "Failed to create transfer",
  "details": "Metadata cannot have more than 50 key/value pairs"
}
```

## Best Practices

### 1. Use Idempotency Keys

Always provide an idempotency key when creating authorizations to prevent duplicate transfers:

```json
{
  "idempotencyKey": "unique-key-" + Date.now()
}
```

### 2. Description Guidelines

- Keep descriptions short and meaningful
- Represent WHY money is moving, not your company name
- For ACH: Maximum 10 characters
- For RTP: Maximum 15 characters
- For retries: Use "Retry 1" or "Retry 2"

**Good Examples:**
- "Payment"
- "Invoice"
- "Refund"
- "Salary"

**Bad Examples:**
- "Acme Corporation Payment Processing" (too long)
- "ACME CORP" (company name instead of purpose)

### 3. Handle All Decision Types

Always check the authorization decision before proceeding:

```javascript
if (authorization.decision === 'approved' && !authorization.decision_rationale) {
  // Safe to proceed
  await createTransfer();
} else if (authorization.decision === 'approved' && authorization.decision_rationale) {
  // Perform additional risk checks
  await performRiskEvaluation();
  await createTransfer();
} else if (authorization.decision === 'declined') {
  // Do not proceed
  handleDeclinedTransfer(authorization.decision_rationale);
} else if (authorization.decision === 'user_action_required') {
  // Launch Link in update mode
  await launchLinkUpdateMode();
}
```

### 4. Monitor Transfer Status

Transfer statuses progress through different states:

- `pending` → `posted` → `settled` (for credits)
- `pending` → `posted` → `funds_available` (for debits)

Use webhooks or polling to monitor status changes.

### 5. Respect Network Cutoff Times

- **ACH**: 8:30 PM Eastern Time
- **Same-Day ACH**: 3:00 PM Eastern Time (submit 15 minutes early)
- **Wire**: 6:30 PM Eastern Time on business days

### 6. Validate Amounts

- **ACH/Same-Day ACH**: Maximum $1,000,000
- **Wire**: Maximum $999,999.99
- Always use decimal strings with two digits: "100.00"

### 7. Use Metadata Effectively

Store relevant information for reconciliation:

```json
{
  "metadata": {
    "order_id": "ORD-12345",
    "customer_id": "CUST-67890",
    "invoice_number": "INV-2024-001",
    "payment_method": "ach",
    "processed_by": "system"
  }
}
```

**Metadata Constraints:**
- Maximum 50 key/value pairs
- Keys: Maximum 40 characters
- Values: Maximum 500 characters
- Only ASCII characters
- Only string values (no nested objects)

### 8. Error Recovery

Implement retry logic with exponential backoff for transient errors:

```javascript
async function createTransferWithRetry(params, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await createTransfer(params);
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      await sleep(Math.pow(2, i) * 1000); // Exponential backoff
    }
  }
}
```

### 9. Sandbox Testing

In Plaid's Sandbox environment:

- Amount < available balance → Approved with null rationale
- Same Day Micro-deposits flow → Approved with MANUALLY_VERIFIED_ITEM
- Reset login → user_action_required
- Available balance < amount → Declined with NSF
- Available balance = $0 → Declined with RISK

### 10. Security Considerations

- Never log or expose access tokens
- Store authorization IDs securely
- Validate all user input
- Use HTTPS for all API calls
- Implement rate limiting
- Monitor for suspicious activity

## Complete Workflow Example

```javascript
// 1. Create authorization
const authResponse = await fetch('/api/financial/banking/transfer/authorization/create', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${jwtToken}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    accessToken: plaidAccessToken,
    accountId: accountId,
    type: 'debit',
    network: 'ach',
    amount: '100.00',
    achClass: 'ppd',
    user: {
      legal_name: 'John Doe',
      email_address: 'john@example.com'
    },
    idempotencyKey: `auth-${Date.now()}`
  })
});

const authData = await authResponse.json();

// 2. Check authorization decision
if (authData.authorization.decision !== 'approved') {
  throw new Error('Transfer not approved');
}

// 3. Create transfer
const transferResponse = await fetch('/api/financial/banking/transfer/create', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${jwtToken}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    accessToken: plaidAccessToken,
    accountId: accountId,
    authorizationId: authData.authorization.id,
    description: 'Payment',
    metadata: {
      order_id: 'ORD-12345'
    }
  })
});

const transferData = await transferResponse.json();

// 4. Monitor transfer status
console.log('Transfer created:', transferData.transfer.id);
console.log('Status:', transferData.transfer.status);
```

## Additional Resources

- [Plaid Transfer API Documentation](https://plaid.com/docs/transfer/)
- [ACH Return Codes](https://plaid.com/docs/transfer/errors/)
- [RTP Error Codes](https://plaid.com/docs/transfer/errors/)
- [API Reference](./API.md)

---

For questions or issues, please refer to the main [README.md](./README.md) or [CONTRIBUTING.md](./CONTRIBUTING.md).
