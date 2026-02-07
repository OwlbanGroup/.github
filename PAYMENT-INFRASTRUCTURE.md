# Payment Infrastructure Documentation

## Overview

This document describes the payment infrastructure implementation for Blackbox AI, including billing, transactions, reconciliation, and financial reporting capabilities.

## Architecture

### Components

1. **PostgreSQL Database** - Immutable ledger for all financial transactions
2. **Stripe Integration** - Primary payment processor
3. **Webhook Processing** - Real-time event ingestion from payment processors
4. **Reconciliation Engine** - Automated and manual bank reconciliation
5. **Admin API** - RESTful API for payment management
6. **Audit Logging** - SOC2-compliant audit trail

### Database Schema

The payment infrastructure uses PostgreSQL with the following core tables:

- `customers` - Customer master data
- `subscriptions` - Subscription records
- `invoices` - Invoice records
- `transactions` - Immutable transaction ledger
- `refunds` - Refund records
- `payouts` - Payout records from processors
- `reconciliation_matches` - Bank reconciliation matches
- `audit_logs` - Audit trail for all operations
- `webhook_events` - Webhook event log for idempotency

## Setup

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Stripe account (for payment processing)
- Redis (for caching)

### Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and configure:
   ```bash
   # PostgreSQL
   POSTGRES_HOST=localhost
   POSTGRES_PORT=5432
   POSTGRES_DB=blackbox_payments
   POSTGRES_USER=postgres
   POSTGRES_PASSWORD=your-password

   # Stripe
   STRIPE_SECRET_KEY=sk_test_...
   STRIPE_WEBHOOK_SECRET=whsec_...

   # Encryption
   ENCRYPTION_MASTER_KEY=your-256-bit-hex-key
   ```

3. **Run database migrations:**
   ```bash
   npm run migrate
   ```

4. **Initialize payment infrastructure:**
   ```bash
   npm run init:payments
   ```

5. **Start the server:**
   ```bash
   npm start
   ```

## API Documentation

### OpenAPI Specification

The complete API specification is available at:
- File: `openapi/payment-admin-api.yaml`
- Interactive docs: Import into Swagger UI or Postman

### Authentication

All admin endpoints require JWT authentication with admin role:

```bash
Authorization: Bearer <jwt-token>
```

### Key Endpoints

#### Dashboard
- `GET /api/admin/payments/overview` - Dashboard KPIs (MRR, churn, cash balance)

#### Customers
- `GET /api/admin/payments/customers` - List customers
- `POST /api/admin/payments/customers` - Create customer
- `GET /api/admin/payments/customers/:id` - Get customer details
- `GET /api/admin/payments/customers/:id/usage` - Get usage timeline

#### Transactions
- `GET /api/admin/payments/transactions` - List transactions
- `GET /api/admin/payments/transactions/:id` - Get transaction details

#### Refunds
- `POST /api/admin/payments/transactions/:id/refund` - Process refund
- `GET /api/admin/payments/refunds` - List refunds

#### Reconciliation
- `GET /api/admin/payments/reconciliation/unmatched` - Unreconciled transactions
- `GET /api/admin/payments/reconciliation/matches` - Reconciliation matches
- `POST /api/admin/payments/reconciliation/matches` - Create match
- `DELETE /api/admin/payments/reconciliation/matches/:id` - Delete match
- `GET /api/admin/payments/reconciliation/summary` - Summary statistics

#### Webhooks
- `POST /api/admin/payments/webhooks/stripe` - Stripe webhook endpoint

## Stripe Integration

### Setup

1. **Create Stripe account** at https://stripe.com
2. **Get API keys** from Stripe Dashboard → Developers → API keys
3. **Configure webhook endpoint:**
   - URL: `https://your-domain.com/api/admin/payments/webhooks/stripe`
   - Events to listen for:
     - `payment_intent.succeeded`
     - `payment_intent.payment_failed`
     - `charge.refunded`
     - `customer.subscription.created`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
     - `invoice.paid`
     - `invoice.payment_failed`
     - `payout.paid`
     - `payout.failed`

4. **Get webhook signing secret** and add to `.env`

### Payment Flow

1. **Create customer:**
   ```javascript
   POST /api/admin/payments/customers
   {
     "name": "Acme Corp",
     "email": "billing@acme.com"
   }
   ```

2. **Create subscription:**
   ```javascript
   POST /api/admin/payments/subscriptions
   {
     "customer_id": "uuid",
     "plan_name": "Pro Plan",
     "amount": 99.00,
     "billing_cycle": "monthly"
   }
   ```

3. **Stripe processes payment** → Webhook received → Transaction recorded

### Testing

Use Stripe test mode with test cards:
- Success: `4242 4242 4242 4242`
- Decline: `4000 0000 0000 0002`

## Reconciliation

### Auto-Reconciliation

The system automatically matches transactions with bank records based on:
- Amount (exact match)
- Date (same day or ±1 day)
- Reference/description
- Currency

Confidence scoring:
- **0.9-1.0**: Auto-matched
- **0.7-0.89**: Suggested for manual review
- **<0.7**: Manual matching required

### Manual Reconciliation

1. **Get unmatched transactions:**
   ```bash
   GET /api/admin/payments/reconciliation/unmatched
   ```

2. **Create manual match:**
   ```bash
   POST /api/admin/payments/reconciliation/matches
   {
     "transaction_id": "uuid",
     "bank_txn_id": "bank-ref-123",
     "matched_amount": 99.00,
     "notes": "Manual match - customer reference"
   }
   ```

## Security & Compliance

### PCI-DSS Compliance

- **No card data storage**: All card data tokenized via Stripe Elements
- **TLS 1.2+**: All connections encrypted
- **Scope reduction**: Card data never touches our servers
- **Quarterly scans**: Vulnerability scanning required

### SOC2 Compliance

- **Audit logging**: All financial operations logged
- **Access control**: RBAC with admin roles
- **Data retention**: 7-year retention for financial records
- **Encryption**: AES-256-GCM for sensitive data at rest

### Encryption

Sensitive data encrypted using `EncryptionManager`:

```javascript
const { encryptionManager } = require('./utils/security');

// Encrypt
const encrypted = encryptionManager.encrypt('sensitive-data');

// Decrypt
const decrypted = encryptionManager.decrypt(encrypted);

// Hash (one-way)
const hashed = encryptionManager.hash('data');

// Mask for logging
const masked = encryptionManager.mask('4242424242424242'); // ************4242
```

### Audit Trail

All operations automatically logged:

```javascript
const { auditLog } = require('./services/audit-service');

await auditLog({
  actorId: req.user.id,
  action: 'transaction.refunded',
  objectType: 'transaction',
  objectId: transactionId,
  diff: { amount: 99.00, reason: 'customer_request' }
});
```

## Monitoring & Alerts

### Metrics

Prometheus metrics available at `/metrics`:
- Transaction volume
- Refund rate
- Reconciliation status
- API latency

### Alerts

Configure alerts for:
- Failed payments (>5% failure rate)
- Unreconciled transactions (>100 pending)
- High refund rate (>10%)
- Webhook processing failures

## Deployment

### Docker

```bash
docker-compose up -d
```

### Kubernetes

```bash
kubectl apply -f k8s/payment-infrastructure.yaml
```

### Environment-Specific Configuration

**Production:**
- Use production Stripe keys
- Enable SSL/TLS
- Configure secrets manager (AWS Secrets Manager / Azure Key Vault)
- Set up database backups
- Enable monitoring and alerting

**Staging:**
- Use Stripe test mode
- Mirror production configuration
- Test webhook flows

## Troubleshooting

### Common Issues

1. **Webhook signature verification fails:**
   - Check `STRIPE_WEBHOOK_SECRET` is correct
   - Ensure raw body is passed to verification

2. **Database connection fails:**
   - Verify PostgreSQL is running
   - Check connection credentials
   - Ensure database exists

3. **Duplicate transactions:**
   - System uses idempotency keys
   - Check `webhook_events` table for duplicates

4. **Reconciliation not matching:**
   - Verify date formats match
   - Check amount precision (2 decimal places)
   - Review confidence threshold

### Logs

```bash
# Application logs
tail -f logs/app.log

# Audit logs
SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100;

# Webhook events
SELECT * FROM webhook_events WHERE processed = false;
```

## Development

### Running Tests

```bash
# Unit tests
npm test

# Integration tests
npm run test:integration

# API tests
npm run test:api
```

### Database Migrations

Create new migration:
```bash
# Create file: migrations/002_add_new_feature.sql
# Run: npm run migrate
```

### Adding New Payment Processor

1. Create service in `services/`
2. Add webhook handler in `webhook-service.js`
3. Update OpenAPI spec
4. Add routes in `payment-admin-routes.js`

## Support

For issues or questions:
- GitHub Issues: https://github.com/blackbox-ai/dashboard
- Email: support@blackbox.ai
- Docs: https://docs.blackbox.ai/payments

## License

Proprietary - Blackbox AI © 2026
