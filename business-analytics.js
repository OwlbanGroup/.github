/**
 * Business Analytics & AI Advisory Module
 * AI-powered insights, predictions, and recommendations for business operations
 */

const { logger } = require('./logger');
const {
  BusinessEntity,
  Invoice,
  FundingApplication,
  Payroll,
  BusinessBankAccount,
  ComplianceTracker
} = require('./business-services');

class BusinessAnalyticsService {
  /**
   * Generate comprehensive business dashboard metrics
   */
  async getBusinessMetrics(businessId, timeframe = 'monthly') {
    try {
      const business = await BusinessEntity.findById(businessId);
      if (!business) throw new Error('Business not found');

      const dateRange = this.getDateRange(timeframe);

      // Financial metrics
      const revenue = await this.calculateRevenue(businessId, dateRange);
      const expenses = await this.calculateExpenses(businessId, dateRange);
      const profitMargin = revenue.total > 0 ? ((revenue.total - expenses.total) / revenue.total * 100).toFixed(2) : 0;

      // Cash flow
      const cashFlow = await this.calculateCashFlow(businessId, dateRange);

      // Invoice metrics
      const invoiceMetrics = await this.getInvoiceMetrics(businessId, dateRange);

      // Funding metrics
      const fundingMetrics = await this.getFundingMetrics(businessId);

      // Compliance score
      const complianceScore = await this.calculateComplianceScore(businessId);

      // AI predictions
      const predictions = await this.generatePredictions(businessId);

      return {
        businessInfo: {
          name: business.businessName,
          entityType: business.entityType,
          status: business.status,
          age: this.calculateBusinessAge(business.registrationDate)
        },
        financials: {
          revenue,
          expenses,
          profitMargin,
          cashFlow
        },
        invoices: invoiceMetrics,
        funding: fundingMetrics,
        compliance: complianceScore,
        predictions,
        generatedAt: new Date()
      };
    } catch (error) {
      logger.error('Business metrics error:', error);
      throw error;
    }
  }

  getDateRange(timeframe) {
    const now = new Date();
    let startDate;

    switch (timeframe) {
      case 'weekly':
        startDate = new Date(now.setDate(now.getDate() - 7));
        break;
      case 'monthly':
        startDate = new Date(now.setMonth(now.getMonth() - 1));
        break;
      case 'quarterly':
        startDate = new Date(now.setMonth(now.getMonth() - 3));
        break;
      case 'yearly':
        startDate = new Date(now.setFullYear(now.getFullYear() - 1));
        break;
      default:
        startDate = new Date(now.setMonth(now.getMonth() - 1));
    }

    return { startDate, endDate: new Date() };
  }

  async calculateRevenue(businessId, dateRange) {
    const { startDate, endDate } = dateRange;

    const paidInvoices = await Invoice.find({
      businessId,
      status: 'paid',
      paidDate: { $gte: startDate, $lte: endDate }
    });

    const total = paidInvoices.reduce((sum, inv) => sum + inv.total, 0);
    const count = paidInvoices.length;
    const average = count > 0 ? total / count : 0;

    // Calculate growth
    const previousPeriod = this.getPreviousPeriod(dateRange);
    const previousInvoices = await Invoice.find({
      businessId,
      status: 'paid',
      paidDate: { $gte: previousPeriod.startDate, $lte: previousPeriod.endDate }
    });

    const previousTotal = previousInvoices.reduce((sum, inv) => sum + inv.total, 0);
    const growth = previousTotal > 0 ? ((total - previousTotal) / previousTotal * 100).toFixed(2) : 0;

    return {
      total,
      count,
      average: parseFloat(average.toFixed(2)),
      growth: parseFloat(growth),
      invoices: paidInvoices
    };
  }

  async calculateExpenses(businessId, dateRange) {
    const { startDate, endDate } = dateRange;

    // Calculate payroll expenses
    const payrolls = await Payroll.find({
      businessId,
      status: 'completed',
      payDate: { $gte: startDate, $lte: endDate }
    });

    const payrollTotal = payrolls.reduce((sum, pr) => sum + pr.totalNet, 0);

    // In production, add other expense categories
    const total = payrollTotal;

    return {
      total,
      breakdown: {
        payroll: payrollTotal,
        operating: 0,
        marketing: 0,
        other: 0
      }
    };
  }

  async calculateCashFlow(businessId, dateRange) {
    const accounts = await BusinessBankAccount.find({ businessId });
    const totalBalance = accounts.reduce((sum, acc) => sum + acc.balance, 0);

    const revenue = await this.calculateRevenue(businessId, dateRange);
    const expenses = await this.calculateExpenses(businessId, dateRange);
    const netCashFlow = revenue.total - expenses.total;

    // Calculate runway (months of expenses covered by current balance)
    const monthlyBurnRate = expenses.total;
    const runway = monthlyBurnRate > 0 ? (totalBalance / monthlyBurnRate).toFixed(1) : 'Infinite';

    return {
      currentBalance: totalBalance,
      inflow: revenue.total,
      outflow: expenses.total,
      netCashFlow,
      runway
    };
  }

  async getInvoiceMetrics(businessId, dateRange) {
    const { startDate, endDate } = dateRange;

    const allInvoices = await Invoice.find({
      businessId,
      issueDate: { $gte: startDate, $lte: endDate }
    });

    const paid = allInvoices.filter(inv => inv.status === 'paid').length;
    const overdue = allInvoices.filter(inv => inv.status === 'overdue' || (inv.dueDate < new Date() && inv.status !== 'paid')).length;
    const pending = allInvoices.filter(inv => ['sent', 'viewed'].includes(inv.status)).length;

    const totalOutstanding = allInvoices
      .filter(inv => inv.status !== 'paid')
      .reduce((sum, inv) => sum + inv.total, 0);

    // Calculate average payment time
    const paidInvoices = allInvoices.filter(inv => inv.status === 'paid' && inv.paidDate);
    const paymentTimes = paidInvoices.map(inv => {
      return (new Date(inv.paidDate) - new Date(inv.issueDate)) / (1000 * 60 * 60 * 24);
    });
    const avgPaymentTime = paymentTimes.length > 0
      ? (paymentTimes.reduce((sum, time) => sum + time, 0) / paymentTimes.length).toFixed(1)
      : 0;

    return {
      total: allInvoices.length,
      paid,
      overdue,
      pending,
      totalOutstanding,
      averagePaymentTime: parseFloat(avgPaymentTime),
      collectionRate: allInvoices.length > 0 ? ((paid / allInvoices.length) * 100).toFixed(2) : 0
    };
  }

  async getFundingMetrics(businessId) {
    const applications = await FundingApplication.find({ businessId });

    const totalRequested = applications.reduce((sum, app) => sum + app.amountRequested, 0);
    const totalApproved = applications.filter(app => app.status === 'approved' || app.status === 'funded')
      .reduce((sum, app) => sum + app.amountApproved, 0);
    const totalFunded = applications.filter(app => app.status === 'funded')
      .reduce((sum, app) => sum + app.amountApproved, 0);

    const approvalRate = applications.length > 0
      ? ((applications.filter(app => ['approved', 'funded'].includes(app.status)).length / applications.length) * 100).toFixed(2)
      : 0;

    return {
      totalApplications: applications.length,
      totalRequested,
      totalApproved,
      totalFunded,
      approvalRate: parseFloat(approvalRate),
      activeApplications: applications.filter(app => ['submitted', 'under-review'].includes(app.status)).length
    };
  }

  async calculateComplianceScore(businessId) {
    const allCompliance = await ComplianceTracker.find({ businessId });
    const completed = allCompliance.filter(c => c.status === 'completed').length;
    const overdue = allCompliance.filter(c => c.status === 'overdue').length;

    const score = allCompliance.length > 0
      ? Math.max(0, ((completed - overdue * 2) / allCompliance.length) * 100).toFixed(2)
      : 100;

    const upcoming = await ComplianceTracker.find({
      businessId,
      status: { $in: ['pending', 'in-progress'] },
      dueDate: { $gte: new Date(), $lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }
    }).sort({ dueDate: 1 });

    return {
      score: parseFloat(score),
      total: allCompliance.length,
      completed,
      overdue,
      upcomingCount: upcoming.length,
      upcomingDeadlines: upcoming.slice(0, 5).map(c => ({
        title: c.title,
        dueDate: c.dueDate,
        priority: c.priority
      }))
    };
  }

  calculateBusinessAge(registrationDate) {
    const age = (new Date() - new Date(registrationDate)) / (1000 * 60 * 60 * 24 * 365);
    return parseFloat(age.toFixed(2));
  }

  getPreviousPeriod(dateRange) {
    const duration = dateRange.endDate - dateRange.startDate;
    return {
      startDate: new Date(dateRange.startDate - duration),
      endDate: dateRange.startDate
    };
  }

  /**
   * AI-Powered Business Predictions
   */
  async generatePredictions(businessId) {
    try {
      // Revenue forecast
      const revenueForecast = await this.forecastRevenue(businessId);

      // Cash flow prediction
      const cashFlowPrediction = await this.predictCashFlow(businessId);

      // Business health score
      const healthScore = await this.calculateHealthScore(businessId);

      // Growth recommendations
      const recommendations = await this.generateRecommendations(businessId);

      return {
        revenueForecast,
        cashFlowPrediction,
        healthScore,
        recommendations
      };
    } catch (error) {
      logger.error('Prediction generation error:', error);
      return null;
    }
  }

  async forecastRevenue(businessId) {
    // Get historical revenue data
    const last3Months = [];
    for (let i = 0; i < 3; i++) {
      const monthStart = new Date();
      monthStart.setMonth(monthStart.getMonth() - i - 1);
      monthStart.setDate(1);

      const monthEnd = new Date(monthStart);
      monthEnd.setMonth(monthEnd.getMonth() + 1);
      monthEnd.setDate(0);

      const revenue = await this.calculateRevenue(businessId, {
        startDate: monthStart,
        endDate: monthEnd
      });

      last3Months.unshift(revenue.total);
    }

    // Simple linear regression forecast
    const avgGrowth = last3Months.length > 1
      ? (last3Months[last3Months.length - 1] - last3Months[0]) / last3Months.length
      : 0;

    const nextMonth = last3Months[last3Months.length - 1] + avgGrowth;
    const next3Months = last3Months[last3Months.length - 1] + (avgGrowth * 3);

    return {
      historical: last3Months,
      nextMonth: parseFloat(nextMonth.toFixed(2)),
      next3Months: parseFloat(next3Months.toFixed(2)),
      trend: avgGrowth > 0 ? 'growing' : avgGrowth < 0 ? 'declining' : 'stable',
      confidence: 'medium'
    };
  }

  async predictCashFlow(businessId) {
    const currentCashFlow = await this.calculateCashFlow(businessId, this.getDateRange('monthly'));
    const revenueForecast = await this.forecastRevenue(businessId);

    // Get average expenses
    const expenses = await this.calculateExpenses(businessId, this.getDateRange('monthly'));
    const avgMonthlyExpenses = expenses.total;

    // Predict next month cash position
    const predictedNextMonth = currentCashFlow.currentBalance + revenueForecast.nextMonth - avgMonthlyExpenses;

    // Predict 3 months ahead
    const predicted3Months = currentCashFlow.currentBalance + revenueForecast.next3Months - (avgMonthlyExpenses * 3);

    return {
      current: currentCashFlow.currentBalance,
      nextMonth: parseFloat(predictedNextMonth.toFixed(2)),
      next3Months: parseFloat(predicted3Months.toFixed(2)),
      alert: predictedNextMonth < avgMonthlyExpenses ? 'low-cash-warning' : predicted3Months < 0 ? 'critical-cash-warning' : 'healthy'
    };
  }

  async calculateHealthScore(businessId) {
    const business = await BusinessEntity.findById(businessId);
    const dateRange = this.getDateRange('monthly');

    let score = 0;
    const factors = [];

    // Factor 1: Revenue growth (0-30 points)
    const revenue = await this.calculateRevenue(businessId, dateRange);
    if (revenue.growth > 20) {
      score += 30;
      factors.push({ factor: 'Strong revenue growth', impact: 'positive', points: 30 });
    } else if (revenue.growth > 10) {
      score += 20;
      factors.push({ factor: 'Moderate revenue growth', impact: 'positive', points: 20 });
    } else if (revenue.growth > 0) {
      score += 10;
      factors.push({ factor: 'Positive revenue growth', impact: 'neutral', points: 10 });
    } else {
      factors.push({ factor: 'Revenue declining', impact: 'negative', points: 0 });
    }

    // Factor 2: Cash flow (0-25 points)
    const cashFlow = await this.calculateCashFlow(businessId, dateRange);
    if (cashFlow.netCashFlow > 0) {
      score += 25;
      factors.push({ factor: 'Positive cash flow', impact: 'positive', points: 25 });
    } else if (cashFlow.netCashFlow > -cashFlow.currentBalance * 0.1) {
      score += 15;
      factors.push({ factor: 'Manageable cash flow', impact: 'neutral', points: 15 });
    } else {
      factors.push({ factor: 'Negative cash flow', impact: 'negative', points: 0 });
    }

    // Factor 3: Invoice collection rate (0-20 points)
    const invoiceMetrics = await this.getInvoiceMetrics(businessId, dateRange);
    const collectionRate = parseFloat(invoiceMetrics.collectionRate);
    if (collectionRate > 80) {
      score += 20;
      factors.push({ factor: 'Excellent invoice collection', impact: 'positive', points: 20 });
    } else if (collectionRate > 60) {
      score += 15;
      factors.push({ factor: 'Good invoice collection', impact: 'neutral', points: 15 });
    } else {
      score += 5;
      factors.push({ factor: 'Poor invoice collection', impact: 'negative', points: 5 });
    }

    // Factor 4: Compliance (0-15 points)
    const compliance = await this.calculateComplianceScore(businessId);
    if (compliance.score > 90) {
      score += 15;
      factors.push({ factor: 'Excellent compliance', impact: 'positive', points: 15 });
    } else if (compliance.score > 70) {
      score += 10;
      factors.push({ factor: 'Good compliance', impact: 'neutral', points: 10 });
    } else {
      score += 5;
      factors.push({ factor: 'Compliance issues', impact: 'negative', points: 5 });
    }

    // Factor 5: Business age & stability (0-10 points)
    const age = this.calculateBusinessAge(business.registrationDate);
    if (age > 2) {
      score += 10;
      factors.push({ factor: 'Established business', impact: 'positive', points: 10 });
    } else if (age > 1) {
      score += 5;
      factors.push({ factor: 'Growing business', impact: 'neutral', points: 5 });
    } else {
      factors.push({ factor: 'New business', impact: 'neutral', points: 0 });
    }

    let rating;
    if (score >= 85) rating = 'Excellent';
    else if (score >= 70) rating = 'Good';
    else if (score >= 50) rating = 'Fair';
    else rating = 'Needs Improvement';

    return {
      score,
      rating,
      factors,
      maxScore: 100
    };
  }

  async generateRecommendations(businessId) {
    const recommendations = [];

    // Get all metrics
    const dateRange = this.getDateRange('monthly');
    const revenue = await this.calculateRevenue(businessId, dateRange);
    const cashFlow = await this.calculateCashFlow(businessId, dateRange);
    const invoiceMetrics = await this.getInvoiceMetrics(businessId, dateRange);
    const compliance = await this.calculateComplianceScore(businessId);
    const funding = await this.getFundingMetrics(businessId);

    // Revenue recommendations
    if (revenue.growth < 5) {
      recommendations.push({
        category: 'Revenue',
        priority: 'high',
        title: 'Increase Revenue Growth',
        description: 'Consider new marketing strategies or product offerings to boost revenue',
        actionItems: [
          'Review pricing strategy',
          'Explore new customer segments',
          'Launch targeted marketing campaign'
        ]
      });
    }

    // Cash flow recommendations
    if (cashFlow.runway !== 'Infinite' && parseFloat(cashFlow.runway) < 3) {
      recommendations.push({
        category: 'Cash Flow',
        priority: 'critical',
        title: 'Improve Cash Position',
        description: 'Your cash runway is less than 3 months. Take immediate action to improve cash position',
        actionItems: [
          'Accelerate receivables collection',
          'Negotiate payment terms with vendors',
          'Consider applying for business line of credit',
          'Reduce discretionary expenses'
        ]
      });
    }

    // Invoice recommendations
    if (invoiceMetrics.overdue > 5) {
      recommendations.push({
        category: 'Invoicing',
        priority: 'high',
        title: 'Reduce Overdue Invoices',
        description: `You have ${invoiceMetrics.overdue} overdue invoices totaling $${invoiceMetrics.totalOutstanding.toFixed(2)}`,
        actionItems: [
          'Send payment reminders to overdue clients',
          'Implement automatic payment reminders',
          'Consider offering early payment discounts',
          'Review and update payment terms'
        ]
      });
    }

    if (parseFloat(invoiceMetrics.averagePaymentTime) > 45) {
      recommendations.push({
        category: 'Invoicing',
        priority: 'medium',
        title: 'Improve Payment Speed',
        description: 'Average payment time is over 45 days. Speed up collections',
        actionItems: [
          'Offer multiple payment methods',
          'Implement online payment portal',
          'Send invoices immediately upon delivery',
          'Follow up on unpaid invoices weekly'
        ]
      });
    }

    // Compliance recommendations
    if (compliance.overdue > 0) {
      recommendations.push({
        category: 'Compliance',
        priority: 'critical',
        title: 'Address Overdue Compliance Items',
        description: `You have ${compliance.overdue} overdue compliance items`,
        actionItems: [
          'Review all overdue compliance requirements',
          'File missing documents immediately',
          'Set up automatic reminders for future deadlines',
          'Consider hiring compliance consultant if needed'
        ]
      });
    }

    if (compliance.upcomingCount > 0) {
      recommendations.push({
        category: 'Compliance',
        priority: 'medium',
        title: 'Upcoming Compliance Deadlines',
        description: `${compliance.upcomingCount} compliance items due in next 30 days`,
        actionItems: [
          'Prepare documents for upcoming filings',
          'Schedule time to complete compliance tasks',
          'Verify all information is current and accurate'
        ]
      });
    }

    // Funding recommendations
    if (funding.totalFunded === 0 && cashFlow.runway !== 'Infinite' && parseFloat(cashFlow.runway) < 6) {
      recommendations.push({
        category: 'Funding',
        priority: 'high',
        title: 'Explore Funding Options',
        description: 'Consider securing funding to extend runway and fuel growth',
        actionItems: [
          'Apply for business line of credit',
          'Explore SBA loan programs',
          'Consider revenue-based financing',
          'Look into business credit cards for short-term needs'
        ]
      });
    }

    // Operational efficiency
    if (invoiceMetrics.total < 10 && revenue.total > 0) {
      recommendations.push({
        category: 'Operations',
        priority: 'low',
        title: 'Automate Invoicing',
        description: 'Set up recurring invoices and automated billing to save time',
        actionItems: [
          'Implement automated invoicing system',
          'Set up recurring billing for regular clients',
          'Integrate payment processing for faster payments'
        ]
      });
    }

    // Growth opportunities
    if (revenue.growth > 15 && cashFlow.netCashFlow > 0) {
      recommendations.push({
        category: 'Growth',
        priority: 'medium',
        title: 'Scale Operations',
        description: 'Strong growth and positive cash flow indicate good time to scale',
        actionItems: [
          'Consider hiring additional team members',
          'Invest in marketing and sales',
          'Expand product or service offerings',
          'Explore new markets or verticals'
        ]
      });
    }

    return recommendations.sort((a, b) => {
      const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });
  }

  /**
   * Generate executive summary report
   */
  async generateExecutiveSummary(businessId) {
    const metrics = await this.getBusinessMetrics(businessId, 'monthly');
    const healthScore = metrics.predictions.healthScore;

    const summary = {
      businessName: metrics.businessInfo.name,
      reportDate: new Date(),
      period: 'Last 30 Days',

      executiveSummary: this.buildExecutiveSummary(metrics, healthScore),

      keyMetrics: {
        revenue: {
          current: metrics.financials.revenue.total,
          growth: metrics.financials.revenue.growth,
          forecast: metrics.predictions.revenueForecast.nextMonth
        },
        profitMargin: metrics.financials.profitMargin,
        cashPosition: metrics.financials.cashFlow.currentBalance,
        runway: metrics.financials.cashFlow.runway,
        healthScore: healthScore.score
      },

      topPriorities: metrics.predictions.recommendations.slice(0, 5),

      detailedMetrics: metrics
    };

    return summary;
  }

  buildExecutiveSummary(metrics, healthScore) {
    const revenue = metrics.financials.revenue;
    const cashFlow = metrics.financials.cashFlow;

    let summary = `Business Health Score: ${healthScore.score}/100 (${healthScore.rating}). `;

    if (revenue.growth > 10) {
      summary += `Strong revenue growth of ${revenue.growth}% with total revenue of $${revenue.total.toFixed(2)}. `;
    } else if (revenue.growth > 0) {
      summary += `Modest revenue growth of ${revenue.growth}% with total revenue of $${revenue.total.toFixed(2)}. `;
    } else {
      summary += `Revenue of $${revenue.total.toFixed(2)} with ${Math.abs(revenue.growth)}% decline from previous period. `;
    }

    if (cashFlow.netCashFlow > 0) {
      summary += `Positive cash flow of $${cashFlow.netCashFlow.toFixed(2)}. `;
    } else {
      summary += `Negative cash flow of $${Math.abs(cashFlow.netCashFlow).toFixed(2)}. `;
    }

    if (cashFlow.runway !== 'Infinite') {
      const runwayMonths = parseFloat(cashFlow.runway);
      if (runwayMonths < 3) {
        summary += `Critical: Only ${runwayMonths} months of runway remaining. Immediate action required. `;
      } else if (runwayMonths < 6) {
        summary += `Caution: ${runwayMonths} months of runway remaining. Consider securing additional funding. `;
      } else {
        summary += `${runwayMonths} months of runway - healthy cash position. `;
      }
    } else {
      summary += `Strong cash position with positive cash generation. `;
    }

    const topRecommendation = metrics.predictions.recommendations[0];
    if (topRecommendation) {
      summary += `Top priority: ${topRecommendation.title}.`;
    }

    return summary;
  }
}

module.exports = {
  BusinessAnalyticsService
};
