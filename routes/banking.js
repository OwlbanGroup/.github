/**
 * Banking & Financial Services Routes
 * Comprehensive API for portfolio management, goals, alerts, analytics, and tools
 */

const express = require('express');
const router = express.Router();
const {
  Portfolio,
  FinancialGoal,
  FinancialAlert,
  MarketNews,
  BankingTransaction,
  StockQuote
} = require('../financial-models');
const { BankingService } = require('../services/banking-service');

const bankingService = new BankingService();

// ─── Account Overview ────────────────────────────────────────────────

router.get('/accounts/overview', async (req, res) => {
  try {
    const userId = req.user?.id || null;
    const overview = await bankingService.getAccountOverview(userId);
    res.json(overview);
  } catch (error) {
    console.error('Error fetching account overview:', error.message);
    res.status(500).json({ error: 'Failed to fetch account overview', details: error.message });
  }
});

// ─── Portfolio Management ────────────────────────────────────────────

// List all portfolios
router.get('/portfolios', async (req, res) => {
  try {
    const query = req.user?.id ? { userId: req.user.id } : {};
    if (req.query.active !== undefined) query.isActive = req.query.active === 'true';

    const portfolios = await Portfolio.find(query).sort({ lastUpdated: -1 });

    const enriched = portfolios.map(p => {
      const metrics = bankingService.calculatePortfolioMetrics(p.holdings);
      const risk = bankingService.calculateRiskMetrics(p.holdings);
      return {
        ...p.toObject(),
        calculatedMetrics: metrics,
        riskAnalysis: risk
      };
    });

    res.json({ portfolios: enriched, count: enriched.length });
  } catch (error) {
    console.error('Error fetching portfolios:', error.message);
    res.status(500).json({ error: 'Failed to fetch portfolios', details: error.message });
  }
});

// Get single portfolio
router.get('/portfolios/:id', async (req, res) => {
  try {
    const portfolio = await Portfolio.findById(req.params.id);
    if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });

    const metrics = bankingService.calculatePortfolioMetrics(portfolio.holdings);
    const risk = bankingService.calculateRiskMetrics(portfolio.holdings);

    res.json({
      ...portfolio.toObject(),
      calculatedMetrics: metrics,
      riskAnalysis: risk
    });
  } catch (error) {
    console.error('Error fetching portfolio:', error.message);
    res.status(500).json({ error: 'Failed to fetch portfolio', details: error.message });
  }
});

// Create portfolio
router.post('/portfolios', async (req, res) => {
  try {
    const { name, description, holdings, cashPosition, benchmark } = req.body;
    if (!name) return res.status(400).json({ error: 'Portfolio name is required' });

    const metrics = bankingService.calculatePortfolioMetrics(holdings || []);

    const portfolio = new Portfolio({
      name,
      description,
      userId: req.user?.id,
      holdings: metrics.holdings || holdings || [],
      totalValue: metrics.totalValue,
      totalCost: metrics.totalCost,
      totalGainLoss: metrics.totalGainLoss,
      totalGainLossPercent: metrics.totalGainLossPercent,
      cashPosition: cashPosition || 0,
      benchmark: benchmark || { symbol: 'SPY', name: 'S&P 500' },
      riskMetrics: bankingService.calculateRiskMetrics(holdings || []),
      lastUpdated: new Date()
    });

    await portfolio.save();
    res.status(201).json(portfolio);
  } catch (error) {
    console.error('Error creating portfolio:', error.message);
    res.status(500).json({ error: 'Failed to create portfolio', details: error.message });
  }
});

// Update portfolio
router.put('/portfolios/:id', async (req, res) => {
  try {
    const { name, description, holdings, cashPosition, benchmark, isActive } = req.body;
    const update = { lastUpdated: new Date() };

    if (name !== undefined) update.name = name;
    if (description !== undefined) update.description = description;
    if (isActive !== undefined) update.isActive = isActive;
    if (cashPosition !== undefined) update.cashPosition = cashPosition;
    if (benchmark !== undefined) update.benchmark = benchmark;

    if (holdings) {
      const metrics = bankingService.calculatePortfolioMetrics(holdings);
      update.holdings = metrics.holdings || holdings;
      update.totalValue = metrics.totalValue;
      update.totalCost = metrics.totalCost;
      update.totalGainLoss = metrics.totalGainLoss;
      update.totalGainLossPercent = metrics.totalGainLossPercent;
      update.riskMetrics = bankingService.calculateRiskMetrics(holdings);
    }

    const portfolio = await Portfolio.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });

    res.json(portfolio);
  } catch (error) {
    console.error('Error updating portfolio:', error.message);
    res.status(500).json({ error: 'Failed to update portfolio', details: error.message });
  }
});

// Delete portfolio
router.delete('/portfolios/:id', async (req, res) => {
  try {
    const portfolio = await Portfolio.findByIdAndDelete(req.params.id);
    if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });
    res.json({ message: 'Portfolio deleted successfully', id: req.params.id });
  } catch (error) {
    console.error('Error deleting portfolio:', error.message);
    res.status(500).json({ error: 'Failed to delete portfolio', details: error.message });
  }
});

// ─── Financial Goals ─────────────────────────────────────────────────

// List goals
router.get('/goals', async (req, res) => {
  try {
    const query = req.user?.id ? { userId: req.user.id } : {};
    if (req.query.status) query.status = req.query.status;
    if (req.query.type) query.type = req.query.type;

    const goals = await FinancialGoal.find(query).sort({ priority: -1, targetDate: 1 });

    const enriched = goals.map(g => ({
      ...g.toObject(),
      projection: bankingService.calculateGoalProjection(g)
    }));

    res.json({ goals: enriched, count: enriched.length });
  } catch (error) {
    console.error('Error fetching goals:', error.message);
    res.status(500).json({ error: 'Failed to fetch goals', details: error.message });
  }
});

// Get single goal
router.get('/goals/:id', async (req, res) => {
  try {
    const goal = await FinancialGoal.findById(req.params.id);
    if (!goal) return res.status(404).json({ error: 'Goal not found' });

    res.json({
      ...goal.toObject(),
      projection: bankingService.calculateGoalProjection(goal)
    });
  } catch (error) {
    console.error('Error fetching goal:', error.message);
    res.status(500).json({ error: 'Failed to fetch goal', details: error.message });
  }
});

// Create goal
router.post('/goals', async (req, res) => {
  try {
    const { name, description, type, targetAmount, currentAmount, targetDate, priority } = req.body;
    if (!name || !type || !targetAmount) {
      return res.status(400).json({ error: 'Name, type, and targetAmount are required' });
    }

    const goal = new FinancialGoal({
      name,
      description,
      userId: req.user?.id,
      type,
      targetAmount,
      currentAmount: currentAmount || 0,
      targetDate,
      priority: priority || 'medium',
      status: 'active'
    });

    await goal.save();

    res.status(201).json({
      ...goal.toObject(),
      projection: bankingService.calculateGoalProjection(goal)
    });
  } catch (error) {
    console.error('Error creating goal:', error.message);
    res.status(500).json({ error: 'Failed to create goal', details: error.message });
  }
});

// Update goal
router.put('/goals/:id', async (req, res) => {
  try {
    const update = { updatedAt: new Date() };
    const allowed = ['name', 'description', 'type', 'targetAmount', 'currentAmount', 'targetDate', 'priority', 'status'];
    allowed.forEach(field => {
      if (req.body[field] !== undefined) update[field] = req.body[field];
    });

    const goal = await FinancialGoal.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!goal) return res.status(404).json({ error: 'Goal not found' });

    res.json({
      ...goal.toObject(),
      projection: bankingService.calculateGoalProjection(goal)
    });
  } catch (error) {
    console.error('Error updating goal:', error.message);
    res.status(500).json({ error: 'Failed to update goal', details: error.message });
  }
});

// Add contribution to goal
router.post('/goals/:id/contribute', async (req, res) => {
  try {
    const { amount, description } = req.body;
    if (!amount || amount <= 0) return res.status(400).json({ error: 'Valid contribution amount required' });

    const goal = await FinancialGoal.findById(req.params.id);
    if (!goal) return res.status(404).json({ error: 'Goal not found' });

    goal.contributions.push({ amount, date: new Date(), description: description || 'Contribution' });
    goal.currentAmount = (goal.currentAmount || 0) + amount;
    goal.updatedAt = new Date();

    // Check milestones
    if (goal.milestones) {
      goal.milestones.forEach(m => {
        if (!m.achieved && goal.currentAmount >= m.amount) {
          m.achieved = true;
          m.date = new Date();
        }
      });
    }

    // Check completion
    if (goal.currentAmount >= goal.targetAmount) {
      goal.status = 'completed';
    }

    await goal.save();

    res.json({
      ...goal.toObject(),
      projection: bankingService.calculateGoalProjection(goal)
    });
  } catch (error) {
    console.error('Error adding contribution:', error.message);
    res.status(500).json({ error: 'Failed to add contribution', details: error.message });
  }
});

// Delete goal
router.delete('/goals/:id', async (req, res) => {
  try {
    const goal = await FinancialGoal.findByIdAndDelete(req.params.id);
    if (!goal) return res.status(404).json({ error: 'Goal not found' });
    res.json({ message: 'Goal deleted successfully', id: req.params.id });
  } catch (error) {
    console.error('Error deleting goal:', error.message);
    res.status(500).json({ error: 'Failed to delete goal', details: error.message });
  }
});

// ─── Financial Alerts ────────────────────────────────────────────────

// List alerts
router.get('/alerts', async (req, res) => {
  try {
    const query = req.user?.id ? { userId: req.user.id } : {};
    if (req.query.active !== undefined) query.isActive = req.query.active === 'true';
    if (req.query.type) query.type = req.query.type;

    const alerts = await FinancialAlert.find(query).sort({ createdAt: -1 });
    res.json({ alerts, count: alerts.length });
  } catch (error) {
    console.error('Error fetching alerts:', error.message);
    res.status(500).json({ error: 'Failed to fetch alerts', details: error.message });
  }
});

// Create alert
router.post('/alerts', async (req, res) => {
  try {
    const { type, symbol, condition, message } = req.body;
    if (!type) return res.status(400).json({ error: 'Alert type is required' });

    const alert = new FinancialAlert({
      userId: req.user?.id,
      type,
      symbol: symbol ? symbol.toUpperCase() : undefined,
      condition,
      message,
      isActive: true
    });

    await alert.save();
    res.status(201).json(alert);
  } catch (error) {
    console.error('Error creating alert:', error.message);
    res.status(500).json({ error: 'Failed to create alert', details: error.message });
  }
});

// Update alert
router.put('/alerts/:id', async (req, res) => {
  try {
    const update = {};
    if (req.body.isActive !== undefined) update.isActive = req.body.isActive;
    if (req.body.condition) update.condition = req.body.condition;
    if (req.body.message) update.message = req.body.message;

    const alert = await FinancialAlert.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!alert) return res.status(404).json({ error: 'Alert not found' });
    res.json(alert);
  } catch (error) {
    console.error('Error updating alert:', error.message);
    res.status(500).json({ error: 'Failed to update alert', details: error.message });
  }
});

// Delete alert
router.delete('/alerts/:id', async (req, res) => {
  try {
    const alert = await FinancialAlert.findByIdAndDelete(req.params.id);
    if (!alert) return res.status(404).json({ error: 'Alert not found' });
    res.json({ message: 'Alert deleted successfully', id: req.params.id });
  } catch (error) {
    console.error('Error deleting alert:', error.message);
    res.status(500).json({ error: 'Failed to delete alert', details: error.message });
  }
});

// Evaluate all active alerts
router.post('/alerts/evaluate', async (req, res) => {
  try {
    const triggered = await bankingService.evaluateAlerts();
    res.json({ triggered, count: triggered.length });
  } catch (error) {
    console.error('Error evaluating alerts:', error.message);
    res.status(500).json({ error: 'Failed to evaluate alerts', details: error.message });
  }
});

// ─── Market News ─────────────────────────────────────────────────────

router.get('/news', async (req, res) => {
  try {
    const query = {};
    if (req.query.symbol) query.symbols = req.query.symbol.toUpperCase();
    if (req.query.category) query.categories = req.query.category;
    if (req.query.importance) query.importance = req.query.importance;

    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const skip = parseInt(req.query.skip) || 0;

    const [news, total] = await Promise.all([
      MarketNews.find(query).sort({ publishedAt: -1 }).skip(skip).limit(limit),
      MarketNews.countDocuments(query)
    ]);

    res.json({ news, total, limit, skip });
  } catch (error) {
    console.error('Error fetching news:', error.message);
    res.status(500).json({ error: 'Failed to fetch news', details: error.message });
  }
});

// ─── Transaction Analytics ───────────────────────────────────────────

router.get('/transactions/analytics', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const analytics = await bankingService.getTransactionAnalytics(req.user?.id, startDate, endDate);
    res.json(analytics);
  } catch (error) {
    console.error('Error fetching transaction analytics:', error.message);
    res.status(500).json({ error: 'Failed to fetch transaction analytics', details: error.message });
  }
});

// ─── Banking Tools ───────────────────────────────────────────────────

// Loan calculator
router.post('/tools/loan-calculator', (req, res) => {
  try {
    const { principal, annualRate, termMonths, type } = req.body;

    if (!principal || !annualRate || !termMonths) {
      return res.status(400).json({ error: 'principal, annualRate, and termMonths are required' });
    }
    if (principal <= 0 || annualRate <= 0 || termMonths <= 0) {
      return res.status(400).json({ error: 'All values must be positive' });
    }

    const result = bankingService.calculateLoan(principal, annualRate, termMonths, type || 'fixed');
    res.json(result);
  } catch (error) {
    console.error('Error calculating loan:', error.message);
    res.status(500).json({ error: 'Loan calculation failed', details: error.message });
  }
});

// Investment screener
router.get('/tools/screener', async (req, res) => {
  try {
    const criteria = {
      minMarketCap: req.query.minMarketCap ? parseFloat(req.query.minMarketCap) : undefined,
      maxPeRatio: req.query.maxPeRatio ? parseFloat(req.query.maxPeRatio) : undefined,
      minDividendYield: req.query.minDividendYield ? parseFloat(req.query.minDividendYield) : undefined,
      exchange: req.query.exchange,
      limit: req.query.limit ? parseInt(req.query.limit) : 50
    };

    const results = await bankingService.screenStocks(criteria);
    res.json({ results, count: results.length, criteria });
  } catch (error) {
    console.error('Error screening stocks:', error.message);
    res.status(500).json({ error: 'Stock screening failed', details: error.message });
  }
});

// ─── Market Overview ─────────────────────────────────────────────────

router.get('/market/overview', async (req, res) => {
  try {
    const overview = await bankingService.getMarketOverview();
    res.json(overview);
  } catch (error) {
    console.error('Error fetching market overview:', error.message);
    res.status(500).json({ error: 'Failed to fetch market overview', details: error.message });
  }
});

// ─── Dashboard Summary (public, no auth for dashboard rendering) ─────

router.get('/dashboard/summary', async (req, res) => {
  try {
    const [
      portfolioCount,
      goalCount,
      alertCount,
      transactionCount,
      recentQuotes
    ] = await Promise.all([
      Portfolio.countDocuments({ isActive: true }),
      FinancialGoal.countDocuments({ status: 'active' }),
      FinancialAlert.countDocuments({ isActive: true }),
      BankingTransaction.countDocuments(),
      StockQuote.find().sort({ lastUpdated: -1 }).limit(10)
    ]);

    res.json({
      stats: {
        activePortfolios: portfolioCount,
        activeGoals: goalCount,
        activeAlerts: alertCount,
        totalTransactions: transactionCount
      },
      marketSnapshot: recentQuotes.map(q => ({
        symbol: q.symbol,
        price: q.price?.current,
        change: q.price?.change,
        changePercent: q.price?.changePercent
      })),
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error fetching dashboard summary:', error.message);
    res.status(500).json({ error: 'Failed to fetch dashboard summary', details: error.message });
  }
});

module.exports = router;
