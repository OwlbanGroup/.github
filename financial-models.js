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

// Investment Security Schema (for Plaid Investments)
const investmentSecuritySchema = new mongoose.Schema({
  securityId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  isin: String,
  cusip: String,
  sedol: String,
  institutionSecurityId: String,
  institutionId: String,
  proxySecurityId: String,
  name: {
    type: String,
    required: true
  },
  tickerSymbol: String,
  isCashEquivalent: {
    type: Boolean,
    default: false
  },
  type: {
    type: String,
    enum: [
      'cash', 'cryptocurrency', 'derivative', 'equity', 'etf', 'fixed income',
      'loan', 'mutual fund', 'other', 'option', 'stock', 'bond'
    ]
  },
  closePrice: Number,
  closePriceAsOf: Date,
  isoCurrencyCode: String,
  unofficialCurrencyCode: String,
  marketIdentifierCode: String,
  optionContract: {
    contractType: {
      type: String,
      enum: ['call', 'put']
    },
    expirationDate: Date,
    strikePrice: Number,
    underlyingSecurityId: String
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  }
});

// Investment Holding Schema (for Plaid Investments)
const investmentHoldingSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  accountId: {
    type: String,
    required: true,
    index: true
  },
  securityId: {
    type: String,
    required: true,
    ref: 'InvestmentSecurity'
  },
  institutionPrice: Number,
  institutionPriceAsOf: Date,
  institutionValue: Number,
  costBasis: Number,
  quantity: {
    type: Number,
    required: true
  },
  isoCurrencyCode: String,
  unofficialCurrencyCode: String,
  // Calculated fields
  marketValue: Number,
  unrealizedGainLoss: Number,
  unrealizedGainLossPercent: Number,
  lastUpdated: {
    type: Date,
    default: Date.now
  }
});

// Investment Transaction Schema (for Plaid Investments)
const investmentTransactionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  investmentTransactionId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  accountId: {
    type: String,
    required: true,
    index: true
  },
  securityId: {
    type: String,
    ref: 'InvestmentSecurity'
  },
  cancelTransactionId: String,
  date: {
    type: Date,
    required: true,
    index: true
  },
  name: {
    type: String,
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  price: Number,
  quantity: Number,
  fees: Number,
  type: {
    type: String,
    enum: ['buy', 'sell', 'cancel', 'cash', 'fee', 'transfer'],
    required: true
  },
  subtype: {
    type: String,
    enum: [
      'account fee', 'assignment', 'buy', 'buy to cover', 'contribution',
      'deposit', 'distribution', 'dividend', 'dividend reinvestment', 'exercise',
      'expire', 'fund fee', 'interest', 'interest receivable', 'interest reinvestment',
      'legal fee', 'loan payment', 'long-term capital gain', 'long-term capital gain reinvestment',
      'management fee', 'margin expense', 'merger', 'miscellaneous fee', 'non-qualified dividend',
      'non-resident tax', 'pending credit', 'pending debit', 'qualified dividend', 'rebalance',
      'return of principal', 'sell', 'sell short', 'send', 'short-term capital gain',
      'short-term capital gain reinvestment', 'spin off', 'split', 'stock distribution',
      'tax', 'tax withheld', 'trade', 'transfer', 'transfer fee', 'trust fee', 'unqualified gain',
      'withdrawal'
    ]
  },
  isoCurrencyCode: String,
  unofficialCurrencyCode: String,
  createdAt: {
    type: Date,
    default: Date.now
  },
  lastUpdated: {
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

investmentSecuritySchema.index({ securityId: 1 });
investmentSecuritySchema.index({ tickerSymbol: 1 });
investmentSecuritySchema.index({ isin: 1 });
investmentSecuritySchema.index({ cusip: 1 });

investmentHoldingSchema.index({ userId: 1, accountId: 1 });
investmentHoldingSchema.index({ securityId: 1 });
investmentHoldingSchema.index({ lastUpdated: -1 });

investmentTransactionSchema.index({ userId: 1, accountId: 1 });
investmentTransactionSchema.index({ investmentTransactionId: 1 });
investmentTransactionSchema.index({ date: -1 });
investmentTransactionSchema.index({ type: 1, subtype: 1 });
investmentTransactionSchema.index({ securityId: 1 });

// Create models
const StockQuote = mongoose.model('StockQuote', stockQuoteSchema);
const FinancialMetrics = mongoose.model('FinancialMetrics', financialMetricsSchema);
const BankingTransaction = mongoose.model('BankingTransaction', bankingTransactionSchema);
const Portfolio = mongoose.model('Portfolio', portfolioSchema);
const FinancialGoal = mongoose.model('FinancialGoal', financialGoalSchema);
const FinancialAlert = mongoose.model('FinancialAlert', financialAlertSchema);
const MarketNews = mongoose.model('MarketNews', marketNewsSchema);
const InvestmentSecurity = mongoose.model('InvestmentSecurity', investmentSecuritySchema);
const InvestmentHolding = mongoose.model('InvestmentHolding', investmentHoldingSchema);
const InvestmentTransaction = mongoose.model('InvestmentTransaction', investmentTransactionSchema);

module.exports = {
  StockQuote,
  FinancialMetrics,
  BankingTransaction,
  Portfolio,
  FinancialGoal,
  FinancialAlert,
  MarketNews,
  InvestmentSecurity,
  InvestmentHolding,
  InvestmentTransaction
};
