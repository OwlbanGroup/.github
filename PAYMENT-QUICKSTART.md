# Payment Infrastructure Quick Start Guide

Get the Blackbox AI payment system up and running in 5 minutes.

---

## Prerequisites

- ✅ Node.js 18+ installed
- ✅ PostgreSQL 12+ installed and running
- ✅ Stripe account (free test account works)

---

## Step 1: Install Dependencies

Already done if you've run `npm install`. Payment dependencies included:
- `stripe` - Stripe SDK
- `pg` - PostgreSQL client
- `express-validator` - Request validation

---

## Step 2: Setup PostgreSQL Database

```bash
# Create database
createdb blackbox_payments

# Verify connection
psql -d blackbox_payments -c "SELECT version();"
```

---

## Step 3: Configure Environment

Copy and edit `.env`:

```bash
cp .env.example .env
```

**Minimum required configuration:**

```env
# PostgreSQL
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=blackbox_payments
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your_password
RUN_PAYMENT_MIGRATIONS=true

# Stripe (get from https://dashboard.stripe.com/test/apikeys)
STRIPE_SECRET_KEY=sk_test_51...
STRIPE_PUBLISHABLE_KEY=pk_test_51...
```

---

## Step 4: Start the Server

```bash
npm start
```

**Expected output:**
```
🔧 Initializing payment infrastructure...
✅ PostgreSQL payment database connected
📦 Running payment database migrations...
✅ Payment database migrations completed
✅ Stripe payment service initialized
✅ Payment infrastructure initialized
✅ AI Dashboard Server running at http://localhost:3000
💳 Payment infrastructure: enabled
```

---

## Step 5: Test the API

### 1. Get JWT Token

```bash
# Register user
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "password123"}'

# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "password123"}' \
  | jq -r '.token'

# Save token
export TOKEN="your_jwt_token_here"
```

### 2. Test Admin Dashboard

```bash
curl http://localhost:3000/api/admin/overview \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-User-Role: admin"
```

### 3. Create Test Invoice

```bash
curl -X POST http://localhost:3000/api/invoices \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-User-Role: finance" \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "00000000-0000-0000-0000-000000000001",
    "lineItems": [
      {
        "description": "Pro Plan - Monthly",
        "amount": 99.00,
        "quantity": 1
      }
    ],
    "dueDate": "2026-03-01"
  }'
```

### 4. List Transactions

```bash
curl http://localhost:3000/api/transactions \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-User-Role: finance"
```

---

## Step 6: Setup Stripe Webhooks (Optional)

For local development:

```bash
# Install Stripe CLI
brew install stripe/stripe-cli/stripe

# Login
stripe login

# Forward webhooks to local server
stripe listen --forward-to localhost:3000/api/webhooks/stripe

# Copy webhook secret to .env
# Output: whsec_...
```

Add to `.env`:
```env
STRIPE_WEBHOOK_SECRET=whsec_...
```

---

## Testing Payment Flow

### 1. Create Customer

First, you need a customer. The system auto-creates customers when needed, but you can also create them manually via the database:

```sql
INSERT INTO payment_customers (user_id, name, billing_email)
VALUES ('user123', 'Test Customer', 'test@example.com')
RETURNING id;
```

### 2. Create Invoice

Use the customer ID from step 1:

```bash
curl -X POST http://localhost:3000/api/invoices \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-User-Role: finance" \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "customer-uuid-here",
    "lineItems": [
      {"description": "Test Product", "amount": 10.00, "quantity": 1}
    ]
  }'
```

### 3. Pay Invoice (with Stripe)

```bash
# First, create a payment method in Stripe
# Use test card: 4242 4242 4242 4242

curl -X POST http://localhost:3000/api/invoices/{invoice-id}/pay \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-User-Role: finance" \
  -H "Content-Type: application/json" \
  -d '{
    "paymentMethodId": "pm_card_visa"
  }'
```

### 4. Create Refund

```bash
curl -X POST http://localhost:3000/api/transactions/{transaction-id}/refund \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-User-Role: finance" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 5.00,
    "reason": "Customer request"
  }'
```

---

## Stripe Test Cards

| Card Number | Description |
|-------------|-------------|
| 4242 4242 4242 4242 | Success |
| 4000 0000 0000 0002 | Decline |
| 4000 0025 0000 3155 | Requires 3D Secure |
| 4000 0000 0000 9995 | Insufficient funds |

**Expiry:** Any future date  
**CVC:** Any 3 digits  
**ZIP:** Any 5 digits

---

## RBAC Testing

Test different roles by setting the `X-User-Role` header:

```bash
# Admin - full access
curl http://localhost:3000/api/admin/overview \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-User-Role: admin"

# Finance - transactions and invoices
curl http://localhost:3000/api/transactions \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-User-Role: finance"

# Support - read-only
curl http://localhost:3000/api/transactions \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-User-Role: support"

# User - forbidden
curl http://localhost:3000/api/admin/overview \
  -H "Authorization: Bearer $TOKEN" \
  -H "X-User-Role: user"
# Expected: 403 Forbidden
```

---

## Database Queries

### Check Transactions

```sql
SELECT 
  id, 
  amount, 
  status, 
  processor, 
  created_at 
FROM transactions 
ORDER BY created_at DESC 
LIMIT 10;
```

### Check Audit Logs

```sql
SELECT 
  actor_id,
  action,
  object_type,
  created_at
FROM payment_audit_logs
ORDER BY created_at DESC
LIMIT 20;
```

### Check Reconciliation Status

```sql
SELECT 
  COUNT(*) as total_transactions,
  COUNT(rm.id) as matched_transactions,
  COUNT(*) - COUNT(rm.id) as unmatched_transactions
FROM transactions t
LEFT JOIN reconciliation_matches rm ON t.id = rm.transaction_id
WHERE t.status = 'settled';
```

---

## Troubleshooting

### PostgreSQL Connection Error

```
Error: connect ECONNREFUSED 127.0.0.1:5432
```

**Solution:**
```bash
# Check if PostgreSQL is running
pg_isready

# Start PostgreSQL (macOS)
brew services start postgresql

# Start PostgreSQL (Linux)
sudo systemctl start postgresql
```

### Stripe Not Initialized

```
⚠️ STRIPE_SECRET_KEY not configured - payment processing disabled
```

**Solution:** Add `STRIPE_SECRET_KEY` to `.env` file.

### Migration Already Run

```
ERROR: relation "transactions" already exists
```

**Solution:** Set `RUN_PAYMENT_MIGRATIONS=false` in `.env` (migrations only need to run once).

---

## Next Steps

1. **Read Full Documentation:** See `PAYMENT-INFRASTRUCTURE.md`
2. **API Reference:** See `PAYMENT-API.yaml` (OpenAPI spec)
3. **Security Setup:** Configure PCI and SOC2 compliance
4. **Production Deployment:** Follow deployment guide
5. **Monitoring:** Set up alerts and dashboards

---

## Support

- 📖 Documentation: `PAYMENT-INFRASTRUCTURE.md`
- 🔧 API Spec: `PAYMENT-API.yaml`
- 🐛 Issues: Create GitHub issue
- 💬 Questions: support@blackbox.ai

---

**Ready to accept payments! 🚀**
