-- Migration: Create Payment Infrastructure Tables
-- Description: Creates all tables for payment ledger, reconciliation, and audit trail
-- Version: 1.0.0
-- Date: 2026-02-07

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Customers table
CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  billing_email TEXT,
  plan_id UUID,
  billing_address JSONB,
  tax_id TEXT,
  stripe_customer_id TEXT UNIQUE,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_customers_email ON customers(email);
CREATE INDEX idx_customers_stripe_id ON customers(stripe_customer_id);
CREATE INDEX idx_customers_created_at ON customers(created_at);

-- Subscriptions table
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  plan_id UUID,
  plan_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'canceled', 'past_due', 'trialing', 'paused')),
  start_date DATE NOT NULL,
  end_date DATE,
  trial_end DATE,
  seats INTEGER DEFAULT 1,
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'yearly', 'quarterly')),
  stripe_subscription_id TEXT UNIQUE,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  canceled_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_subscriptions_customer ON subscriptions(customer_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_stripe_id ON subscriptions(stripe_subscription_id);

-- Invoices table
CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES subscriptions(id) ON DELETE SET NULL,
  invoice_number TEXT UNIQUE NOT NULL,
  amount_due NUMERIC(18,2) NOT NULL,
  amount_paid NUMERIC(18,2) DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  due_date DATE,
  paid_at TIMESTAMP WITH TIME ZONE,
  status TEXT NOT NULL CHECK (status IN ('draft', 'open', 'paid', 'void', 'uncollectible')),
  line_items JSONB NOT NULL DEFAULT '[]',
  tax_amount NUMERIC(18,2) DEFAULT 0,
  discount_amount NUMERIC(18,2) DEFAULT 0,
  stripe_invoice_id TEXT UNIQUE,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_invoices_customer ON invoices(customer_id);
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_due_date ON invoices(due_date);
CREATE INDEX idx_invoices_stripe_id ON invoices(stripe_invoice_id);

-- Immutable Transactions Ledger
CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES invoices(id) ON DELETE SET NULL,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded', 'partially_refunded')),
  processor TEXT NOT NULL CHECK (processor IN ('stripe', 'paypal', 'manual')),
  processor_id TEXT NOT NULL,
  processor_fee NUMERIC(18,2) DEFAULT 0,
  net_amount NUMERIC(18,2) GENERATED ALWAYS AS (amount - processor_fee) STORED,
  payment_method TEXT,
  card_last4 TEXT,
  card_brand TEXT,
  failure_code TEXT,
  failure_message TEXT,
  metadata JSONB DEFAULT '{}',
  raw_payload JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(processor, processor_id)
);

CREATE INDEX idx_transactions_customer ON transactions(customer_id);
CREATE INDEX idx_transactions_invoice ON transactions(invoice_id);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_processor ON transactions(processor, processor_id);
CREATE INDEX idx_transactions_created_at ON transactions(created_at DESC);

-- Refunds table
CREATE TABLE IF NOT EXISTS refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  reason TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'canceled')),
  processor TEXT NOT NULL,
  processor_refund_id TEXT,
  initiated_by UUID,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  processed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_refunds_transaction ON refunds(transaction_id);
CREATE INDEX idx_refunds_status ON refunds(status);
CREATE INDEX idx_refunds_created_at ON refunds(created_at DESC);

-- Payouts table
CREATE TABLE IF NOT EXISTS payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL CHECK (status IN ('pending', 'in_transit', 'paid', 'failed', 'canceled')),
  processor TEXT NOT NULL,
  processor_payout_id TEXT UNIQUE,
  arrival_date DATE,
  description TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  processed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_payouts_status ON payouts(status);
CREATE INDEX idx_payouts_arrival_date ON payouts(arrival_date);
CREATE INDEX idx_payouts_processor_id ON payouts(processor_payout_id);

-- Reconciliation matches table
CREATE TABLE IF NOT EXISTS reconciliation_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID REFERENCES transactions(id) ON DELETE CASCADE,
  payout_id UUID REFERENCES payouts(id) ON DELETE CASCADE,
  bank_txn_id TEXT,
  bank_txn_date DATE,
  matched_amount NUMERIC(18,2) NOT NULL,
  confidence_score NUMERIC(3,2) CHECK (confidence_score >= 0 AND confidence_score <= 1),
  method TEXT NOT NULL CHECK (method IN ('auto', 'manual', 'assisted')),
  matched_by UUID,
  notes TEXT,
  metadata JSONB DEFAULT '{}',
  matched_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  CONSTRAINT check_transaction_or_payout CHECK (
    (transaction_id IS NOT NULL AND payout_id IS NULL) OR
    (transaction_id IS NULL AND payout_id IS NOT NULL)
  )
);

CREATE INDEX idx_reconciliation_transaction ON reconciliation_matches(transaction_id);
CREATE INDEX idx_reconciliation_payout ON reconciliation_matches(payout_id);
CREATE INDEX idx_reconciliation_bank_txn ON reconciliation_matches(bank_txn_id);
CREATE INDEX idx_reconciliation_matched_at ON reconciliation_matches(matched_at DESC);
CREATE INDEX idx_reconciliation_method ON reconciliation_matches(method);

-- Audit logs table
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID,
  actor_email TEXT,
  action TEXT NOT NULL,
  object_type TEXT NOT NULL,
  object_id UUID,
  diff JSONB,
  ip_address INET,
  user_agent TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_actor ON audit_logs(actor_id);
CREATE INDEX idx_audit_logs_object ON audit_logs(object_type, object_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);

-- Webhook events table (for idempotency and replay)
CREATE TABLE IF NOT EXISTS webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  processor TEXT NOT NULL,
  event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  processed BOOLEAN DEFAULT FALSE,
  processed_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(processor, event_id)
);

CREATE INDEX idx_webhook_events_processor ON webhook_events(processor, event_id);
CREATE INDEX idx_webhook_events_processed ON webhook_events(processed);
CREATE INDEX idx_webhook_events_created_at ON webhook_events(created_at DESC);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at triggers
CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON customers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Create views for common queries

-- Active subscriptions with customer info
CREATE OR REPLACE VIEW active_subscriptions AS
SELECT 
  s.*,
  c.name as customer_name,
  c.email as customer_email,
  c.stripe_customer_id
FROM subscriptions s
JOIN customers c ON s.customer_id = c.id
WHERE s.status = 'active' AND c.deleted_at IS NULL;

-- Monthly Recurring Revenue (MRR) calculation
CREATE OR REPLACE VIEW mrr_summary AS
SELECT 
  DATE_TRUNC('month', created_at) as month,
  COUNT(DISTINCT customer_id) as active_customers,
  SUM(CASE 
    WHEN billing_cycle = 'monthly' THEN amount
    WHEN billing_cycle = 'yearly' THEN amount / 12
    WHEN billing_cycle = 'quarterly' THEN amount / 3
  END) as mrr
FROM subscriptions
WHERE status = 'active'
GROUP BY DATE_TRUNC('month', created_at)
ORDER BY month DESC;

-- Transaction summary by status
CREATE OR REPLACE VIEW transaction_summary AS
SELECT 
  DATE_TRUNC('day', created_at) as date,
  status,
  processor,
  COUNT(*) as transaction_count,
  SUM(amount) as total_amount,
  SUM(processor_fee) as total_fees,
  SUM(net_amount) as total_net
FROM transactions
GROUP BY DATE_TRUNC('day', created_at), status, processor
ORDER BY date DESC, status;

-- Unreconciled transactions
CREATE OR REPLACE VIEW unreconciled_transactions AS
SELECT t.*
FROM transactions t
LEFT JOIN reconciliation_matches rm ON t.id = rm.transaction_id
WHERE t.status = 'succeeded' 
  AND rm.id IS NULL
ORDER BY t.created_at DESC;

-- Grant permissions (adjust as needed for your security model)
-- GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO payment_app;
-- GRANT SELECT ON ALL VIEWS IN SCHEMA public TO payment_readonly;

COMMENT ON TABLE customers IS 'Customer master data for billing and payments';
COMMENT ON TABLE subscriptions IS 'Active and historical subscription records';
COMMENT ON TABLE invoices IS 'Invoice records linked to subscriptions and customers';
COMMENT ON TABLE transactions IS 'Immutable ledger of all payment transactions';
COMMENT ON TABLE refunds IS 'Refund records linked to original transactions';
COMMENT ON TABLE payouts IS 'Payout records from payment processors to bank account';
COMMENT ON TABLE reconciliation_matches IS 'Matches between transactions/payouts and bank records';
COMMENT ON TABLE audit_logs IS 'Audit trail for all financial operations';
COMMENT ON TABLE webhook_events IS 'Webhook event log for idempotency and replay';
