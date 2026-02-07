# Payment Infrastructure Quick Start Guide

## 🚀 Quick Setup (5 minutes)

### Step 1: Install Dependencies

```bash
npm install
```

This installs:
- `pg` - PostgreSQL client
- `stripe` - Stripe SDK
- `uuid` - UUID generation
- `node-pg-migrate` - Database migrations

### Step 2: Set Up PostgreSQL

**Option A: Docker (Recommended)**
```bash
docker run --name blackbox-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=blackbox_payments \
  -p 5432:5432 \
  -d postgres:14
```

**Option B: Local Installation**
- Install PostgreSQL 14+
- Create database: `createdb blackbox_payments`

### Step 3: Configure Environment

Create `.env` file:
```bash
# Copy example
cp .env.example .env

# Edit these required variables:
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=blackbox_payments
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres

# Stripe (get from https://dashboard.stripe.com/test/apikeys)
STRIPE_SECRET_KEY=sk_test_your_key_here
STRIPE_WEBHOOK_SECRET=whsec_your_secret_here

# Generate encryption key
ENCRYPTION_MASTER_KEY=$(openssl rand -hex 32)
```

### Step 4: Initialize Database

```bash
# Run migrations
npm run migrate

# Initialize payment infrastructure
npm run init:payments
```

Expected output:
```
✅ PostgreSQL connected
✅ Migrations completed
✅ Stripe payment service initialized
✅ All 9 required tables verified
```

### Step 5: Start Server

```bash
npm start
```

Server starts on http://localhost:3000

## 🧪 Testing the API

### 1. Create a Test Customer

```bash
curl -X POST http://localhost:3000/api/admin/payments/customers \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Customer",
    "email": "test@example.com"
  }'
```

### 2. Get Dashboard Overview

```bash
curl http://localhost:3000/api/admin/payments/overview \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

Response:
```json
{
  "mrr": 0,
  "net_new_mrr": 0,
  "cash_balance": 0,
  "active_customers": 1,
  "churn_rate": 0,
  "top_customers": []
}
```

### 3. List Transactions

```bash
curl http://localhost:3000/api/admin/payments/transactions \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## 🔐 Authentication

The payment API requires JWT authentication. For testing:

1. **Register a user:**
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "secure-password"
  }'
```

2. **Login to get JWT:**
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "secure-password"
  }'
```

3. **Use the token:**
```bash
export JWT_TOKEN="eyJhbGc..."
curl http://localhost:3000/api/admin/payments/overview \
  -H "Authorization: Bearer $JWT_TOKEN"
```

## 📊 Database Schema

Key tables created:

| Table | Purpose |
|-------|---------|
| `customers` | Customer master data |
| `subscriptions` | Subscription records |
| `invoices` | Invoice records |
| `transactions` | Immutable transaction ledger |
| `refunds` | Refund records |
| `payouts` | Payout records |
| `reconciliation_matches` | Bank reconciliation |
| `audit_logs` | Audit trail |
| `webhook_events` | Webhook idempotency |

## 🔗 Stripe Webhook Setup

1. **Install Stripe CLI:**
```bash
brew install stripe/stripe-cli/stripe
# or
scoop install stripe
```

2. **Login to Stripe:**
```bash
stripe login
```

3. **Forward webhooks to local server:**
```bash
stripe listen --forward-to localhost:3000/api/admin/payments/webhooks/stripe
```

4. **Copy webhook signing secret** to `.env`:
```bash
STRIPE_WEBHOOK_SECRET=whsec_...
```

5. **Test webhook:**
```bash
stripe trigger payment_intent.succeeded
```

## 📈 Common Workflows

### Create Subscription Flow

```javascript
// 1. Create customer
const customer = await fetch('/api/admin/payments/customers', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    name: 'Acme Corp',
    email: 'billing@acme.com'
  })
});

// 2. Create subscription (handled by Stripe)
// 3. Webhook processes payment
// 4. Transaction recorded automatically
```

### Process Refund Flow

```javascript
// 1. Get transaction ID
const transactions = await fetch('/api/admin/payments/transactions');

// 2. Process refund
const refund = await fetch(`/api/admin/payments/transactions/${txnId}/refund`, {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    amount: 99.00,
    reason: 'requested_by_customer'
  })
});
```

### Reconciliation Flow

```javascript
// 1. Get unreconciled transactions
const unmatched = await fetch('/api/admin/payments/reconciliation/unmatched');

// 2. Create manual match
const match = await fetch('/api/admin/payments/reconciliation/matches', {
  method: 'POST',
  body: JSON.stringify({
    transaction_id: 'uuid',
    bank_txn_id: 'bank-ref-123',
    matched_amount: 99.00
  })
});
```

## 🛠️ Troubleshooting

### PostgreSQL Connection Failed

```bash
# Check if PostgreSQL is running
docker ps | grep postgres

# Check connection
psql -h localhost -U postgres -d blackbox_payments
```

### Stripe API Key Invalid

```bash
# Test Stripe key
stripe customers list --api-key sk_test_...
```

### Migration Errors

```bash
# Check migration status
psql -h localhost -U postgres -d blackbox_payments \
  -c "SELECT * FROM schema_migrations;"

# Rollback (manual)
psql -h localhost -U postgres -d blackbox_payments \
  -c "DROP TABLE IF EXISTS customers CASCADE;"
```

## 📚 Next Steps

1. **Read full documentation:** `PAYMENT-INFRASTRUCTURE.md`
2. **Review OpenAPI spec:** `openapi/payment-admin-api.yaml`
3. **Set up monitoring:** Configure Prometheus metrics
4. **Enable production mode:** Use production Stripe keys
5. **Configure backups:** Set up PostgreSQL backups

## 🔒 Security Checklist

- [ ] Change default PostgreSQL password
- [ ] Generate strong encryption key
- [ ] Use production Stripe keys (not test)
- [ ] Enable SSL/TLS for PostgreSQL
- [ ] Configure secrets manager
- [ ] Set up MFA for admin accounts
- [ ] Enable audit logging
- [ ] Configure rate limiting
- [ ] Set up monitoring alerts

## 📞 Support

- **Documentation:** `PAYMENT-INFRASTRUCTURE.md`
- **API Reference:** `openapi/payment-admin-api.yaml`
- **Issues:** GitHub Issues
- **Email:** support@blackbox.ai

---

**Ready to go!** 🎉

Your payment infrastructure is now set up and ready for development.
