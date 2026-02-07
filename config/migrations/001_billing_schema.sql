-- =============================================
-- Billing and Reconciliation Schema Migration
-- Version: 1.0.0
-- Description: Complete ledger, transactions, reconciliation, and audit infrastructure
-- =============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- For text search optimization

-- =============================================
-- CORE ENTITIES
-- =============================================

-- Customers table
CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  billing_email TEXT,
  plan_id UUID,
  billing_address JSONB,
  tax_id TEXT,
  tax_exempt BOOLEAN DEFAULT false,
  payment_terms INTEGER DEFAULT 30, -- net days
  credit_limit NUMERIC(18,2),
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'cancelled', 'delinquent')),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Plans table
CREATE TABLE IF NOT EXISTS plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  description TEXT,
  billing_period TEXT NOT NULL CHECK (billing_period IN ('monthly', 'quarterly', 'annual', 'usage_based')),
  base_price NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  features JSONB DEFAULT '[]',
  limits JSONB DEFAULT '{}', -- Usage limits
  trial_days INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Subscriptions table
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES plans(id),
  status TEXT NOT NULL CHECK (status IN ('active', 'trialing', 'past_due', 'cancelled', 'paused')),
  start_date DATE NOT NULL,
  end_date DATE,
  trial_start DATE,
  trial_end DATE,
  current_period_start DATE NOT NULL,
  current_period_end DATE NOT NULL,
  seats INTEGER DEFAULT 1,
  quantity INTEGER DEFAULT 1,
  discount_id UUID,
  proration_behavior TEXT DEFAULT 'create_prorations',
  cancel_at_period_end BOOLEAN DEFAULT false,
  cancelled_at TIMESTAMP WITH TIME ZONE,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Usage records table
CREATE TABLE IF NOT EXISTS usage_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES customers(id),
  metric_name TEXT NOT NULL, -- e.g., 'tokens', 'requests', 'compute_hours'
  quantity NUMERIC(18,6) NOT NULL,
  unit_price NUMERIC(18,6),
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT now(),
  billing_period_start DATE,
  billing_period_end DATE,
  idempotency_key TEXT UNIQUE,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Invoices table
CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_number TEXT UNIQUE NOT NULL,
  customer_id UUID NOT NULL REFERENCES customers(id),
  subscription_id UUID REFERENCES subscriptions(id),
  amount_due NUMERIC(18,2) NOT NULL,
  amount_paid NUMERIC(18,2) DEFAULT 0,
  amount_remaining NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL CHECK (status IN ('draft', 'open', 'paid', 'void', 'uncollectible', 'processing')),
  due_date DATE NOT NULL,
  paid_at TIMESTAMP WITH TIME ZONE,
  period_start DATE,
  period_end DATE,
  subtotal NUMERIC(18,2) NOT NULL,
  tax NUMERIC(18,2) DEFAULT 0,
  discount NUMERIC(18,2) DEFAULT 0,
  total NUMERIC(18,2) NOT NULL,
  line_items JSONB NOT NULL DEFAULT '[]',
  billing_reason TEXT, -- 'subscription_cycle', 'manual', 'usage', etc.
  attempt_count INTEGER DEFAULT 0,
  next_payment_attempt TIMESTAMP WITH TIME ZONE,
  hosted_invoice_url TEXT,
  invoice_pdf_url TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  finalized_at TIMESTAMP WITH TIME ZONE
);

-- =============================================
-- IMMUTABLE LEDGER TABLES
-- =============================================

-- Transactions ledger (immutable)
CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_number TEXT UNIQUE NOT NULL,
  invoice_id UUID REFERENCES invoices(id),
  customer_id UUID NOT NULL REFERENCES customers(id),
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL CHECK (status IN ('pending', 'processing', 'succeeded', 'failed', 'refunded', 'partially_refunded', 'cancelled')),
  processor TEXT NOT NULL, -- 'stripe', 'paypal', 'plaid', 'bank_transfer', 'manual'
  processor_id TEXT, -- External payment processor transaction ID
  processor_status TEXT,
  payment_method_type TEXT, -- 'card', 'bank_account', 'wire', 'ach', 'crypto'
  payment_method_details JSONB,
  failure_code TEXT,
  failure_message TEXT,
  fees NUMERIC(18,2) DEFAULT 0,
  net_amount NUMERIC(18,2), -- amount - fees
  description TEXT,
  statement_descriptor TEXT,
  receipt_url TEXT,
  raw_payload JSONB, -- Store complete webhook/API response for audit
  idempotency_key TEXT UNIQUE,
  metadata JSONB DEFAULT '{}',
  processed_at TIMESTAMP WITH TIME ZONE,
  settled_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT unique_processor_transaction UNIQUE(processor, processor_id)
);

-- Refunds table (immutable)
CREATE TABLE IF NOT EXISTS refunds (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  refund_number TEXT UNIQUE NOT NULL,
  transaction_id UUID NOT NULL REFERENCES transactions(id),
  invoice_id UUID REFERENCES invoices(id),
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'cancelled')),
  reason TEXT, -- 'duplicate', 'fraudulent', 'requested_by_customer', etc.
  processor TEXT NOT NULL,
  processor_refund_id TEXT,
  failure_reason TEXT,
  initiated_by UUID, -- User ID who initiated refund
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  processed_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT unique_processor_refund UNIQUE(processor, processor_refund_id)
);

-- =============================================
-- RECONCILIATION TABLES
-- =============================================

-- Bank transactions (from Plaid or bank feeds)
CREATE TABLE IF NOT EXISTS bank_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id TEXT NOT NULL,
  bank_transaction_id TEXT UNIQUE NOT NULL,
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  transaction_date DATE NOT NULL,
  posted_date DATE,
  description TEXT,
  merchant_name TEXT,
  category TEXT,
  pending BOOLEAN DEFAULT false,
  institution TEXT,
  account_type TEXT,
  raw_payload JSONB,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Reconciliation matches
CREATE TABLE IF NOT EXISTS reconciliation_matches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_id UUID REFERENCES transactions(id),
  bank_txn_id UUID REFERENCES bank_transactions(id),
  matched_amount NUMERIC(18,2) NOT NULL,
  variance NUMERIC(18,2) DEFAULT 0, -- Difference between amounts
  confidence_score NUMERIC(3,2), -- 0.00 to 1.00 for auto-matching confidence
  match_method TEXT NOT NULL CHECK (match_method IN ('auto', 'manual', 'bulk')),
  matched_by UUID, -- User ID for manual matches
  notes TEXT,
  status TEXT DEFAULT 'matched' CHECK (status IN ('matched', 'disputed', 'unmatched')),
  matched_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Reconciliation sessions (for tracking reconciliation work)
CREATE TABLE IF NOT EXISTS reconciliation_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_date DATE NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  total_transactions INTEGER DEFAULT 0,
  matched_transactions INTEGER DEFAULT 0,
  unmatched_transactions INTEGER DEFAULT 0,
  total_amount NUMERIC(18,2) DEFAULT 0,
  matched_amount NUMERIC(18,2) DEFAULT 0,
  variance NUMERIC(18,2) DEFAULT 0,
  status TEXT DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'reviewed', 'approved')),
  reconciled_by UUID,
  reviewed_by UUID,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE
);

-- =============================================
-- PAYOUTS AND SETTLEMENTS
-- =============================================

-- Payouts table
CREATE TABLE IF NOT EXISTS payouts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  payout_number TEXT UNIQUE NOT NULL,
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL CHECK (status IN ('pending', 'in_transit', 'paid', 'failed', 'cancelled')),
  processor TEXT NOT NULL,
  processor_payout_id TEXT,
  arrival_date DATE,
  method TEXT, -- 'standard', 'instant'
  destination_account TEXT,
  failure_code TEXT,
  failure_message TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  processed_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT unique_processor_payout UNIQUE(processor, processor_payout_id)
);

-- Payout items (link transactions to payouts)
CREATE TABLE IF NOT EXISTS payout_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  payout_id UUID NOT NULL REFERENCES payouts(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES transactions(id),
  amount NUMERIC(18,2) NOT NULL,
  fees NUMERIC(18,2) DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(payout_id, transaction_id)
);

-- =============================================
-- DISPUTES AND CHARGEBACKS
-- =============================================

-- Disputes table
CREATE TABLE IF NOT EXISTS disputes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  dispute_number TEXT UNIQUE NOT NULL,
  transaction_id UUID NOT NULL REFERENCES transactions(id),
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL CHECK (status IN ('warning_needs_response', 'warning_under_review', 'warning_closed', 'needs_response', 'under_review', 'won', 'lost')),
  reason TEXT, -- 'fraudulent', 'duplicate', 'product_not_received', etc.
  processor TEXT NOT NULL,
  processor_dispute_id TEXT,
  evidence_due_by TIMESTAMP WITH TIME ZONE,
  evidence_submitted BOOLEAN DEFAULT false,
  evidence_details JSONB,
  network_reason_code TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  resolved_at TIMESTAMP WITH TIME ZONE
);

-- =============================================
-- AUDIT AND COMPLIANCE
-- =============================================

-- Audit logs (comprehensive change tracking)
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id UUID, -- User or system ID
  actor_type TEXT, -- 'user', 'system', 'api_key'
  action TEXT NOT NULL, -- 'create', 'update', 'delete', 'refund', 'match', etc.
  object_type TEXT NOT NULL, -- 'transaction', 'invoice', 'reconciliation', etc.
  object_id UUID NOT NULL,
  changes JSONB, -- Before/after diff
  ip_address INET,
  user_agent TEXT,
  request_id TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Webhook events (for tracking incoming webhooks)
CREATE TABLE IF NOT EXISTS webhook_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  processor TEXT NOT NULL,
  event_id TEXT UNIQUE NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  signature TEXT,
  verified BOOLEAN DEFAULT false,
  processed BOOLEAN DEFAULT false,
  processed_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- =============================================
-- INDEXES FOR PERFORMANCE
-- =============================================

-- Customers
CREATE INDEX idx_customers_email ON customers(email);
CREATE INDEX idx_customers_status ON customers(status) WHERE status = 'active';
CREATE INDEX idx_customers_created ON customers(created_at);

-- Subscriptions
CREATE INDEX idx_subscriptions_customer ON subscriptions(customer_id);
CREATE INDEX idx_subscriptions_plan ON subscriptions(plan_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_period ON subscriptions(current_period_start, current_period_end);

-- Usage records
CREATE INDEX idx_usage_subscription ON usage_records(subscription_id);
CREATE INDEX idx_usage_customer ON usage_records(customer_id);
CREATE INDEX idx_usage_timestamp ON usage_records(timestamp);
CREATE INDEX idx_usage_billing_period ON usage_records(billing_period_start, billing_period_end);

-- Invoices
CREATE INDEX idx_invoices_customer ON invoices(customer_id);
CREATE INDEX idx_invoices_subscription ON invoices(subscription_id);
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_due_date ON invoices(due_date);
CREATE INDEX idx_invoices_created ON invoices(created_at);
CREATE INDEX idx_invoices_number ON invoices(invoice_number);

-- Transactions (critical for ledger queries)
CREATE INDEX idx_transactions_customer ON transactions(customer_id);
CREATE INDEX idx_transactions_invoice ON transactions(invoice_id);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_processor ON transactions(processor);
CREATE INDEX idx_transactions_created ON transactions(created_at DESC);
CREATE INDEX idx_transactions_settled ON transactions(settled_at);
CREATE INDEX idx_transactions_processor_id ON transactions(processor, processor_id);

-- Refunds
CREATE INDEX idx_refunds_transaction ON refunds(transaction_id);
CREATE INDEX idx_refunds_status ON refunds(status);
CREATE INDEX idx_refunds_created ON refunds(created_at);

-- Bank transactions
CREATE INDEX idx_bank_txn_account ON bank_transactions(account_id);
CREATE INDEX idx_bank_txn_date ON bank_transactions(transaction_date);
CREATE INDEX idx_bank_txn_pending ON bank_transactions(pending) WHERE pending = true;

-- Reconciliation matches
CREATE INDEX idx_reconciliation_transaction ON reconciliation_matches(transaction_id);
CREATE INDEX idx_reconciliation_bank_txn ON reconciliation_matches(bank_txn_id);
CREATE INDEX idx_reconciliation_matched_at ON reconciliation_matches(matched_at);
CREATE INDEX idx_reconciliation_method ON reconciliation_matches(match_method);

-- Payouts
CREATE INDEX idx_payouts_status ON payouts(status);
CREATE INDEX idx_payouts_created ON payouts(created_at);
CREATE INDEX idx_payouts_arrival ON payouts(arrival_date);

-- Disputes
CREATE INDEX idx_disputes_transaction ON disputes(transaction_id);
CREATE INDEX idx_disputes_status ON disputes(status);
CREATE INDEX idx_disputes_evidence_due ON disputes(evidence_due_by);

-- Audit logs
CREATE INDEX idx_audit_actor ON audit_logs(actor_id);
CREATE INDEX idx_audit_object ON audit_logs(object_type, object_id);
CREATE INDEX idx_audit_action ON audit_logs(action);
CREATE INDEX idx_audit_created ON audit_logs(created_at DESC);

-- Webhook events
CREATE INDEX idx_webhooks_processor ON webhook_events(processor);
CREATE INDEX idx_webhooks_processed ON webhook_events(processed) WHERE processed = false;
CREATE INDEX idx_webhooks_created ON webhook_events(created_at);

-- =============================================
-- FUNCTIONS AND TRIGGERS
-- =============================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
   NEW.updated_at = now();
   RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON customers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_disputes_updated_at BEFORE UPDATE ON disputes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Generate sequential invoice numbers
CREATE SEQUENCE IF NOT EXISTS invoice_number_seq START 1000;

CREATE OR REPLACE FUNCTION generate_invoice_number()
RETURNS TEXT AS $$
BEGIN
  RETURN 'INV-' || to_char(now(), 'YYYYMM') || '-' || LPAD(nextval('invoice_number_seq')::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql;

-- Generate sequential transaction numbers
CREATE SEQUENCE IF NOT EXISTS transaction_number_seq START 1000;

CREATE OR REPLACE FUNCTION generate_transaction_number()
RETURNS TEXT AS $$
BEGIN
  RETURN 'TXN-' || to_char(now(), 'YYYYMMDD') || '-' || LPAD(nextval('transaction_number_seq')::TEXT, 8, '0');
END;
$$ LANGUAGE plpgsql;

-- Auto-generate transaction number on insert
CREATE OR REPLACE FUNCTION set_transaction_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.transaction_number IS NULL THEN
    NEW.transaction_number = generate_transaction_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_transaction_number_trigger BEFORE INSERT ON transactions
  FOR EACH ROW EXECUTE FUNCTION set_transaction_number();

-- =============================================
-- VIEWS FOR REPORTING
-- =============================================

-- MRR calculation view
CREATE OR REPLACE VIEW mrr_summary AS
SELECT
  s.customer_id,
  c.name as customer_name,
  s.plan_id,
  p.name as plan_name,
  CASE
    WHEN p.billing_period = 'monthly' THEN p.base_price * s.quantity
    WHEN p.billing_period = 'quarterly' THEN (p.base_price * s.quantity) / 3
    WHEN p.billing_period = 'annual' THEN (p.base_price * s.quantity) / 12
    ELSE 0
  END as mrr,
  s.status,
  s.current_period_start,
  s.current_period_end
FROM subscriptions s
JOIN customers c ON s.customer_id = c.id
JOIN plans p ON s.plan_id = p.id
WHERE s.status IN ('active', 'trialing');

-- Unreconciled transactions view
CREATE OR REPLACE VIEW unreconciled_transactions AS
SELECT
  t.id,
  t.transaction_number,
  t.customer_id,
  c.name as customer_name,
  t.amount,
  t.currency,
  t.status,
  t.processor,
  t.settled_at,
  t.created_at
FROM transactions t
JOIN customers c ON t.customer_id = c.id
LEFT JOIN reconciliation_matches rm ON t.id = rm.transaction_id
WHERE rm.id IS NULL
  AND t.status = 'succeeded'
ORDER BY t.created_at DESC;

-- Cash flow summary view
CREATE OR REPLACE VIEW cash_flow_summary AS
SELECT
  DATE(created_at) as date,
  SUM(CASE WHEN status = 'succeeded' THEN amount ELSE 0 END) as revenue,
  SUM(CASE WHEN status = 'refunded' OR status = 'partially_refunded' THEN amount ELSE 0 END) as refunds,
  SUM(CASE WHEN status = 'succeeded' THEN fees ELSE 0 END) as fees,
  SUM(CASE WHEN status = 'succeeded' THEN net_amount ELSE 0 END) as net_revenue,
  COUNT(CASE WHEN status = 'succeeded' THEN 1 END) as successful_transactions,
  COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_transactions
FROM transactions
GROUP BY DATE(created_at)
ORDER BY date DESC;

-- =============================================
-- GRANTS AND PERMISSIONS
-- =============================================

-- Create read-only role for reporting
-- CREATE ROLE billing_readonly;
-- GRANT SELECT ON ALL TABLES IN SCHEMA public TO billing_readonly;

-- Create finance admin role
-- CREATE ROLE billing_admin;
-- GRANT ALL ON ALL TABLES IN SCHEMA public TO billing_admin;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO billing_admin;

-- Comments for documentation
COMMENT ON TABLE transactions IS 'Immutable ledger of all payment transactions';
COMMENT ON TABLE reconciliation_matches IS 'Links payment transactions to bank transactions for accounting reconciliation';
COMMENT ON TABLE audit_logs IS 'Complete audit trail for SOC2 compliance';
COMMENT ON TABLE webhook_events IS 'Stores all incoming webhook events from payment processors';
COMMENT ON COLUMN transactions.raw_payload IS 'Complete webhook/API response stored for forensic audit and dispute resolution';
COMMENT ON COLUMN reconciliation_matches.confidence_score IS 'Auto-matching confidence: 1.00 = perfect match, 0.00 = manual review required';
