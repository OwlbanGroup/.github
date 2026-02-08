/**
 * Revenue Services Module
 * Comprehensive revenue tracking, analytics, forecasting and reporting
 */

const { StockQuote, FinancialMetrics } = require('./financial-models');

/**
 * Revenue Analytics Service
 * Provides advanced revenue tracking and analysis capabilities
 */
class RevenueAnalyticsService {
  constructor(financialManager) {
    this.financialManager = financialManager;
  }

  /**
   * Get comprehensive revenue analytics for a company
   */
  async getRevenueAnalytics(symbol, options = {}) {
    const {
      includeForecast = true,
      includeTrends = true,
      includeComparison = true,
      period = 'quarterly'
    } = options;

    try {
      const metrics = await this.financialManager.getFinancialMetrics(symbol);
      const stockData = await this.financialManager.getStockQuote(symbol);

      const analytics = {
        symbol: symbol.toUpperCase(),
        currentMetrics: {
          revenue: metrics.metrics.revenue,
          grossProfit: metrics.metrics.grossProfit,
          netIncome: metrics.metrics.netIncome,
          ebitda: metrics.metrics.ebitda,
          profitMargin: (metrics.metrics.netIncome / metrics.metrics.revenue) * 100,
          grossMargin: (metrics.metrics.grossProfit / metrics.metrics.revenue) * 100,
          operatingCashFlow: metrics.metrics.operatingCashFlow,
          freeCashFlow: metrics.metrics.freeCashFlow
        },
        growth: {
          revenueGrowth: await this.calculateGrowthRate(symbol, 'revenue'),
          profitGrowth: await this.calculateGrowthRate(symbol, 'netIncome'),
          ebitdaGrowth: await this.calculateGrowthRate(symbol, 'ebitda')
        },
        efficiency: {
          returnOnEquity: metrics.metrics.returnOnEquity,
          returnOnAssets: metrics.metrics.returnOnAssets,
          assetTurnover: metrics.metrics.revenue / metrics.metrics.totalAssets,
          operatingEfficiency: metrics.metrics.ebitda / metrics.metrics.revenue
        },
        valuation: {
          marketCap: stockData.marketCap || 0,
          priceToSales: (stockData.marketCap || 0) / metrics.metrics.revenue,
          evToRevenue: this.calculateEVToRevenue(stockData, metrics),
          evToEbitda: this.calculateEVToEBITDA(stockData, metrics)
        },
        timestamp: new Date().toISOString()
      };

      if (includeForecast) {
        analytics.forecast = await this.generateRevenueForecast(symbol, metrics);
      }

      if (includeTrends) {
        analytics.trends = await this.analyzeTrends(symbol);
      }

      if (includeComparison) {
        analytics.industryComparison = await this.compareToIndustry(symbol, metrics);
      }

      return analytics;
    } catch (error) {
      console.error(`Error generating revenue analytics for ${symbol}:`, error.message);
      throw error;
    }
  }

  /**
   * Calculate growth rate (YoY or QoQ)
   */
  async calculateGrowthRate(symbol, metric) {
    // Mock implementation - in production, fetch historical data
    // This would query time-series data from database
    const growthRates = {
      'AAPL': { revenue: 8.5, netIncome: 12.3, ebitda: 10.2 },
      'MSFT': { revenue: 12.1, netIncome: 15.7, ebitda: 14.3 },
      'GOOGL': { revenue: 10.8, netIncome: 9.4, ebitda: 11.6 },
      'AMZN': { revenue: 11.2, netIncome: -2.1, ebitda: 8.9 },
      'META': { revenue: 22.1, netIncome: 35.2, ebitda: 28.4 }
    };

    return growthRates[symbol]?.[metric] || 0;
  }

  /**
   * Calculate Enterprise Value to Revenue ratio
   */
  calculateEVToRevenue(stockData, metrics) {
    const marketCap = stockData.marketCap || 0;
    const totalDebt = metrics.metrics.totalLiabilities * 0.4; // Estimate debt as 40% of liabilities
    const cash = metrics.metrics.totalAssets * 0.1; // Estimate cash as 10% of assets
    const enterpriseValue = marketCap + totalDebt - cash;

    return enterpriseValue / metrics.metrics.revenue;
  }

  /**
   * Calculate Enterprise Value to EBITDA ratio
   */
  calculateEVToEBITDA(stockData, metrics) {
    const marketCap = stockData.marketCap || 0;
    const totalDebt = metrics.metrics.totalLiabilities * 0.4;
    const cash = metrics.metrics.totalAssets * 0.1;
    const enterpriseValue = marketCap + totalDebt - cash;

    return enterpriseValue / metrics.metrics.ebitda;
  }

  /**
   * Generate revenue forecast using simple linear regression
   */
  async generateRevenueForecast(symbol, currentMetrics) {
    const currentRevenue = currentMetrics.metrics.revenue;
    const growthRate = await this.calculateGrowthRate(symbol, 'revenue');

    const quarters = [];
    for (let i = 1; i <= 4; i++) {
      const forecastRevenue = currentRevenue * Math.pow(1 + (growthRate / 100), i / 4);
      quarters.push({
        quarter: `Q${i}`,
        forecastedRevenue: Math.round(forecastRevenue),
        confidence: Math.max(95 - (i * 5), 70), // Decreasing confidence
        range: {
          low: Math.round(forecastRevenue * 0.9),
          high: Math.round(forecastRevenue * 1.1)
        }
      });
    }

    return {
      method: 'growth-based',
      baseRevenue: currentRevenue,
      assumedGrowthRate: growthRate,
      quarters,
      yearlyForecast: Math.round(currentRevenue * (1 + growthRate / 100))
    };
  }

  /**
   * Analyze revenue trends
   */
  async analyzeTrends(symbol) {
    // Mock trend data - in production, analyze historical data
    return {
      direction: 'upward',
      strength: 'strong',
      volatility: 'low',
      seasonality: 'detected',
      momentum: {
        shortTerm: 'positive',
        mediumTerm: 'positive',
        longTerm: 'positive'
      },
      keyDrivers: [
        'Market expansion',
        'Product innovation',
        'Operational efficiency'
      ]
    };
  }

  /**
   * Compare to industry benchmarks
   */
  async compareToIndustry(symbol, metrics) {
    // Industry averages - in production, fetch from industry database
    const industryAverages = {
      profitMargin: 15.5,
      grossMargin: 42.0,
      returnOnEquity: 18.2,
      returnOnAssets: 8.5,
      debtToEquity: 0.85
    };

    const companyMetrics = {
      profitMargin: (metrics.metrics.netIncome / metrics.metrics.revenue) * 100,
      grossMargin: (metrics.metrics.grossProfit / metrics.metrics.revenue) * 100,
      returnOnEquity: metrics.metrics.returnOnEquity,
      returnOnAssets: metrics.metrics.returnOnAssets,
      debtToEquity: metrics.metrics.debtToEquity
    };

    const comparison = {};
    for (const [key, industryValue] of Object.entries(industryAverages)) {
      const companyValue = companyMetrics[key];
      const difference = companyValue - industryValue;
      const percentDiff = (difference / industryValue) * 100;

      comparison[key] = {
        company: companyValue,
        industry: industryValue,
        difference,
        percentDifference: percentDiff,
        performance: percentDiff > 10 ? 'outperforming' : percentDiff < -10 ? 'underperforming' : 'average'
      };
    }

    return comparison;
  }

  /**
   * Get multi-company revenue comparison
   */
  async compareMultipleCompanies(symbols) {
    const comparisons = [];

    for (const symbol of symbols) {
      try {
        const analytics = await this.getRevenueAnalytics(symbol, {
          includeForecast: false,
          includeTrends: false,
          includeComparison: false
        });

        comparisons.push({
          symbol,
          revenue: analytics.currentMetrics.revenue,
          profitMargin: analytics.currentMetrics.profitMargin,
          growth: analytics.growth.revenueGrowth,
          roe: analytics.efficiency.returnOnEquity,
          roa: analytics.efficiency.returnOnAssets
        });
      } catch (error) {
        console.error(`Error fetching data for ${symbol}:`, error.message);
      }
    }

    // Calculate rankings
    comparisons.sort((a, b) => b.revenue - a.revenue);
    comparisons.forEach((company, index) => {
      company.revenueRank = index + 1;
    });

    comparisons.sort((a, b) => b.growth - a.growth);
    comparisons.forEach((company, index) => {
      company.growthRank = index + 1;
    });

    comparisons.sort((a, b) => b.profitMargin - a.profitMargin);
    comparisons.forEach((company, index) => {
      company.profitabilityRank = index + 1;
    });

    return {
      companies: comparisons,
      summary: {
        totalCompanies: comparisons.length,
        totalRevenue: comparisons.reduce((sum, c) => sum + c.revenue, 0),
        avgProfitMargin: comparisons.reduce((sum, c) => sum + c.profitMargin, 0) / comparisons.length,
        avgGrowth: comparisons.reduce((sum, c) => sum + c.growth, 0) / comparisons.length
      }
    };
  }

  /**
   * Generate revenue alert based on thresholds
   */
  async checkRevenueAlerts(symbol, thresholds = {}) {
    const {
      minGrowthRate = 0,
      minProfitMargin = 0,
      maxDebtToEquity = 2.0,
      minROE = 0
    } = thresholds;

    const analytics = await this.getRevenueAnalytics(symbol, {
      includeForecast: false,
      includeTrends: false,
      includeComparison: false
    });

    const alerts = [];

    if (analytics.growth.revenueGrowth < minGrowthRate) {
      alerts.push({
        type: 'warning',
        category: 'growth',
        message: `Revenue growth (${analytics.growth.revenueGrowth.toFixed(2)}%) below threshold (${minGrowthRate}%)`,
        severity: 'medium',
        value: analytics.growth.revenueGrowth,
        threshold: minGrowthRate
      });
    }

    if (analytics.currentMetrics.profitMargin < minProfitMargin) {
      alerts.push({
        type: 'warning',
        category: 'profitability',
        message: `Profit margin (${analytics.currentMetrics.profitMargin.toFixed(2)}%) below threshold (${minProfitMargin}%)`,
        severity: 'high',
        value: analytics.currentMetrics.profitMargin,
        threshold: minProfitMargin
      });
    }

    if (analytics.efficiency.returnOnEquity < minROE) {
      alerts.push({
        type: 'warning',
        category: 'efficiency',
        message: `Return on Equity (${analytics.efficiency.returnOnEquity.toFixed(2)}%) below threshold (${minROE}%)`,
        severity: 'medium',
        value: analytics.efficiency.returnOnEquity,
        threshold: minROE
      });
    }

    // Positive alerts
    if (analytics.growth.revenueGrowth > 20) {
      alerts.push({
        type: 'success',
        category: 'growth',
        message: `Strong revenue growth detected: ${analytics.growth.revenueGrowth.toFixed(2)}%`,
        severity: 'info',
        value: analytics.growth.revenueGrowth
      });
    }

    return {
      symbol,
      alertCount: alerts.length,
      alerts,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Generate comprehensive revenue report
   */
  async generateRevenueReport(symbols, format = 'json') {
    const reportData = {
      reportId: `REV-${Date.now()}`,
      generatedAt: new Date().toISOString(),
      companies: [],
      aggregate: {
        totalRevenue: 0,
        totalNetIncome: 0,
        avgProfitMargin: 0,
        avgGrowthRate: 0,
        totalMarketCap: 0
      },
      topPerformers: {
        byRevenue: null,
        byGrowth: null,
        byProfitability: null
      }
    };

    // Fetch data for all companies
    for (const symbol of symbols) {
      try {
        const analytics = await this.getRevenueAnalytics(symbol);
        reportData.companies.push({
          symbol,
          analytics
        });
      } catch (error) {
        console.error(`Error in report for ${symbol}:`, error.message);
      }
    }

    // Calculate aggregates
    reportData.aggregate.totalRevenue = reportData.companies.reduce(
      (sum, c) => sum + c.analytics.currentMetrics.revenue, 0
    );
    reportData.aggregate.totalNetIncome = reportData.companies.reduce(
      (sum, c) => sum + c.analytics.currentMetrics.netIncome, 0
    );
    reportData.aggregate.avgProfitMargin = reportData.companies.reduce(
      (sum, c) => sum + c.analytics.currentMetrics.profitMargin, 0
    ) / reportData.companies.length;
    reportData.aggregate.avgGrowthRate = reportData.companies.reduce(
      (sum, c) => sum + c.analytics.growth.revenueGrowth, 0
    ) / reportData.companies.length;
    reportData.aggregate.totalMarketCap = reportData.companies.reduce(
      (sum, c) => sum + (c.analytics.valuation.marketCap || 0), 0
    );

    // Identify top performers
    const byRevenue = [...reportData.companies].sort(
      (a, b) => b.analytics.currentMetrics.revenue - a.analytics.currentMetrics.revenue
    );
    const byGrowth = [...reportData.companies].sort(
      (a, b) => b.analytics.growth.revenueGrowth - a.analytics.growth.revenueGrowth
    );
    const byProfitability = [...reportData.companies].sort(
      (a, b) => b.analytics.currentMetrics.profitMargin - a.analytics.currentMetrics.profitMargin
    );

    reportData.topPerformers = {
      byRevenue: byRevenue.slice(0, 3).map(c => ({
        symbol: c.symbol,
        revenue: c.analytics.currentMetrics.revenue
      })),
      byGrowth: byGrowth.slice(0, 3).map(c => ({
        symbol: c.symbol,
        growth: c.analytics.growth.revenueGrowth
      })),
      byProfitability: byProfitability.slice(0, 3).map(c => ({
        symbol: c.symbol,
        profitMargin: c.analytics.currentMetrics.profitMargin
      }))
    };

    if (format === 'csv') {
      return this.convertToCSV(reportData);
    }

    return reportData;
  }

  /**
   * Convert report data to CSV format
   */
  convertToCSV(reportData) {
    const headers = [
      'Symbol',
      'Revenue',
      'Gross Profit',
      'Net Income',
      'Profit Margin %',
      'Revenue Growth %',
      'ROE %',
      'ROA %',
      'Market Cap'
    ];

    const rows = reportData.companies.map(company => [
      company.symbol,
      company.analytics.currentMetrics.revenue,
      company.analytics.currentMetrics.grossProfit,
      company.analytics.currentMetrics.netIncome,
      company.analytics.currentMetrics.profitMargin.toFixed(2),
      company.analytics.growth.revenueGrowth.toFixed(2),
      company.analytics.efficiency.returnOnEquity.toFixed(2),
      company.analytics.efficiency.returnOnAssets.toFixed(2),
      company.analytics.valuation.marketCap || 0
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    return csvContent;
  }

  /**
   * Get real-time revenue KPIs
   */
  async getRevenueKPIs(symbols) {
    const kpis = {
      timestamp: new Date().toISOString(),
      symbols,
      metrics: {
        totalRevenue: 0,
        totalProfit: 0,
        avgProfitMargin: 0,
        avgGrowthRate: 0,
        totalFreeCashFlow: 0,
        avgROE: 0
      },
      performance: {
        profitableCompanies: 0,
        growingCompanies: 0,
        highROECompanies: 0
      },
      companies: []
    };

    for (const symbol of symbols) {
      try {
        const analytics = await this.getRevenueAnalytics(symbol, {
          includeForecast: false,
          includeTrends: false,
          includeComparison: false
        });

        kpis.companies.push({
          symbol,
          revenue: analytics.currentMetrics.revenue,
          netIncome: analytics.currentMetrics.netIncome,
          profitMargin: analytics.currentMetrics.profitMargin,
          growth: analytics.growth.revenueGrowth,
          roe: analytics.efficiency.returnOnEquity
        });

        kpis.metrics.totalRevenue += analytics.currentMetrics.revenue;
        kpis.metrics.totalProfit += analytics.currentMetrics.netIncome;
        kpis.metrics.totalFreeCashFlow += analytics.currentMetrics.freeCashFlow;

        if (analytics.currentMetrics.netIncome > 0) {
          kpis.performance.profitableCompanies++;
        }
        if (analytics.growth.revenueGrowth > 0) {
          kpis.performance.growingCompanies++;
        }
        if (analytics.efficiency.returnOnEquity > 15) {
          kpis.performance.highROECompanies++;
        }
      } catch (error) {
        console.error(`Error fetching KPIs for ${symbol}:`, error.message);
      }
    }

    kpis.metrics.avgProfitMargin = kpis.companies.reduce((sum, c) => sum + c.profitMargin, 0) / kpis.companies.length;
    kpis.metrics.avgGrowthRate = kpis.companies.reduce((sum, c) => sum + c.growth, 0) / kpis.companies.length;
    kpis.metrics.avgROE = kpis.companies.reduce((sum, c) => sum + c.roe, 0) / kpis.companies.length;

    return kpis;
  }
}

module.exports = {
  RevenueAnalyticsService
};
