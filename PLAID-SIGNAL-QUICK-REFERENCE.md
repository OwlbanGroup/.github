# Plaid Signal & Balance - Quick Reference Guide

## Endpoints at a Glance

| Endpoint | Method | Purpose | Auth Required |
|----------|--------|---------|---------------|
| `/api/plaid/signal/evaluate` | POST | Evaluate ACH transaction risk | ✅ |
| `/api/plaid/signal/decision/report` | POST | Report transaction decision | ✅ |
| `/api/plaid/signal/return/report` | POST | Report ACH return | ✅ |
| `/api/plaid/signal/prepare` | POST | Prepare Item for Signal | ✅ |
| `/api/plaid/accounts/balance/get` | POST | Get real-time balance | ✅ |

## Quick Start

### 1. Get JWT Token
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "your_user", "password": "your_pass"}'
```

### 2. Evaluate Transaction
```bash
curl -X POST http://localhost:3000/api/plaid/signal/evaluate \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "access_token": "access-sandbox-xxx",
    "account_id": "account_id_here",
    "client_transaction_id": "txn12345",
    "amount": 100.00,
    "ruleset_key": "normal_risk"
  }'
```

### 3. Report Decision
```bash
curl -X POST http://localhost:3000/api/plaid/signal/decision/report \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "client_transaction_id": "txn12345",
    "initiated": true,
    "decision_outcome": "APPROVE"
  }'
```

### 4. Get Balance
```bash
curl -X POST http://localhost:3000/api/plaid/accounts/balance/get \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "access_token": "access-sandbox-xxx"
  }'
```

## Required Fields

### /signal/evaluate
- ✅ `access_token`
- ✅ `account_id`
- ✅ `client_transaction_id` (max 36 chars)
- ✅ `amount`

### /signal/decision/report
- ✅ `client_transaction_id` (max 36 chars)
- ✅ `initiated` (boolean)

### /signal/return/report
- ✅ `client_transaction_id` (max 36 chars)
- ✅ `return_code`

### /signal/prepare
- ✅ `access_token`

### /accounts/balance/get
- ✅ `access_token`

## Common Return Codes

| Code | Description |
|------|-------------|
| R01 | Insufficient funds |
| R02 | Account closed |
| R03 | No account |
| R04 | Invalid account number |
| R05 | Unauthorized debit |
| R07 | Authorization revoked |
| R08 | Payment stopped |

## Decision Outcomes

- `APPROVE` - Approve transaction
- `REVIEW` - Manual review required
- `REJECT` - Reject transaction
- `TAKE_OTHER_RISK_MEASURES` - Additional verification
- `NOT_EVALUATED` - Logging only

## Payment Methods

- `SAME_DAY_ACH` - Same day processing
- `STANDARD_ACH` - Standard processing
- `MULTIPLE_PAYMENT_METHODS` - Multiple options

## Ruleset Results

- `ACCEPT` - Accept transaction
- `REROUTE` - Use different payment method
- `REVIEW` - Review before proceeding

## Error Codes

| Status | Meaning |
|--------|---------|
| 400 | Bad Request - Missing/invalid fields |
| 401 | Unauthorized - Invalid/missing JWT |
| 403 | Forbidden - Invalid token |
| 500 | Server Error - API/server issue |

## Testing

Run validation tests:
```bash
node test-plaid-signal-endpoints.js
```

## Environment Setup

```bash
# .env file
PLAID_CLIENT_ID=your_client_id
PLAID_SECRET=your_secret
PLAID_ENVIRONMENT=sandbox
```

## Files Reference

- **Implementation**: `financial-services.js`, `app.js`
- **Documentation**: `API.md`, `PLAID-SIGNAL-BALANCE-README.md`
- **Testing**: `test-plaid-signal-endpoints.js`
- **Summary**: `PLAID-SIGNAL-IMPLEMENTATION-SUMMARY.md`

## Support

- Full docs: `PLAID-SIGNAL-BALANCE-README.md`
- API reference: `API.md`
- Plaid docs: https://plaid.com/docs/signal/
