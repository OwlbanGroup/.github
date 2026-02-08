/**
 * Enhanced Banking & Financial Services Module
 * Comprehensive banking features including accounts, transactions, investments, and analytics
 */

const {
  BankingTransaction,
  Portfolio,
  FinancialGoal,
  FinancialAlert,
  MarketNews
} = require('./financial-models');
const { FinancialDataManager } = require('./financial-services');

class BankingServicesManager {
  constructor() {
    this.financialManager = new FinancialDataManager();
  }

  // Account Management
  async getAccountBalances(userId, accessToken) {
    try {
      const accounts = await this.financialManager.plaid.getAccounts(accessToken);

      // Calculate totals by account type
      const balances = {
        checking: 0,
        savings: 0,
        investment: 0,
        credit: 0,
        total: 0
      };

      accounts.accounts.forEach(account => {
        const balance = account.balances.current || 0;
        balances.total += balance;

        if (account.type === 'depository') {
          if (account.subtype === 'checking') {
            balances.checking += balance;
          } else if (account.subtype === 'savings') {
            balances.savings += balance;
          }
        } else if (account.type === 'investment') {
          balances.investment += balance;
        } else if (account.type === 'credit') {
          balances.credit += balance;
        }
      });

      return {
        accounts: accounts.accounts,
        balances,
        lastUpdated: new Date()
      };
    } catch (error) {
      console.error('Error fetching account balances:', error.message);
      throw error;
    }
  }

  // Transaction Analytics
  async getTransactionAnalytics(userId, startDate, endDate) {
    try {
      const transactions = await BankingTransaction.find({
        accountId: { $regex: userId },
        date: { $gte: new Date(startDate), $lte: new Date(endDate) }
      });

      const analytics = {
        totalIncome: 0,
        totalExpenses: 0,
        netCashFlow: 0,
        categoryBreakdown: {},
        monthlyTrend: {},
        largestTransactions: [],
        averageTransactionSize: 0,
        transactionCount: transactions.length
      };

      transactions.forEach(tx => {
        const amount = tx.amount;
        const category = tx.category || 'other';
        const month = tx.date.toISOString().substring(0, 7); // YYYY-MM

        // Income vs Expenses
        if (amount > 0) {
          analytics.totalIncome += amount;
        } else {
          analytics.totalExpenses += Math.abs(amount);
        }

        // Category breakdown
        if (!analytics.categoryBreakdown[category]) {
          analytics.categoryBreakdown[category] = 0;
        }
        analytics.categoryBreakdown[category] += Math.abs(amount);

        // Monthly trend
        if (!analytics.monthlyTrend[month]) {
          analytics.monthlyTrend[month] = { income: 0, expenses: 0, net: 0 };
        }
        if (amount > 0) {
          analytics.monthlyTrend[month].income += amount;
        } else {
          analytics.monthlyTrend[month].expenses += Math.abs(amount);
        }
        analytics.monthlyTrend[month].net = analytics.monthlyTrend[month].income - analytics.monthlyTrend[month].expenses;
      });

      analytics.netCashFlow = analytics.totalIncome - analytics.totalExpenses;
      analytics.averageTransactionSize = analytics.netCashFlow / transactions.length;

      // Get largest transactions
      analytics.largestTransactions = transactions
        .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
        .slice(0, 10)
        .map(tx => ({
          description: tx.description,
          amount: tx.amount,
          date: tx.date,
          category: tx.category
        }));

      return analytics;
    } catch (error) {
      console.error('Error calculating transaction analytics:', error.message);
      throw error;
    }
  }

  // Portfolio Management
  async createPortfolio(userId, portfolioData) {
    try {
      const portfolio = new Portfolio({
        userId,
        name: portfolioData.name,
        description: portfolioData.description,
        holdings: portfolioData.holdings || [],
        cashPosition: portfolioData.cashPosition || 0,
        currency: portfolioData.currency || 'USD',
        benchmark: portfolioData.benchmark || { symbol: 'SPY', name: 'S&P 500' }
      });

      await this.updatePortfolioMetrics(portfolio);
      await portfolio.save();

      return portfolio;
    } catch (error) {
      console.error('Error creating portfolio:', error.message);
      throw error;
    }
  }

  async updatePortfolioMetrics(portfolio) {
    let totalValue = portfolio.cashPosition;
    let totalCost = 0;

    // Update each holding with current price
    for (let holding of portfolio.holdings) {
      try {
        const quote = await this.financialManager.getStockQuote(holding.symbol);
        holding.currentPrice = quote.price.current;
        holding.marketValue = holding.shares * holding.currentPrice;
        holding.unrealizedGainLoss = holding.marketValue - (holding.shares * holding.averageCost);

        totalValue += holding.marketValue;
        totalCost += holding.shares * holding.averageCost;
      } catch (error) {
        console.error(`Error updating holding ${holding.symbol}:`, error.message);
      }
    }

    // Calculate weights
    portfolio.holdings.forEach(holding => {
      holding.weight = (holding.marketValue / totalValue) * 100;
    });

    portfolio.totalValue = totalValue;
    portfolio.totalCost = totalCost;
    portfolio.totalGainLoss = totalValue - totalCost;
    portfolio.totalGainLossPercent = ((totalValue - totalCost) / totalCost) * 100;
    portfolio.lastUpdated = new Date();

    return portfolio;
  }

  async getPortfolioPerformance(portfolioId, period = '1y') {
    try {
      const portfolio = await Portfolio.findById(portfolioId);
      if (!portfolio) {
        throw new Error('Portfolio not found');
      }

      await this.updatePortfolioMetrics(portfolio);

      // Calculate performance metrics
      const performance = {
        current: {
          totalValue: portfolio.totalValue,
          totalGainLoss: portfolio.totalGainLoss,
          totalGainLossPercent: portfolio.totalGainLossPercent
        },
        holdings: portfolio.holdings.map(h => ({
          symbol: h.symbol,
          shares: h.shares,
          currentPrice: h.currentPrice,
          marketValue: h.marketValue,
          unrealizedGainLoss: h.unrealizedGainLoss,
          weight: h.weight
        })),
        allocation: {
          stocks: 0,
          cash: portfolio.cashPosition,
          totalValue: portfolio.totalValue
        },
        riskMetrics: portfolio.riskMetrics || {},
        lastUpdated: portfolio.lastUpdated
      };

      performance.allocation.stocks = portfolio.totalValue - portfolio.cashPosition;
      performance.allocation.stocksPercent = (performance.allocation.stocks / portfolio.totalValue) * 100;
      performance.allocation.cashPercent = (performance.allocation.cash / portfolio.totalValue) * 100;

      return performance;
    } catch (error) {
      console.error('Error getting portfolio performance:', error.message);
      throw error;
    }
  }

  // Financial Goals Management
  async createFinancialGoal(userId, goalData) {
    try {
      const goal = new FinancialGoal({
        userId,
        name: goalData.name,
        description: goalData.description,
        type: goalData.type,
        targetAmount: goalData.targetAmount,
        currentAmount: goalData.currentAmount || 0,
        targetDate: new Date(goalData.targetDate),
        priority: goalData.priority || 'medium'
      });

      // Calculate initial progress
      this.updateGoalProgress(goal);
      await goal.save();

      return goal;
    } catch (error) {
      console.error('Error creating financial goal:', error.message);
      throw error;
    }
  }

  updateGoalProgress(goal) {
    const progress = (goal.currentAmount / goal.targetAmount) * 100;
    const remainingAmount = goal.targetAmount - goal.currentAmount;

    // Calculate months remaining
    const today = new Date();
    const targetDate = new Date(goal.targetDate);
    const monthsRemaining = Math.max(0,
      (targetDate.getFullYear() - today.getFullYear()) * 12 +
      (targetDate.getMonth() - today.getMonth())
    );

    // Project completion date based on current progress
    const monthlyRate = goal.contributions.length > 0
      ? goal.contributions.reduce((sum, c) => sum + c.amount, 0) / goal.contributions.length
      : 0;

    const projectedMonths = monthlyRate > 0 ? remainingAmount / monthlyRate : monthsRemaining;
    const projectedCompletionDate = new Date(today);
    projectedCompletionDate.setMonth(projectedCompletionDate.getMonth() + projectedMonths);

    goal.progress = {
      percentage: progress,
      remainingAmount,
      monthsRemaining,
      projectedCompletionDate
    };

    return goal;
  }

  async addGoalContribution(goalId, amount, description) {
    try {
      const goal = await FinancialGoal.findById(goalId);
      if (!goal) {
        throw new Error('Goal not found');
      }

      goal.contributions.push({
        amount,
        date: new Date(),
        description
      });

      goal.currentAmount += amount;
      this.updateGoalProgress(goal);

      // Check if goal is completed
      if (goal.currentAmount >= goal.targetAmount) {
        goal.status = 'completed';
      }

      await goal.save();
      return goal;
    } catch (error) {
      console.error('Error adding goal contribution:', error.message);
      throw error;
    }
  }

  // Financial Alerts & Notifications
  async createAlert(userId, alertData) {
    try {
      const alert = new FinancialAlert({
        userId,
        type: alertData.type,
        symbol: alertData.symbol,
        condition: alertData.condition,
        message: alertData.message
      });

      await alert.save();
      return alert;
    } catch (error) {
      console.error('Error creating alert:', error.message);
      throw error;
    }
  }

  async checkAlerts(userId) {
    try {
      const alerts = await FinancialAlert.find({ userId, isActive: true });
      const triggeredAlerts = [];

      for (const alert of alerts) {
        try {
          let shouldTrigger = false;

          if (alert.type === 'price' && alert.symbol) {
            const quote = await this.financialManager.getStockQuote(alert.symbol);
            const currentPrice = quote.price.current;
            const targetValue = alert.condition.value;

            switch (alert.condition.operator) {
              case 'greater_than':
                shouldTrigger = currentPrice > targetValue;
                break;
              case 'less_than':
                shouldTrigger = currentPrice < targetValue;
                break;
              case 'equal_to':
                shouldTrigger = Math.abs(currentPrice - targetValue) < 0.01;
                break;
            }
          }

          if (shouldTrigger) {
            alert.triggeredAt = new Date();
            alert.isActive = false;
            await alert.save();
            triggeredAlerts.push(alert);
          }

          alert.lastChecked = new Date();
          await alert.save();
        } catch (error) {
          console.error(`Error checking alert ${alert._id}:`, error.message);
        }
      }

      return triggeredAlerts;
    } catch (error) {
      console.error('Error checking alerts:', error.message);
      throw error;
    }
  }

  // Market News & Sentiment Analysis
  async getMarketNews(symbols = [], categories = [], limit = 20) {
    try {
      const query = {};

      if (symbols.length > 0) {
        query.symbols = { $in: symbols };
      }

      if (categories.length > 0) {
        query.categories = { $in: categories };
      }

      const news = await MarketNews.find(query)
        .sort({ publishedAt: -1 })
        .limit(limit);

      return news;
    } catch (error) {
      console.error('Error fetching market news:', error.message);
      throw error;
    }
  }

  // Banking Dashboard Metrics
  async getDashboardMetrics(userId, accessToken) {
    try {
      const [balances, portfolios, goals, alerts] = await Promise.all([
        this.getAccountBalances(userId, accessToken).catch(() => ({ balances: { total: 0 }, accounts: [] })),
        Portfolio.find({ userId, isActive: true }),
        FinancialGoal.find({ userId, status: 'active' }),
        FinancialAlert.find({ userId, isActive: true })
      ]);

      // Calculate total net worth
      const totalPortfolioValue = portfolios.reduce((sum, p) => sum + p.totalValue, 0);
      const netWorth = balances.balances.total + totalPortfolioValue;

      // Calculate goal progress
      const goalsProgress = goals.map(goal => ({
        name: goal.name,
        progress: goal.progress.percentage,
        remaining: goal.progress.remainingAmount,
        priority: goal.priority
      }));

      return {
        netWorth,
        accounts: {
          total: balances.balances.total,
          checking: balances.balances.checking,
          savings: balances.balances.savings,
          investment: balances.balances.investment,
          credit: balances.balances.credit
        },
        portfolios: {
          count: portfolios.length,
          totalValue: totalPortfolioValue,
          totalGainLoss: portfolios.reduce((sum, p) => sum + p.totalGainLoss, 0)
        },
        goals: {
          count: goals.length,
          progress: goalsProgress,
          totalTarget: goals.reduce((sum, g) => sum + g.targetAmount, 0),
          totalCurrent: goals.reduce((sum, g) => sum + g.currentAmount, 0)
        },
        alerts: {
          active: alerts.length
        },
        lastUpdated: new Date()
      };
    } catch (error) {
      console.error('Error getting dashboard metrics:', error.message);
      throw error;
    }
  }

  // Investment Recommendations
  async getInvestmentRecommendations(userId, riskTolerance = 'medium') {
    try {
      // Get popular stocks and their metrics
      const symbols = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'TSLA', 'META', 'JPM', 'V', 'WMT'];
      const recommendations = [];

      for (const symbol of symbols) {
        try {
          const [quote, metrics] = await Promise.all([
            this.financialManager.getStockQuote(symbol),
            this.financialManager.getFinancialMetrics(symbol)
          ]);

          // Simple scoring based on financial health
          let score = 0;
          if (metrics.metrics.returnOnEquity > 15) score += 2;
          if (metrics.metrics.debtToEquity < 2) score += 2;
          if (quote.price.changePercent > 0) score += 1;
          if (metrics.metrics.freeCashFlow > 0) score += 1;

          recommendations.push({
            symbol,
            companyName: quote.companyName || symbol,
            currentPrice: quote.price.current,
            changePercent: quote.price.changePercent,
            marketCap: quote.marketCap,
            peRatio: quote.peRatio,
            metrics: {
              roe: metrics.metrics.returnOnEquity,
              debtToEquity: metrics.metrics.debtToEquity,
              freeCashFlow: metrics.metrics.freeCashFlow
            },
            score,
            recommendation: score >= 4 ? 'buy' : score >= 2 ? 'hold' : 'watch'
          });
        } catch (error) {
          console.error(`Error analyzing ${symbol}:`, error.message);
        }
      }

      // Sort by score
      recommendations.sort((a, b) => b.score - a.score);

      return {
        recommendations: recommendations.slice(0, 5),
        riskTolerance,
        timestamp: new Date()
      };
    } catch (error) {
      console.error('Error generating investment recommendations:', error.message);
      throw error;
    }
  }

  // Helper Methods for API Endpoints
  async getPortfolios(userId) {
    try {
      const portfolios = await Portfolio.find({ userId, isActive: true });
      return portfolios;
    } catch (error) {
      console.error('Error fetching portfolios:', error.message);
      throw error;
    }
  }

  async getGoals(userId) {
    try {
      const goals = await FinancialGoal.find({ userId, status: 'active' });
      return goals;
    } catch (error) {
      console.error('Error fetching goals:', error.message);
      throw error;
    }
  }

  async getAlerts(userId) {
    try {
      const alerts = await FinancialAlert.find({ userId });
      return alerts;
    } catch (error) {
      console.error('Error fetching alerts:', error.message);
      throw error;
    }
  }

  // Cash Flow Analysis
  async getCashFlowAnalysis(userId, period = '6m') {
    try {
      const monthsAgo = period === '6m' ? 6 : period === '1y' ? 12 : 3;
      const startDate = new Date();
      startDate.setMonth(startDate.getMonth() - monthsAgo);

      const transactions = await BankingTransaction.find({
        accountId: { $regex: userId },
        date: { $gte: startDate }
      }).sort({ date: 1 });

      const monthlyCashFlow = {};

      transactions.forEach(tx => {
        const month = tx.date.toISOString().substring(0, 7);

        if (!monthlyCashFlow[month]) {
          monthlyCashFlow[month] = {
            income: 0,
            expenses: 0,
            investments: 0,
            net: 0
          };
        }

        if (tx.category === 'income' || tx.amount > 0) {
          monthlyCashFlow[month].income += tx.amount;
        } else if (tx.category === 'investment') {
          monthlyCashFlow[month].investments += Math.abs(tx.amount);
        } else {
          monthlyCashFlow[month].expenses += Math.abs(tx.amount);
        }

        monthlyCashFlow[month].net = monthlyCashFlow[month].income -
                                     monthlyCashFlow[month].expenses -
                                     monthlyCashFlow[month].investments;
      });

      // Calculate averages and trends
      const months = Object.keys(monthlyCashFlow);
      const avgIncome = months.reduce((sum, m) => sum + monthlyCashFlow[m].income, 0) / months.length;
      const avgExpenses = months.reduce((sum, m) => sum + monthlyCashFlow[m].expenses, 0) / months.length;
      const avgNet = months.reduce((sum, m) => sum + monthlyCashFlow[m].net, 0) / months.length;

      return {
        monthly: monthlyCashFlow,
        averages: {
          income: avgIncome,
          expenses: avgExpenses,
          net: avgNet,
          savingsRate: (avgNet / avgIncome) * 100
        },
        period,
        timestamp: new Date()
      };
    } catch (error) {
      console.error('Error analyzing cash flow:', error.message);
      throw error;
    }
  }
}

module.exports = { BankingServicesManager };
