/**
 * Financial Data Models and Schemas
 * Defines MongoDB schemas for financial data storage and management
 */

const mongoose = require('mongoose');

// Stock Quote Schema
const stockQuoteSchema = new mongoose.Schema({
  symbol: {
    type: String,
    required: true,
    uppercase: true,
    index: true
  },
  companyName: String,
  price: {
    current: Number,
    open: Number,
    high: Number,
    low: Number,
    previousClose: Number,
    change: Number,
    changePercent: Number
  },
  volume: Number,
  marketCap: Number,
  peRatio: Number,
  dividendYield: Number,
  fiftyTwoWeekHigh: Number,
  fiftyTwoWeekLow: Number,
  exchange: String,
  currency: {
    type: String,
    default: 'USD'
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  },
  source: {
    type: String,
    enum: ['alphaVantage', 'yahooFinance', 'manual'],
    default: 'alphaVantage'
  }
});

// Financial Metrics Schema
const financialMetricsSchema = new mongoose.Schema({
  symbol: {
    type: String,
    required: true,
    uppercase: true
  },
  date: {
    type: Date,
    required: true
  },
  metrics: {
    revenue: Number,
    grossProfit: Number,
    netIncome: Number,
    totalAssets: Number,
    totalLiabilities: Number,
    shareholdersEquity: Number,
    operatingCashFlow: Number,
    capitalExpenditures: Number,
    freeCashFlow: Number,
    ebitda: Number,
    eps: Number,
    bookValue: Number,
    returnOnEquity: Number,
    returnOnAssets: Number,
    debtToEquity: Number,
    currentRatio: Number,
    quickRatio: Number
  },
  period: {
    type: String,
    enum: ['annual', 'quarterly'],
    default: 'annual'
  },
  fiscalYear: Number,
  fiscalQuarter: Number,
  source: {
    type: String,
    enum: ['alphaVantage', 'yahooFinance', 'sec', 'manual'],
    default: 'alphaVantage'
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  }
});

// Banking Transaction Schema
const bankingTransactionSchema = new mongoose.Schema({
  accountId: {
    type: String,
    required: true
  },
  transactionId: {
    type: String,
    required: true,
    unique: true
  },
  amount: {
    type: Number,
    required: true
  },
  currency: {
    type: String,
    default: 'USD'
  },
  date: {
    type: Date,
    required: true
  },
  description: String,
  category: {
    type: String,
    enum: [
      'income', 'expense', 'transfer', 'investment', 'fee',
      'dividend', 'interest', 'tax', 'other'
    ]
  },
  merchantName: String,
  pending: {
    type: Boolean,
    default: false
  },
  institution: String,
  accountType: String,
  tags: [String],
  metadata: mongoose.Schema.Types.Mixed,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Financial Portfolio Schema
const portfolioSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  description: String,
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  holdings: [{
    symbol: String,
    shares: Number,
    averageCost: Number,
    currentPrice: Number,
    marketValue: Number,
    unrealizedGainLoss: Number,
    weight: Number // Percentage of portfolio
  }],
  totalValue: Number,
  totalCost: Number,
  totalGainLoss: Number,
  totalGainLossPercent: Number,
  cashPosition: Number,
  currency: {
    type: String,
    default: 'USD'
  },
  benchmark: {
    symbol: String,
    name: String
  },
  riskMetrics: {
    beta: Number,
    alpha: Number,
    sharpeRatio: Number,
    volatility: Number,
    maxDrawdown: Number
  },
  performance: {
    daily: Number,
    weekly: Number,
    monthly: Number,
    yearly: Number,
    inception: Number
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  },
  isActive: {
    type: Boolean,
    default: true
  }
});

// Financial Goal Schema
const financialGoalSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  description: String,
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  type: {
    type: String,
    enum: ['savings', 'investment', 'debt_payoff', 'emergency_fund', 'retirement', 'other'],
    required: true
  },
  targetAmount: {
    type: Number,
    required: true
  },
  currentAmount: {
    type: Number,
    default: 0
  },
  currency: {
    type: String,
    default: 'USD'
  },
  targetDate: Date,
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  },
  status: {
    type: String,
    enum: ['active', 'completed', 'paused', 'cancelled'],
    default: 'active'
  },
  progress: {
    percentage: Number,
    remainingAmount: Number,
    monthsRemaining: Number,
    projectedCompletionDate: Date
  },
  contributions: [{
    amount: Number,
    date: Date,
    description: String
  }],
  milestones: [{
    amount: Number,
    date: Date,
    description: String,
    achieved: {
      type: Boolean,
      default: false
    }
  }],
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Financial Alert Schema
const financialAlertSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  type: {
    type: String,
    enum: ['price', 'volume', 'news', 'earnings', 'dividend', 'rating_change', 'portfolio'],
    required: true
  },
  symbol: String, // For stock-specific alerts
  condition: {
    operator: {
      type: String,
      enum: ['greater_than', 'less_than', 'equal_to', 'crosses_above', 'crosses_below']
    },
    value: Number,
    field: String // e.g., 'price', 'volume', 'change_percent'
  },
  message: String,
  isActive: {
    type: Boolean,
    default: true
  },
  triggeredAt: Date,
  createdAt: {
    type: Date,
    default: Date.now
  },
  lastChecked: Date
});

// Market News Schema
const marketNewsSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  summary: String,
  content: String,
  url: String,
  source: String,
  publishedAt: {
    type: Date,
    required: true
  },
  symbols: [String], // Related stock symbols
  categories: [String], // e.g., ['technology', 'earnings', 'merger']
  sentiment: {
    score: Number, // -1 to 1
    label: {
      type: String,
      enum: ['positive', 'negative', 'neutral']
    }
  },
  importance: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  },
  read: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Create indexes for better performance
stockQuoteSchema.index({ symbol: 1, lastUpdated: -1 });
stockQuoteSchema.index({ 'price.current': 1 });
stockQuoteSchema.index({ marketCap: -1 });

financialMetricsSchema.index({ symbol: 1, date: -1 });
financialMetricsSchema.index({ date: -1 });

bankingTransactionSchema.index({ accountId: 1, date: -1 });
bankingTransactionSchema.index({ category: 1 });
bankingTransactionSchema.index({ amount: 1 });

portfolioSchema.index({ userId: 1, isActive: 1 });
portfolioSchema.index({ lastUpdated: -1 });

financialGoalSchema.index({ userId: 1, status: 1 });
financialGoalSchema.index({ targetDate: 1 });

financialAlertSchema.index({ userId: 1, isActive: 1 });
financialAlertSchema.index({ symbol: 1, isActive: 1 });

marketNewsSchema.index({ publishedAt: -1 });
marketNewsSchema.index({ symbols: 1 });
marketNewsSchema.index({ 'sentiment.score': -1 });

// Plaid Transfer Schema
const transferSchema = new mongoose.Schema({
  transferId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  authorizationId: String,
  achClass: {
    type: String,
    enum: ['ccd', 'ppd', 'tel', 'web']
  },
  accountId: String,
  fundingAccountId: String,
  ledgerId: String,
  type: {
    type: String,
    enum: ['debit', 'credit'],
    required: true
  },
  user: {
    legalName: String,
    phoneNumber: String,
    emailAddress: String,
    address: {
      street: String,
      city: String,
      region: String,
      postalCode: String,
      country: String
    }
  },
  amount: {
    type: String,
    required: true
  },
  description: String,
  created: {
    type: Date,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'posted', 'settled', 'funds_available', 'cancelled', 'failed', 'returned'],
    required: true
  },
  sweepStatus: {
    type: String,
    enum: ['unswept', 'swept', 'swept_settled', 'return_swept', null],
    default: null
  },
  network: {
    type: String,
    enum: ['ach', 'same-day-ach', 'rtp', 'wire']
  },
  wireDetails: {
    messageToBeneficiary: String,
    wireReturnFee: String
  },
  cancellable: {
    type: Boolean,
    default: false
  },
  failureReason: {
    failureCode: String,
    achReturnCode: String,
    description: String
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  isoCurrencyCode: {
    type: String,
    default: 'USD'
  },
  standardReturnWindow: String,
  unauthorizedReturnWindow: String,
  expectedSettlementDate: String,
  expectedFundsAvailableDate: String,
  originatorClientId: String,
  refunds: [{
    id: String,
    transferId: String,
    amount: String,
    status: {
      type: String,
      enum: ['pending', 'posted', 'cancelled', 'failed', 'settled', 'returned']
    },
    failureReason: {
      failureCode: String,
      achReturnCode: String,
      description: String
    },
    ledgerId: String,
    created: Date,
    networkTraceId: String
  }],
  recurringTransferId: String,
  expectedSweepSettlementSchedule: [{
    sweepSettlementDate: String,
    sweptSettledAmount: String
  }],
  facilitatorFee: String,
  networkTraceId: String,
  lastUpdated: {
    type: Date,
    default: Date.now
  }
});

// Plaid Transfer Event Schema
const transferEventSchema = new mongoose.Schema({
  eventId: {
    type: Number,
    required: true,
    unique: true,
    index: true
  },
  timestamp: {
    type: Date,
    required: true
  },
  eventType: {
    type: String,
    enum: [
      'pending', 'cancelled', 'failed', 'posted', 'settled',
      'funds_available', 'returned', 'swept', 'swept_settled', 'return_swept',
      'sweep.pending', 'sweep.posted', 'sweep.settled', 'sweep.returned',
      'sweep.failed', 'sweep.funds_available',
      'refund.pending', 'refund.cancelled', 'refund.failed', 'refund.posted',
      'refund.settled', 'refund.returned', 'refund.swept', 'refund.return_swept'
    ],
    required: true
  },
  accountId: String,
  fundingAccountId: String,
  ledgerId: String,
  transferId: {
    type: String,
    index: true
  },
  transferType: {
    type: String,
    enum: ['debit', 'credit']
  },
  transferAmount: String,
  failureReason: {
    failureCode: String,
    achReturnCode: String,
    description: String
  },
  sweepId: String,
  sweepAmount: String,
  refundId: String,
  originatorClientId: String,
  intentId: String,
  wireReturnFee: String,
  lastUpdated: {
    type: Date,
    default: Date.now
  }
});

// Plaid Sweep Schema
const sweepSchema = new mongoose.Schema({
  sweepId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  fundingAccountId: {
    type: String,
    required: true
  },
  ledgerId: String,
  created: {
    type: Date,
    required: true
  },
  amount: String,
  isoCurrencyCode: {
    type: String,
    default: 'USD'
  },
  settled: String,
  expectedFundsAvailableDate: String,
  status: {
    type: String,
    enum: ['pending', 'posted', 'settled', 'funds_available', 'returned', 'failed', null],
    default: null
  },
  trigger: {
    type: String,
    enum: ['manual', 'incoming', 'balance_threshold', 'automatic_aggregate', null],
    default: null
  },
  description: String,
  networkTraceId: String,
  failureReason: {
    failureCode: String,
    description: String
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  }
});

// Indexes for Transfer schemas
transferSchema.index({ status: 1 });
transferSchema.index({ created: -1 });
transferSchema.index({ accountId: 1 });
transferSchema.index({ type: 1, status: 1 });

transferEventSchema.index({ transferId: 1, timestamp: -1 });
transferEventSchema.index({ eventType: 1 });
transferEventSchema.index({ timestamp: -1 });
transferEventSchema.index({ sweepId: 1 });

sweepSchema.index({ status: 1 });
sweepSchema.index({ created: -1 });
sweepSchema.index({ fundingAccountId: 1 });

// Create models
const StockQuote = mongoose.model('StockQuote', stockQuoteSchema);
const FinancialMetrics = mongoose.model('FinancialMetrics', financialMetricsSchema);
const BankingTransaction = mongoose.model('BankingTransaction', bankingTransactionSchema);
const Portfolio = mongoose.model('Portfolio', portfolioSchema);
const FinancialGoal = mongoose.model('FinancialGoal', financialGoalSchema);
const FinancialAlert = mongoose.model('FinancialAlert', financialAlertSchema);
const MarketNews = mongoose.model('MarketNews', marketNewsSchema);
const Transfer = mongoose.model('Transfer', transferSchema);
const TransferEvent = mongoose.model('TransferEvent', transferEventSchema);
const Sweep = mongoose.model('Sweep', sweepSchema);

module.exports = {
  StockQuote,
  FinancialMetrics,
  BankingTransaction,
  Portfolio,
  FinancialGoal,
  FinancialAlert,
  MarketNews,
  Transfer,
  TransferEvent,
  Sweep
};
