-- ============================================================================
-- Blackbox AI Financial System Database Schema
-- PostgreSQL 14+
-- ============================================================================
-- Purpose: ACID-compliant ledger with idempotency, audit trail, and reconciliation
-- Features: Immutable transactions, webhook deduplication, bank reconciliation
-- ============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- CORE ENTITIES
-- ============================================================================

-- Plans table
CREATE TABLE plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  price_monthly NUMERIC(18,2),
  price_annual NUMERIC(18,2),
  features JSONB,
  token_limit INTEGER,
  request_limit INTEGER,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Customers table
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id TEXT UNIQUE,
  name TEXT NOT NULL,
  billing_email TEXT NOT NULL,
  plan_id UUID REFERENCES plans(id),
  billing_address JSONB,
  tax_id TEXT,
  tax_rate NUMERIC(5,4) DEFAULT 0,
  metadata JSONB,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT valid_status CHECK (status IN ('active', 'suspended', 'cancelled'))
);

-- Create index on customer email for lookups
CREATE INDEX idx_customers_email ON customers(billing_email);
CREATE INDEX idx_customers_status ON customers(status);
CREATE INDEX idx_customers_plan ON customers(plan_id);

-- Subscriptions table
CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES plans(id),
  status TEXT NOT NULL,
  billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  start_date DATE NOT NULL,
  end_date DATE,
  next_billing_date DATE,
  seats INTEGER DEFAULT 1,
  custom_pricing NUMERIC(18,2),
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT valid_subscription_status CHECK (status IN ('active', 'cancelled', 'expired', 'past_due')),
  CONSTRAINT valid_billing_cycle CHECK (billing_cycle IN ('monthly', 'annual'))
);

CREATE INDEX idx_subscriptions_customer ON subscriptions(customer_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_next_billing ON subscriptions(next_billing_date);

-- ============================================================================
-- BILLING & INVOICING
-- ============================================================================

-- Invoices table
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT UNIQUE NOT NULL,
  customer_id UUID NOT NULL REFERENCES customers(id),
  subscription_id UUID REFERENCES subscriptions(id),
  amount_subtotal NUMERIC(18,2) NOT NULL,
  tax_amount NUMERIC(18,2) DEFAULT 0,
  amount_due NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL,
  due_date DATE NOT NULL,
  paid_at TIMESTAMP WITH TIME ZONE,
  line_items JSONB NOT NULL,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT valid_invoice_status CHECK (status IN ('draft', 'open', 'paid', 'void', 'uncollectible'))
);

CREATE INDEX idx_invoices_customer ON invoices(customer_id);
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_due_date ON invoices(due_date);
CREATE INDEX idx_invoices_created ON invoices(created_at);

-- ============================================================================
-- IMMUTABLE TRANSACTIONS LEDGER
-- ============================================================================

-- Transactions table (IMMUTABLE - never UPDATE, only INSERT)
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES invoices(id),
  customer_id UUID NOT NULL REFERENCES customers(id),
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'payment',
  processor TEXT NOT NULL,
  processor_id TEXT NOT NULL,
  processor_fee NUMERIC(18,2) DEFAULT 0,
  net_amount NUMERIC(18,2) GENERATED ALWAYS AS (amount - processor_fee) STORED,
  payment_method TEXT,
  card_last4 TEXT,
  metadata JSONB,
  webhook_received_at TIMESTAMP WITH TIME ZONE,
  settled_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),

  -- Idempotency constraint - prevent duplicate webhook processing
  CONSTRAINT unique_processor_transaction UNIQUE(processor, processor_id),
  CONSTRAINT valid_transaction_status CHECK (status IN ('pending', 'processing', 'succeeded', 'settled', 'failed', 'refunded', 'disputed', 'cancelled')),
  CONSTRAINT valid_transaction_type CHECK (type IN ('payment', 'refund', 'adjustment', 'payout'))
);

-- Performance indexes
CREATE INDEX idx_transactions_customer ON transactions(customer_id);
CREATE INDEX idx_transactions_invoice ON transactions(invoice_id);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_created ON transactions(created_at DESC);
CREATE INDEX idx_transactions_processor ON transactions(processor, processor_id);
CREATE INDEX idx_transactions_settled ON transactions(settled_at) WHERE settled_at IS NOT NULL;

-- ============================================================================
-- PAYMENTS & PAYOUTS
-- ============================================================================

-- Payment methods table
CREATE TABLE payment_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  processor TEXT NOT NULL,
  processor_method_id TEXT NOT NULL,
  type TEXT NOT NULL,
  card_brand TEXT,
  card_last4 TEXT,
  card_exp_month INTEGER,
  card_exp_year INTEGER,
  is_default BOOLEAN DEFAULT false,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT unique_processor_method UNIQUE(processor, processor_method_id),
  CONSTRAINT valid_payment_type CHECK (type IN ('card', 'bank_account', 'paypal', 'other'))
);

CREATE INDEX idx_payment_methods_customer ON payment_methods(customer_id);

-- Payouts table
CREATE TABLE payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL,
  processor TEXT NOT NULL,
  processor_payout_id TEXT UNIQUE,
  destination_account TEXT,
  failure_reason TEXT,
  arrival_date DATE,
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT valid_payout_status CHECK (status IN ('pending', 'in_transit', 'paid', 'failed', 'cancelled'))
);

CREATE INDEX idx_payouts_status ON payouts(status);
CREATE INDEX idx_payouts_arrival ON payouts(arrival_date);

-- Payout line items - link transactions to payouts
CREATE TABLE payout_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payout_id UUID NOT NULL REFERENCES payouts(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES transactions(id),
  amount NUMERIC(18,2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT unique_payout_transaction UNIQUE(payout_id, transaction_id)
);

CREATE INDEX idx_payout_items_payout ON payout_items(payout_id);
CREATE INDEX idx_payout_items_transaction ON payout_items(transaction_id);

-- ============================================================================
-- REFUNDS & DISPUTES
-- ============================================================================

-- Refunds table
CREATE TABLE refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES transactions(id),
  refund_transaction_id UUID REFERENCES transactions(id),
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  reason TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL,
  processor TEXT NOT NULL,
  processor_refund_id TEXT UNIQUE,
  initiated_by UUID,
  processed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT valid_refund_status CHECK (status IN ('pending', 'succeeded', 'failed', 'cancelled')),
  CONSTRAINT valid_refund_reason CHECK (reason IN ('duplicate', 'fraudulent', 'requested_by_customer', 'product_issue', 'other'))
);

CREATE INDEX idx_refunds_transaction ON refunds(transaction_id);
CREATE INDEX idx_refunds_status ON refunds(status);

-- Disputes table
CREATE TABLE disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES transactions(id),
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  reason TEXT NOT NULL,
  status TEXT NOT NULL,
  processor TEXT NOT NULL,
  processor_dispute_id TEXT UNIQUE,
  evidence_due_by TIMESTAMP WITH TIME ZONE,
  evidence_submitted BOOLEAN DEFAULT false,
  evidence_details JSONB,
  resolved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT valid_dispute_status CHECK (status IN ('needs_response', 'under_review', 'won', 'lost', 'warning_needs_response', 'warning_under_review', 'warning_closed'))
);

CREATE INDEX idx_disputes_transaction ON disputes(transaction_id);
CREATE INDEX idx_disputes_status ON disputes(status);
CREATE INDEX idx_disputes_evidence_due ON disputes(evidence_due_by) WHERE evidence_submitted = false;

-- ============================================================================
-- RECONCILIATION
-- ============================================================================

-- Bank transactions (imported from Plaid or manual entry)
CREATE TABLE bank_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_account_id TEXT NOT NULL,
  external_id TEXT UNIQUE,
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  description TEXT,
  transaction_date DATE NOT NULL,
  posted_date DATE,
  category TEXT,
  merchant_name TEXT,
  pending BOOLEAN DEFAULT false,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX idx_bank_transactions_account ON bank_transactions(bank_account_id);
CREATE INDEX idx_bank_transactions_date ON bank_transactions(transaction_date);
CREATE INDEX idx_bank_transactions_pending ON bank_transactions(pending);

-- Reconciliation matches
CREATE TABLE reconciliation_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES transactions(id),
  bank_txn_id UUID REFERENCES bank_transactions(id),
  bank_txn_external_id TEXT,
  matched_amount NUMERIC(18,2) NOT NULL,
  confidence_score NUMERIC(3,2),
  method TEXT NOT NULL,
  matched_by UUID,
  notes TEXT,
  matched_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT valid_match_method CHECK (method IN ('auto', 'manual', 'ai_suggested')),
  CONSTRAINT valid_confidence CHECK (confidence_score IS NULL OR (confidence_score >= 0 AND confidence_score <= 1)),
  CONSTRAINT unique_transaction_match UNIQUE(transaction_id)
);

CREATE INDEX idx_reconciliation_transaction ON reconciliation_matches(transaction_id);
CREATE INDEX idx_reconciliation_bank_txn ON reconciliation_matches(bank_txn_id);
CREATE INDEX idx_reconciliation_matched_at ON reconciliation_matches(matched_at);
CREATE INDEX idx_reconciliation_method ON reconciliation_matches(method);
CREATE INDEX idx_reconciliation_confidence ON reconciliation_matches(confidence_score) WHERE method = 'auto';

-- Reconciliation suggestions (AI/rule-based matching queue)
CREATE TABLE reconciliation_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES transactions(id),
  bank_txn_id UUID REFERENCES bank_transactions(id),
  confidence_score NUMERIC(3,2) NOT NULL,
  match_reasons JSONB,
  status TEXT NOT NULL DEFAULT 'pending',
  reviewed_by UUID,
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT valid_suggestion_status CHECK (status IN ('pending', 'accepted', 'rejected', 'expired'))
);

CREATE INDEX idx_suggestions_status ON reconciliation_suggestions(status);
CREATE INDEX idx_suggestions_confidence ON reconciliation_suggestions(confidence_score DESC);
CREATE INDEX idx_suggestions_transaction ON reconciliation_suggestions(transaction_id);

-- ============================================================================
-- WEBHOOKS & EVENTS
-- ============================================================================

-- Webhook events log (for debugging and replay)
CREATE TABLE webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  processor TEXT NOT NULL,
  event_type TEXT NOT NULL,
  event_id TEXT UNIQUE,
  payload JSONB NOT NULL,
  signature TEXT,
  processed BOOLEAN DEFAULT false,
  processing_error TEXT,
  transaction_id UUID REFERENCES transactions(id),
  received_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  processed_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_webhook_events_processor ON webhook_events(processor);
CREATE INDEX idx_webhook_events_processed ON webhook_events(processed);
CREATE INDEX idx_webhook_events_received ON webhook_events(received_at DESC);
CREATE INDEX idx_webhook_events_event_id ON webhook_events(event_id);

-- ============================================================================
-- USAGE TRACKING
-- ============================================================================

-- Usage metrics (for billing calculation)
CREATE TABLE usage_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id),
  subscription_id UUID REFERENCES subscriptions(id),
  metric_type TEXT NOT NULL,
  quantity NUMERIC(18,4) NOT NULL,
  unit TEXT NOT NULL,
  cost NUMERIC(18,2),
  period_start TIMESTAMP WITH TIME ZONE NOT NULL,
  period_end TIMESTAMP WITH TIME ZONE NOT NULL,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT valid_metric_type CHECK (metric_type IN ('tokens', 'requests', 'compute', 'storage', 'custom'))
);

CREATE INDEX idx_usage_customer ON usage_metrics(customer_id);
CREATE INDEX idx_usage_period ON usage_metrics(period_start, period_end);
CREATE INDEX idx_usage_type ON usage_metrics(metric_type);

-- ============================================================================
-- AUDIT & COMPLIANCE
-- ============================================================================

-- Audit logs (immutable record of all changes)
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID,
  actor_type TEXT,
  actor_email TEXT,
  action TEXT NOT NULL,
  object_type TEXT NOT NULL,
  object_id UUID,
  diff JSONB,
  metadata JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX idx_audit_logs_actor ON audit_logs(actor_id);
CREATE INDEX idx_audit_logs_object ON audit_logs(object_type, object_id);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);

-- Security events (for fraud detection and compliance)
CREATE TABLE security_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL,
  customer_id UUID REFERENCES customers(id),
  transaction_id UUID REFERENCES transactions(id),
  description TEXT,
  metadata JSONB,
  resolved BOOLEAN DEFAULT false,
  resolved_at TIMESTAMP WITH TIME ZONE,
  resolved_by UUID,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT valid_severity CHECK (severity IN ('low', 'medium', 'high', 'critical'))
);

CREATE INDEX idx_security_events_type ON security_events(event_type);
CREATE INDEX idx_security_events_severity ON security_events(severity);
CREATE INDEX idx_security_events_resolved ON security_events(resolved);
CREATE INDEX idx_security_events_customer ON security_events(customer_id);

-- ============================================================================
-- VIEWS FOR COMMON QUERIES
-- ============================================================================

-- Active subscriptions with customer and plan details
CREATE VIEW active_subscriptions_view AS
SELECT
  s.id,
  s.customer_id,
  c.name as customer_name,
  c.billing_email,
  p.name as plan_name,
  s.status,
  s.billing_cycle,
  COALESCE(s.custom_pricing,
    CASE
      WHEN s.billing_cycle = 'monthly' THEN p.price_monthly
      ELSE p.price_annual
    END) as price,
  s.next_billing_date,
  s.created_at
FROM subscriptions s
JOIN customers c ON s.customer_id = c.id
JOIN plans p ON s.plan_id = p.id
WHERE s.status = 'active';

-- MRR calculation view
CREATE VIEW mrr_view AS
SELECT
  DATE_TRUNC('month', s.created_at) as month,
  COUNT(DISTINCT s.customer_id) as customers,
  SUM(
    CASE
      WHEN s.billing_cycle = 'monthly' THEN COALESCE(s.custom_pricing, p.price_monthly)
      WHEN s.billing_cycle = 'annual' THEN COALESCE(s.custom_pricing, p.price_annual) / 12
    END
  ) as mrr
FROM subscriptions s
JOIN plans p ON s.plan_id = p.id
WHERE s.status = 'active'
GROUP BY DATE_TRUNC('month', s.created_at);

-- Unreconciled transactions view
CREATE VIEW unreconciled_transactions_view AS
SELECT
  t.id,
  t.customer_id,
  c.name as customer_name,
  t.amount,
  t.currency,
  t.processor,
  t.processor_id,
  t.status,
  t.settled_at,
  t.created_at
FROM transactions t
JOIN customers c ON t.customer_id = c.id
LEFT JOIN reconciliation_matches rm ON t.id = rm.transaction_id
WHERE t.status IN ('succeeded', 'settled')
  AND rm.id IS NULL
ORDER BY t.created_at DESC;

-- ============================================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at trigger to relevant tables
CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON customers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_plans_updated_at BEFORE UPDATE ON plans
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to prevent transaction updates (immutability)
CREATE OR REPLACE FUNCTION prevent_transaction_update()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Transactions are immutable and cannot be updated. Create a new transaction instead.';
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Trigger to enforce transaction immutability
CREATE TRIGGER prevent_transaction_updates BEFORE UPDATE ON transactions
  FOR EACH ROW EXECUTE FUNCTION prevent_transaction_update();

-- ============================================================================
-- INITIAL DATA SEEDING
-- ============================================================================

-- Sample plans
INSERT INTO plans (name, description, price_monthly, price_annual, features, token_limit, request_limit) VALUES
('Free', 'Basic plan for individual developers', 0, 0, '{"models": ["gpt-3.5"], "support": "community"}', 10000, 100),
('Pro', 'Professional plan for small teams', 99.00, 999.00, '{"models": ["gpt-4", "claude"], "support": "email"}', 1000000, 10000),
('Enterprise', 'Enterprise plan with custom features', 999.00, 9999.00, '{"models": ["all"], "support": "dedicated", "sla": "99.9%"}', NULL, NULL);

-- ============================================================================
-- COMMENTS FOR DOCUMENTATION
-- ============================================================================

COMMENT ON TABLE transactions IS 'Immutable ledger of all financial transactions. Never UPDATE rows, only INSERT.';
COMMENT ON TABLE reconciliation_matches IS 'Links platform transactions to bank transactions for accounting reconciliation.';
COMMENT ON TABLE webhook_events IS 'Audit log of all webhook events received from payment processors.';
COMMENT ON TABLE audit_logs IS 'Comprehensive audit trail of all admin actions and system changes.';
COMMENT ON CONSTRAINT unique_processor_transaction ON transactions IS 'Idempotency key to prevent duplicate webhook processing.';

-- ============================================================================
-- PERMISSIONS (Apply based on role structure)
-- ============================================================================

-- Example role structure (adjust to your needs)
-- CREATE ROLE finance_admin;
-- GRANT SELECT, INSERT ON transactions, invoices, refunds TO finance_admin;
-- GRANT SELECT, UPDATE ON reconciliation_matches TO finance_admin;

-- CREATE ROLE finance_readonly;
-- GRANT SELECT ON ALL TABLES IN SCHEMA public TO finance_readonly;

-- ============================================================================
-- INDEXES FOR PERFORMANCE TUNING
-- ============================================================================

-- Additional composite indexes for common query patterns
CREATE INDEX idx_transactions_customer_status ON transactions(customer_id, status);
CREATE INDEX idx_transactions_created_status ON transactions(created_at DESC, status);
CREATE INDEX idx_invoices_customer_status ON invoices(customer_id, status);
CREATE INDEX idx_usage_customer_period ON usage_metrics(customer_id, period_start, period_end);

-- ============================================================================
-- MAINTENANCE NOTES
-- ============================================================================

-- 1. Regular VACUUM and ANALYZE on high-write tables (transactions, audit_logs, webhook_events)
-- 2. Archive old audit_logs and webhook_events (>90 days) to cold storage
-- 3. Monitor index usage and remove unused indexes
-- 4. Set up pg_stat_statements for query performance monitoring
-- 5. Configure WAL archiving for point-in-time recovery
-- 6. Enable row-level security (RLS) if multi-tenant isolation required
