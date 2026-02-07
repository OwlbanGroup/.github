## Payment Infrastructure Documentation

Complete payment and billing system for Blackbox AI platform.

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Database Schema](#database-schema)
4. [API Endpoints](#api-endpoints)
5. [Security & Compliance](#security--compliance)
6. [Setup & Configuration](#setup--configuration)
7. [Testing](#testing)
8. [Deployment](#deployment)
9. [Troubleshooting](#troubleshooting)

---

## Overview

The payment infrastructure provides:

- **Transaction Management**: Process payments via Stripe with full audit trail
- **Invoice System**: Create, manage, and track invoices
- **Refund Processing**: Full and partial refunds with automatic reconciliation
- **Bank Reconciliation**: Automatic and manual matching of bank transactions
- **Admin Dashboard**: KPIs, analytics, and customer insights
- **Webhook Handling**: Idempotent webhook processing with retry logic
- **RBAC**: Role-based access control for finance operations
- **Audit Logging**: Complete audit trail for SOC2 compliance

---

## Architecture

### Components

```
┌─────────────────────────────────────────────────────────────┐
│                     Express.js API Server                    │
├─────────────────────────────────────────────────────────────┤
│  Routes Layer                                                │
│  ├── /api/admin          (Dashboard & Analytics)            │
│  ├── /api/transactions   (Payment Management)               │
│  ├── /api/invoices       (Invoice Operations)               │
│  ├── /api/webhooks       (Processor Webhooks)               │
│  └── /api/reconciliation (Bank Matching)                    │
├─────────────────────────────────────────────────────────────┤
│  Middleware Layer                                            │
│  ├── Authentication (JWT)                                    │
│  ├── RBAC (Role-Based Access Control)                       │
│  ├── Audit Logging                                           │
│  └── Request Validation                                      │
├─────────────────────────────────────────────────────────────┤
│  Service Layer                                               │
│  ├── PaymentService (Stripe Integration)                    │
│  ├── InvoiceService                                          │
│  ├── RefundService                                           │
│  └── ReconciliationService                                   │
├─────────────────────────────────────────────────────────────┤
│  Data Layer                                                  │
│  ├── PaymentModels (Data Access)                            │
│  └── PaymentDB (PostgreSQL Connection)                      │
└─────────────────────────────────────────────────────────────┘
         │                           │
         ▼                           ▼
   PostgreSQL DB              Stripe API
   (Transactions,             (Payment Processing,
    Invoices,                  Webhooks)
    Reconciliation)
```

### Data Flow

**Payment Processing:**
1. Client creates invoice via API
2. Client initiates payment with Stripe payment method
3. PaymentService processes payment via Stripe
4. Transaction record created in database
5. Webhook received from Stripe
6. Transaction status updated
7. Audit log created

**Reconciliation:**
1. Bank transactions imported
2. Auto-match algorithm runs
3. High-confidence matches created automatically
4. Low-confidence matches flagged for manual review
5. Finance team reviews and approves
6. Reconciliation complete

---

## Database Schema

### Core Tables

#### `payment_customers`
Customer billing information linked to user accounts.

```sql
CREATE TABLE payment_customers (
  id UUID PRIMARY KEY,
  user_id VARCHAR(255) UNIQUE,
  name TEXT NOT NULL,
  billing_email TEXT,
  billing_address JSONB,
  tax_id TEXT,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE
);
```

#### `transactions` (Immutable Ledger)
All payment transactions with idempotency.

```sql
CREATE TABLE transactions (
  id UUID PRIMARY KEY,
  invoice_id UUID REFERENCES invoices(id),
  customer_id UUID REFERENCES payment_customers(id),
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL,
  processor TEXT NOT NULL,
  processor_id TEXT,
  processor_fee NUMERIC(18,2),
  net_amount NUMERIC(18,2),
  payment_method TEXT,
  card_last4 TEXT,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE,
  settled_at TIMESTAMP WITH TIME ZONE,
  UNIQUE(processor, processor_id)
);
```

#### `reconciliation_matches`
Bank transaction reconciliation records.

```sql
CREATE TABLE reconciliation_matches (
  id UUID PRIMARY KEY,
  transaction_id UUID REFERENCES transactions(id),
  bank_txn_id TEXT NOT NULL,
  bank_amount NUMERIC(18,2) NOT NULL,
  matched_amount NUMERIC(18,2) NOT NULL,
  difference NUMERIC(18,2),
  confidence_score NUMERIC(5,2),
  method TEXT NOT NULL, -- auto, manual
  matched_by UUID,
  notes TEXT,
  matched_at TIMESTAMP WITH TIME ZONE
);
```

#### `payment_audit_logs`
Complete audit trail for SOC2 compliance.

```sql
CREATE TABLE payment_audit_logs (
  id UUID PRIMARY KEY,
  actor_id TEXT,
  actor_email TEXT,
  action TEXT NOT NULL,
  object_type TEXT NOT NULL,
  object_id UUID,
  changes JSONB,
  ip_address INET,
  user_agent TEXT,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE
);
```

### Full Schema
See `migrations/001_create_payment_tables.sql` for complete schema.

---

## API Endpoints

### Admin Dashboard

#### `GET /api/admin/overview`
Get dashboard KPIs and metrics.

**Query Parameters:**
- `startDate` (optional): ISO 8601 date
- `endDate` (optional): ISO 8601 date

**Response:**
```json
{
  "success": true,
  "data": {
    "mrr": 125000.00,
    "active_customers": 450,
    "total_revenue": 500000.00,
    "net_revenue": 485000.00,
    "total_fees": 15000.00,
    "total_transactions": 1250,
    "avg_transaction_value": 400.00
  }
}
```

#### `GET /api/admin/customers/:customerId/usage`
Get customer usage and billing timeline.

**Response:**
```json
{
  "success": true,
  "data": {
    "customer": { ... },
    "transactions": [ ... ],
    "invoices": [ ... ],
    "usage": {
      "total_spent": 5000.00,
      "total_invoices": 12,
      "paid_invoices": 10,
      "outstanding_balance": 500.00
    }
  }
}
```

### Transactions

#### `GET /api/transactions`
List transactions with filters.

**Query Parameters:**
- `status`: pending, settled, failed, refunded
- `processor`: stripe, paypal, manual
- `customerId`: UUID
- `fromDate`, `toDate`: ISO 8601 dates
- `limit`, `offset`: Pagination

#### `POST /api/transactions/:id/refund`
Create a refund.

**Request Body:**
```json
{
  "amount": 50.00,
  "reason": "Customer request"
}
```

### Invoices

#### `POST /api/invoices`
Create a new invoice.

**Request Body:**
```json
{
  "customerId": "uuid",
  "lineItems": [
    {
      "description": "Pro Plan - Monthly",
      "amount": 99.00,
      "quantity": 1
    }
  ],
  "dueDate": "2026-03-01",
  "taxAmount": 8.91,
  "discountAmount": 0
}
```

#### `POST /api/invoices/:id/pay`
Pay an invoice.

**Request Body:**
```json
{
  "paymentMethodId": "pm_1234567890"
}
```

### Webhooks

#### `POST /api/webhooks/stripe`
Stripe webhook endpoint (no authentication - uses signature verification).

**Headers:**
- `stripe-signature`: Webhook signature

### Reconciliation

#### `POST /api/reconciliation/match`
Create manual reconciliation match.

**Request Body:**
```json
{
  "transactionId": "uuid",
  "bankTxnId": "BANK-123",
  "bankTxnDate": "2026-02-07",
  "bankAmount": 99.00,
  "notes": "Manual match - amounts match exactly"
}
```

#### `POST /api/reconciliation/auto-match`
Run automatic reconciliation.

**Request Body:**
```json
{
  "bankTransactions": [
    {
      "id": "BANK-123",
      "date": "2026-02-07",
      "amount": 99.00
    }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "matched": [ ... ],
    "unmatched": [ ... ],
    "summary": {
      "total": 100,
      "matched_count": 85,
      "unmatched_count": 15,
      "match_rate": "85.00%"
    }
  }
}
```

---

## Security & Compliance

### PCI Compliance

**Scope Reduction:**
- ✅ Use Stripe Elements for card input (no card data touches server)
- ✅ Tokenize all payment methods
- ✅ Never store PAN, CVV, or full card numbers
- ✅ Store only last 4 digits for display
- ✅ TLS 1.2+ enforced on all endpoints

**Requirements:**
- Quarterly vulnerability scans
- Annual penetration testing
- PCI DSS SAQ-A compliance

### SOC2 Compliance

**Access Control:**
- ✅ Role-based access control (RBAC)
- ✅ MFA required for finance roles
- ✅ Least privilege principle
- ✅ Regular access reviews

**Audit Logging:**
- ✅ All payment operations logged
- ✅ Immutable audit trail
- ✅ 90-day hot retention
- ✅ Actor, action, timestamp, IP captured

**Data Protection:**
- ✅ Encryption at rest (PostgreSQL)
- ✅ Encryption in transit (TLS)
- ✅ Secrets management (environment variables)
- ✅ Key rotation every 90 days

### RBAC Roles

| Role | Permissions |
|------|-------------|
| **admin** | Full access to all payment operations |
| **finance** | Transactions, invoices, reconciliation, refunds |
| **support** | Read-only access to customer data and transactions |
| **user** | Access to own payment data only |

### Webhook Security

- ✅ Signature verification (Stripe)
- ✅ Idempotency (prevent duplicate processing)
- ✅ Retry logic with exponential backoff
- ✅ Event logging for debugging

---

## Setup & Configuration

### Prerequisites

- Node.js 18+
- PostgreSQL 12+
- Stripe account (test mode for development)

### Installation

1. **Install dependencies:**
```bash
npm install
```

2. **Configure environment variables:**
```bash
cp .env.example .env
```

Edit `.env`:
```env
# PostgreSQL
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=blackbox_payments
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your_password
RUN_PAYMENT_MIGRATIONS=true

# Stripe
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

3. **Create PostgreSQL database:**
```bash
createdb blackbox_payments
```

4. **Run migrations:**
```bash
# Migrations run automatically on startup if RUN_PAYMENT_MIGRATIONS=true
npm start
```

Or manually:
```bash
psql -d blackbox_payments -f migrations/001_create_payment_tables.sql
```

5. **Configure Stripe webhooks:**
```bash
# Install Stripe CLI
stripe listen --forward-to localhost:3000/api/webhooks/stripe

# Copy webhook secret to .env
STRIPE_WEBHOOK_SECRET=whsec_...
```

### Testing Stripe Integration

```bash
# Use Stripe test cards
# Success: 4242 4242 4242 4242
# Decline: 4000 0000 0000 0002
# Requires 3DS: 4000 0025 0000 3155
```

---

## Testing

### Unit Tests

```bash
npm test
```

### Integration Tests

```bash
# Test payment flow
curl -X POST http://localhost:3000/api/invoices \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "customerId": "uuid",
    "lineItems": [{"description": "Test", "amount": 10, "quantity": 1}]
  }'
```

### Webhook Testing

```bash
# Use Stripe CLI to trigger test webhooks
stripe trigger payment_intent.succeeded
```

---

## Deployment

### Environment Variables

**Production:**
```env
NODE_ENV=production
POSTGRES_HOST=prod-db.example.com
POSTGRES_SSL=true
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
RUN_PAYMENT_MIGRATIONS=false
```

### Database Migrations

**Production deployment:**
1. Backup database
2. Run migrations in transaction
3. Verify schema
4. Deploy application
5. Monitor for errors

```bash
# Backup
pg_dump blackbox_payments > backup.sql

# Run migration
psql -d blackbox_payments -f migrations/001_create_payment_tables.sql

# Verify
psql -d blackbox_payments -c "\dt"
```

### Monitoring

**Key Metrics:**
- Payment success rate
- Average transaction value
- Refund rate
- Webhook processing time
- Database query performance

**Alerts:**
- Failed payments > 5%
- Webhook processing failures
- Database connection errors
- High latency (> 2s)

---

## Troubleshooting

### Common Issues

**1. PostgreSQL connection failed**
```
Error: connect ECONNREFUSED 127.0.0.1:5432
```
**Solution:** Verify PostgreSQL is running and credentials are correct.

**2. Stripe webhook signature verification failed**
```
Error: Webhook signature verification failed
```
**Solution:** Verify `STRIPE_WEBHOOK_SECRET` matches Stripe dashboard.

**3. Transaction already exists (duplicate)**
```
Error: duplicate key value violates unique constraint
```
**Solution:** This is expected behavior (idempotency). Webhook already processed.

**4. Permission denied**
```
Error: Permission 'transactions:refund' required
```
**Solution:** User role doesn't have required permission. Check RBAC configuration.

### Debug Mode

Enable detailed logging:
```env
LOG_LEVEL=debug
```

### Database Queries

**Check transaction status:**
```sql
SELECT id, amount, status, processor, created_at 
FROM transactions 
WHERE customer_id = 'uuid' 
ORDER BY created_at DESC;
```

**Check unmatched transactions:**
```sql
SELECT t.* 
FROM transactions t
LEFT JOIN reconciliation_matches rm ON t.id = rm.transaction_id
WHERE rm.id IS NULL AND t.status = 'settled';
```

**Audit log for transaction:**
```sql
SELECT * 
FROM payment_audit_logs 
WHERE object_type = 'transaction' AND object_id = 'uuid'
ORDER BY created_at DESC;
```

---

## Support

For issues or questions:
- Create an issue in the repository
- Check logs: `pm2 logs ai-dashboard`
- Review audit logs in database
- Contact: support@blackbox.ai

---

**Last Updated:** February 7, 2026
