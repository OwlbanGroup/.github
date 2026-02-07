-- Payment Infrastructure Schema Migration
-- Creates tables for billing, subscriptions, transactions, and reconciliation

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Payment Customers (extends existing user system)
CREATE TABLE IF NOT EXISTS payment_customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) UNIQUE, -- Reference to MongoDB user
  name TEXT NOT NULL,
  billing_email TEXT,
  plan_id UUID,
  billing_address JSONB,
  tax_id TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Subscription Plans
CREATE TABLE IF NOT EXISTS subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  interval TEXT NOT NULL, -- monthly, yearly
  features JSONB DEFAULT '[]',
  active BOOLEAN DEFAULT true,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Subscriptions
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES payment_customers(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES subscription_plans(id),
  status TEXT NOT NULL, -- active, canceled, past_due, trialing
  start_date DATE NOT NULL,
  end_date DATE,
  trial_end DATE,
  cancel_at DATE,
  canceled_at TIMESTAMP WITH TIME ZONE,
  seats INTEGER DEFAULT 1,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Invoices
CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES payment_customers(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES subscriptions(id),
  invoice_number TEXT UNIQUE,
  amount_due NUMERIC(18,2) NOT NULL,
  amount_paid NUMERIC(18,2) DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  due_date DATE,
  paid_at TIMESTAMP WITH TIME ZONE,
  status TEXT NOT NULL, -- draft, open, paid, void, uncollectible
  line_items JSONB NOT NULL DEFAULT '[]',
  tax_amount NUMERIC(18,2) DEFAULT 0,
  discount_amount NUMERIC(18,2) DEFAULT 0,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Immutable Transactions Ledger
CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES invoices(id),
  customer_id UUID REFERENCES payment_customers(id) ON DELETE CASCADE,
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL, -- pending, settled, failed, refunded
  processor TEXT NOT NULL, -- stripe, paypal, manual
  processor_id TEXT, -- External payment ID
  processor_fee NUMERIC(18,2) DEFAULT 0,
  net_amount NUMERIC(18,2), -- amount - processor_fee
  payment_method TEXT, -- card, bank_transfer, ach
  card_last4 TEXT,
  failure_code TEXT,
  failure_message TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  settled_at TIMESTAMP WITH TIME ZONE,
  UNIQUE(processor, processor_id) -- Idempotency constraint
);

-- Refunds
CREATE TABLE IF NOT EXISTS refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID REFERENCES transactions(id) ON DELETE CASCADE,
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  reason TEXT,
  status TEXT NOT NULL, -- pending, succeeded, failed, canceled
  processor TEXT NOT NULL,
  processor_id TEXT,
  processor_fee NUMERIC(18,2) DEFAULT 0,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  processed_at TIMESTAMP WITH TIME ZONE,
  UNIQUE(processor, processor_id)
);

-- Payouts (for marketplace scenarios)
CREATE TABLE IF NOT EXISTS payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  amount NUMERIC(18,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL, -- pending, in_transit, paid, failed, canceled
  processor TEXT NOT NULL,
  processor_payout_id TEXT UNIQUE,
  arrival_date DATE,
  description TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  processed_at TIMESTAMP WITH TIME ZONE
);

-- Reconciliation Matches
CREATE TABLE IF NOT EXISTS reconciliation_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID REFERENCES transactions(id),
  bank_txn_id TEXT NOT NULL,
  bank_txn_date DATE,
  bank_amount NUMERIC(18,2) NOT NULL,
  matched_amount NUMERIC(18,2) NOT NULL,
  difference NUMERIC(18,2) DEFAULT 0,
  confidence_score NUMERIC(5,2), -- 0-100
  method TEXT NOT NULL, -- auto, manual
  matched_by UUID, -- User who performed manual match
  notes TEXT,
  metadata JSONB DEFAULT '{}',
  matched_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Audit Logs (for SOC2 compliance)
CREATE TABLE IF NOT EXISTS payment_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id TEXT, -- User ID who performed action
  actor_email TEXT,
  action TEXT NOT NULL, -- create, update, delete, refund, etc.
  object_type TEXT NOT NULL, -- invoice, transaction, refund, etc.
  object_id UUID,
  changes JSONB, -- Before/after diff
  ip_address INET,
  user_agent TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Webhook Events (for idempotency and replay)
CREATE TABLE IF NOT EXISTS webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  processor TEXT NOT NULL,
  event_id TEXT NOT NULL, -- External event ID
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  processed BOOLEAN DEFAULT false,
  processed_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  retry_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(processor, event_id) -- Prevent duplicate processing
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_payment_customers_user_id ON payment_customers(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_customer_id ON subscriptions(customer_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_invoices_customer_id ON invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoices_due_date ON invoices(due_date);
CREATE INDEX IF NOT EXISTS idx_transactions_customer_id ON transactions(customer_id);
CREATE INDEX IF NOT EXISTS idx_transactions_invoice_id ON transactions(invoice_id);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_processor ON transactions(processor, processor_id);
CREATE INDEX IF NOT EXISTS idx_refunds_transaction_id ON refunds(transaction_id);
CREATE INDEX IF NOT EXISTS idx_reconciliation_transaction_id ON reconciliation_matches(transaction_id);
CREATE INDEX IF NOT EXISTS idx_reconciliation_matched_at ON reconciliation_matches(matched_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_object ON payment_audit_logs(object_type, object_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON payment_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhook_events_processed ON webhook_events(processed, created_at);

-- Triggers for updated_at timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_payment_customers_updated_at BEFORE UPDATE ON payment_customers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_subscription_plans_updated_at BEFORE UPDATE ON subscription_plans FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Comments for documentation
COMMENT ON TABLE payment_customers IS 'Customer billing information linked to user accounts';
COMMENT ON TABLE transactions IS 'Immutable ledger of all payment transactions';
COMMENT ON TABLE reconciliation_matches IS 'Bank transaction reconciliation records';
COMMENT ON TABLE payment_audit_logs IS 'Audit trail for SOC2 compliance';
COMMENT ON TABLE webhook_events IS 'Webhook event log for idempotency';
