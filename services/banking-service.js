/**
 * Banking Service Module
 * Business logic for banking & financial services
 */

const {
  Portfolio,
  FinancialGoal,
  FinancialAlert,
  MarketNews,
  BankingTransaction,
  StockQuote,
  FinancialMetrics
} = require('../financial-models');

class BankingService {

  // ─── Portfolio Analytics ───────────────────────────────────────────

  calculatePortfolioMetrics(holdings) {
    if (!holdings || holdings.length === 0) {
      return { totalValue: 0, totalCost: 0, totalGainLoss: 0, totalGainLossPercent: 0 };
    }

    let totalValue = 0;
    let totalCost = 0;

    const enriched = holdings.map(h => {
      const marketValue = (h.shares || 0) * (h.currentPrice || 0);
      const costBasis = (h.shares || 0) * (h.averageCost || 0);
      const gainLoss = marketValue - costBasis;
      const gainLossPercent = costBasis > 0 ? (gainLoss / costBasis) * 100 : 0;
      const weight = 0; // calculated after totals

      totalValue += marketValue;
      totalCost += costBasis;

      return {
        symbol: h.symbol,
        shares: h.shares,
        averageCost: h.averageCost,
        currentPrice: h.currentPrice,
        marketValue: Math.round(marketValue * 100) / 100,
        unrealizedGainLoss: Math.round(gainLoss * 100) / 100,
        gainLossPercent: Math.round(gainLossPercent * 100) / 100,
        weight: 0
      };
    });

    // Calculate weights
    enriched.forEach(h => {
      h.weight = totalValue > 0 ? Math.round((h.marketValue / totalValue) * 10000) / 100 : 0;
    });

    return {
      holdings: enriched,
      totalValue: Math.round(totalValue * 100) / 100,
      totalCost: Math.round(totalCost * 100) / 100,
      totalGainLoss: Math.round((totalValue - totalCost) * 100) / 100,
      totalGainLossPercent: totalCost > 0 ? Math.round(((totalValue - totalCost) / totalCost) * 10000) / 100 : 0
    };
  }

  calculateRiskMetrics(holdings) {
    if (!holdings || holdings.length === 0) {
      return { beta: 0, sharpeRatio: 0, volatility: 0, maxDrawdown: 0, diversificationScore: 0 };
    }

    const weights = holdings.map(h => h.weight || 0);
    const maxWeight = Math.max(...weights);
    const numHoldings = holdings.length;

    // Herfindahl-Hirschman Index for concentration
    const hhi = weights.reduce((sum, w) => sum + Math.pow(w / 100, 2), 0);
    const diversificationScore = Math.round((1 - hhi) * 100);

    // Simulated risk metrics (in production, use historical returns)
    const avgVolatility = 15 + (maxWeight / 100) * 20;
    const estimatedBeta = 0.8 + (maxWeight / 100) * 0.6;
    const riskFreeRate = 4.5;
    const expectedReturn = 8 + Math.random() * 4;
    const sharpeRatio = avgVolatility > 0 ? (expectedReturn - riskFreeRate) / avgVolatility : 0;

    return {
      beta: Math.round(estimatedBeta * 100) / 100,
      sharpeRatio: Math.round(sharpeRatio * 100) / 100,
      volatility: Math.round(avgVolatility * 100) / 100,
      maxDrawdown: Math.round((10 + Math.random() * 15) * 100) / 100,
      diversificationScore,
      concentrationRisk: maxWeight > 30 ? 'high' : maxWeight > 20 ? 'medium' : 'low',
      numberOfHoldings: numHoldings
    };
  }

  // ─── Transaction Analytics ─────────────────────────────────────────

  async getTransactionAnalytics(userId, startDate, endDate) {
    const query = {};
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const transactions = await BankingTransaction.find(query).sort({ date: -1 }).limit(500);

    const categoryTotals = {};
    let totalIncome = 0;
    let totalExpenses = 0;
    const monthlyTotals = {};

    transactions.forEach(t => {
      // Category breakdown
      const cat = t.category || 'other';
      if (!categoryTotals[cat]) categoryTotals[cat] = { count: 0, total: 0 };
      categoryTotals[cat].count++;
      categoryTotals[cat].total += Math.abs(t.amount);

      // Income vs expenses
      if (t.amount > 0) totalIncome += t.amount;
      else totalExpenses += Math.abs(t.amount);

      // Monthly aggregation
      const monthKey = t.date ? `${t.date.getFullYear()}-${String(t.date.getMonth() + 1).padStart(2, '0')}` : 'unknown';
      if (!monthlyTotals[monthKey]) monthlyTotals[monthKey] = { income: 0, expenses: 0, net: 0 };
      if (t.amount > 0) monthlyTotals[monthKey].income += t.amount;
      else monthlyTotals[monthKey].expenses += Math.abs(t.amount);
      monthlyTotals[monthKey].net = monthlyTotals[monthKey].income - monthlyTotals[monthKey].expenses;
    });

    // Top merchants
    const merchantMap = {};
    transactions.forEach(t => {
      if (t.merchantName) {
        if (!merchantMap[t.merchantName]) merchantMap[t.merchantName] = { count: 0, total: 0 };
        merchantMap[t.merchantName].count++;
        merchantMap[t.merchantName].total += Math.abs(t.amount);
      }
    });
    const topMerchants = Object.entries(merchantMap)
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 10)
      .map(([name, data]) => ({ name, ...data }));

    return {
      summary: {
        totalTransactions: transactions.length,
        totalIncome: Math.round(totalIncome * 100) / 100,
        totalExpenses: Math.round(totalExpenses * 100) / 100,
        netCashFlow: Math.round((totalIncome - totalExpenses) * 100) / 100,
        savingsRate: totalIncome > 0 ? Math.round(((totalIncome - totalExpenses) / totalIncome) * 10000) / 100 : 0
      },
      categoryBreakdown: categoryTotals,
      monthlyTrends: monthlyTotals,
      topMerchants,
      recentTransactions: transactions.slice(0, 20)
    };
  }

  // ─── Financial Goal Projections ────────────────────────────────────

  calculateGoalProjection(goal) {
    const now = new Date();
    const targetDate = goal.targetDate ? new Date(goal.targetDate) : null;
    const remaining = goal.targetAmount - (goal.currentAmount || 0);
    const progress = goal.targetAmount > 0 ? ((goal.currentAmount || 0) / goal.targetAmount) * 100 : 0;

    let monthsRemaining = null;
    let requiredMonthly = null;

    if (targetDate && targetDate > now) {
      monthsRemaining = Math.ceil((targetDate - now) / (1000 * 60 * 60 * 24 * 30));
      requiredMonthly = monthsRemaining > 0 ? remaining / monthsRemaining : remaining;
    }

    // Estimate based on contribution history
    const contributions = goal.contributions || [];
    let avgMonthlyContribution = 0;
    if (contributions.length >= 2) {
      const totalContributed = contributions.reduce((sum, c) => sum + (c.amount || 0), 0);
      const firstDate = new Date(contributions[0].date);
      const lastDate = new Date(contributions[contributions.length - 1].date);
      const months = Math.max(1, (lastDate - firstDate) / (1000 * 60 * 60 * 24 * 30));
      avgMonthlyContribution = totalContributed / months;
    }

    let projectedCompletionDate = null;
    if (avgMonthlyContribution > 0 && remaining > 0) {
      const monthsToComplete = remaining / avgMonthlyContribution;
      projectedCompletionDate = new Date(now.getTime() + monthsToComplete * 30 * 24 * 60 * 60 * 1000);
    }

    return {
      progress: Math.round(progress * 100) / 100,
      remainingAmount: Math.round(remaining * 100) / 100,
      monthsRemaining,
      requiredMonthlyContribution: requiredMonthly ? Math.round(requiredMonthly * 100) / 100 : null,
      avgMonthlyContribution: Math.round(avgMonthlyContribution * 100) / 100,
      projectedCompletionDate,
      onTrack: requiredMonthly !== null && avgMonthlyContribution >= requiredMonthly
    };
  }

  // ─── Loan Calculator ──────────────────────────────────────────────

  calculateLoan(principal, annualRate, termMonths, type = 'fixed') {
    const monthlyRate = annualRate / 100 / 12;

    if (type === 'fixed') {
      // Fixed-rate amortization
      const payment = principal * (monthlyRate * Math.pow(1 + monthlyRate, termMonths)) /
        (Math.pow(1 + monthlyRate, termMonths) - 1);

      let balance = principal;
      const schedule = [];
      let totalInterest = 0;

      for (let month = 1; month <= termMonths; month++) {
        const interestPayment = balance * monthlyRate;
        const principalPayment = payment - interestPayment;
        balance -= principalPayment;
        totalInterest += interestPayment;

        if (month <= 12 || month % 12 === 0 || month === termMonths) {
          schedule.push({
            month,
            payment: Math.round(payment * 100) / 100,
            principal: Math.round(principalPayment * 100) / 100,
            interest: Math.round(interestPayment * 100) / 100,
            balance: Math.max(0, Math.round(balance * 100) / 100)
          });
        }
      }

      return {
        type: 'fixed',
        principal,
        annualRate,
        termMonths,
        monthlyPayment: Math.round(payment * 100) / 100,
        totalPayment: Math.round(payment * termMonths * 100) / 100,
        totalInterest: Math.round(totalInterest * 100) / 100,
        schedule
      };
    }

    // Interest-only
    const monthlyInterest = principal * monthlyRate;
    return {
      type: 'interest_only',
      principal,
      annualRate,
      termMonths,
      monthlyPayment: Math.round(monthlyInterest * 100) / 100,
      totalPayment: Math.round((monthlyInterest * termMonths + principal) * 100) / 100,
      totalInterest: Math.round(monthlyInterest * termMonths * 100) / 100,
      balloonPayment: principal
    };
  }

  // ─── Investment Screener ───────────────────────────────────────────

  async screenStocks(criteria = {}) {
    const query = {};

    if (criteria.minMarketCap) query.marketCap = { $gte: criteria.minMarketCap };
    if (criteria.maxPeRatio) query.peRatio = { ...query.peRatio, $lte: criteria.maxPeRatio };
    if (criteria.minDividendYield) query.dividendYield = { $gte: criteria.minDividendYield };
    if (criteria.exchange) query.exchange = criteria.exchange;

    const stocks = await StockQuote.find(query)
      .sort({ marketCap: -1 })
      .limit(criteria.limit || 50);

    return stocks.map(s => ({
      symbol: s.symbol,
      companyName: s.companyName,
      price: s.price?.current,
      change: s.price?.change,
      changePercent: s.price?.changePercent,
      volume: s.volume,
      marketCap: s.marketCap,
      peRatio: s.peRatio,
      dividendYield: s.dividendYield,
      exchange: s.exchange
    }));
  }

  // ─── Alert Evaluation ─────────────────────────────────────────────

  async evaluateAlerts() {
    const activeAlerts = await FinancialAlert.find({ isActive: true });
    const triggered = [];

    for (const alert of activeAlerts) {
      if (!alert.symbol) continue;

      const quote = await StockQuote.findOne({ symbol: alert.symbol }).sort({ lastUpdated: -1 });
      if (!quote) continue;

      const fieldValue = this.getAlertFieldValue(quote, alert.condition?.field);
      if (fieldValue === null) continue;

      const conditionMet = this.checkAlertCondition(fieldValue, alert.condition?.operator, alert.condition?.value);

      if (conditionMet) {
        alert.triggeredAt = new Date();
        alert.isActive = false;
        await alert.save();
        triggered.push({
          alertId: alert._id,
          symbol: alert.symbol,
          type: alert.type,
          message: alert.message || `Alert triggered for ${alert.symbol}: ${alert.condition?.field} ${alert.condition?.operator} ${alert.condition?.value}`,
          currentValue: fieldValue,
          triggeredAt: alert.triggeredAt
        });
      }
    }

    return triggered;
  }

  getAlertFieldValue(quote, field) {
    switch (field) {
      case 'price': return quote.price?.current;
      case 'volume': return quote.volume;
      case 'change_percent': return quote.price?.changePercent;
      case 'market_cap': return quote.marketCap;
      default: return null;
    }
  }

  checkAlertCondition(value, operator, target) {
    switch (operator) {
      case 'greater_than': return value > target;
      case 'less_than': return value < target;
      case 'equal_to': return Math.abs(value - target) < 0.01;
      case 'crosses_above': return value >= target;
      case 'crosses_below': return value <= target;
      default: return false;
    }
  }

  // ─── Account Overview (aggregated) ─────────────────────────────────

  async getAccountOverview(userId) {
    const [portfolios, goals, alerts, recentTransactions] = await Promise.all([
      Portfolio.find(userId ? { userId, isActive: true } : { isActive: true }).limit(10),
      FinancialGoal.find(userId ? { userId, status: 'active' } : { status: 'active' }).limit(10),
      FinancialAlert.find(userId ? { userId, isActive: true } : { isActive: true }).limit(20),
      BankingTransaction.find().sort({ date: -1 }).limit(10)
    ]);

    const totalPortfolioValue = portfolios.reduce((sum, p) => sum + (p.totalValue || 0), 0);
    const totalGoalTarget = goals.reduce((sum, g) => sum + (g.targetAmount || 0), 0);
    const totalGoalCurrent = goals.reduce((sum, g) => sum + (g.currentAmount || 0), 0);

    return {
      portfolios: {
        count: portfolios.length,
        totalValue: Math.round(totalPortfolioValue * 100) / 100,
        items: portfolios
      },
      goals: {
        count: goals.length,
        totalTarget: Math.round(totalGoalTarget * 100) / 100,
        totalCurrent: Math.round(totalGoalCurrent * 100) / 100,
        overallProgress: totalGoalTarget > 0 ? Math.round((totalGoalCurrent / totalGoalTarget) * 10000) / 100 : 0,
        items: goals
      },
      alerts: {
        activeCount: alerts.length,
        items: alerts
      },
      recentActivity: recentTransactions,
      lastUpdated: new Date().toISOString()
    };
  }

  // ─── Market Data Aggregation ───────────────────────────────────────

  async getMarketOverview() {
    const majorIndices = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'META', 'JPM', 'BAC', 'WFC', 'GS', 'MS'];
    const quotes = await StockQuote.find({ symbol: { $in: majorIndices } }).sort({ lastUpdated: -1 });

    const news = await MarketNews.find().sort({ publishedAt: -1 }).limit(20);

    const gainers = [...quotes].sort((a, b) => (b.price?.changePercent || 0) - (a.price?.changePercent || 0)).slice(0, 5);
    const losers = [...quotes].sort((a, b) => (a.price?.changePercent || 0) - (b.price?.changePercent || 0)).slice(0, 5);

    return {
      quotes: quotes.map(q => ({
        symbol: q.symbol,
        companyName: q.companyName,
        price: q.price?.current,
        change: q.price?.change,
        changePercent: q.price?.changePercent,
        volume: q.volume,
        marketCap: q.marketCap
      })),
      topGainers: gainers.map(q => ({ symbol: q.symbol, changePercent: q.price?.changePercent })),
      topLosers: losers.map(q => ({ symbol: q.symbol, changePercent: q.price?.changePercent })),
      news: news.map(n => ({
        id: n._id,
        title: n.title,
        summary: n.summary,
        source: n.source,
        publishedAt: n.publishedAt,
        sentiment: n.sentiment,
        importance: n.importance,
        symbols: n.symbols
      })),
      lastUpdated: new Date().toISOString()
    };
  }
}

module.exports = { BankingService };
