/**
 * Financial Services Module
 * Handles integration with external financial APIs
 */

const axios = require('axios');
const { financialConfig, providerStatus, rateLimiters } = require('./financial-config');
const {
  StockQuote,
  FinancialMetrics,
  BankingTransaction,
  MarketNews,
  CreditCardLiability,
  StudentLoanLiability,
  MortgageLiability,
  LiabilitiesSummary
} = require('./financial-models');

// Rate limiting utility
const checkRateLimit = (provider) => {
  const limiter = rateLimiters[provider];
  const now = Date.now();
  const oneMinuteAgo = now - 60000;

  // Clean old requests
  limiter.requests = limiter.requests.filter(time => time > oneMinuteAgo);

  if (limiter.requests.length >= limiter.limit) {
    return false; // Rate limit exceeded
  }

  limiter.requests.push(now);
  return true;
};

// Alpha Vantage Service
class AlphaVantageService {
  constructor() {
    this.apiKey = financialConfig.alphaVantage.apiKey;
    this.baseUrl = financialConfig.alphaVantage.baseUrl;
  }

  async makeRequest(functionName, symbol, params = {}) {
    if (!this.apiKey) {
      throw new Error('Alpha Vantage API key not configured');
    }

    if (!checkRateLimit('alphaVantage')) {
      throw new Error('Alpha Vantage rate limit exceeded');
    }

    try {
      const response = await axios.get(this.baseUrl, {
        params: {
          function: functionName,
          symbol,
          apikey: this.apiKey,
          ...params
        },
        timeout: financialConfig.errorHandling.timeout
      });

      if (response.data['Error Message']) {
        throw new Error(response.data['Error Message']);
      }

      providerStatus.alphaVantage.lastChecked = new Date();
      providerStatus.alphaVantage.available = true;
      providerStatus.alphaVantage.errorCount = 0;

      return response.data;
    } catch (error) {
      providerStatus.alphaVantage.errorCount++;
      if (providerStatus.alphaVantage.errorCount >= financialConfig.errorHandling.circuitBreakerThreshold) {
        providerStatus.alphaVantage.available = false;
      }
      throw error;
    }
  }

  async getStockQuote(symbol) {
    const data = await this.makeRequest(financialConfig.alphaVantage.endpoints.stockQuote, symbol);

    if (!data['Global Quote']) {
      throw new Error('Invalid response format from Alpha Vantage');
    }

    const quote = data['Global Quote'];
    return {
      symbol: symbol.toUpperCase(),
      price: {
        current: parseFloat(quote['05. price']),
        open: parseFloat(quote['02. open']),
        high: parseFloat(quote['03. high']),
        low: parseFloat(quote['04. low']),
        previousClose: parseFloat(quote['08. previous close']),
        change: parseFloat(quote['09. change']),
        changePercent: parseFloat(quote['10. change percent'].replace('%', ''))
      },
      volume: parseInt(quote['06. volume']),
      lastUpdated: new Date(quote['07. latest trading day']),
      source: 'alphaVantage'
    };
  }

  async getCompanyOverview(symbol) {
    const data = await this.makeRequest(financialConfig.alphaVantage.endpoints.companyOverview, symbol);

    return {
      symbol: symbol.toUpperCase(),
      companyName: data.Name,
      description: data.Description,
      sector: data.Sector,
      industry: data.Industry,
      marketCap: parseFloat(data.MarketCapitalization),
      peRatio: parseFloat(data.PERatio),
      dividendYield: parseFloat(data.DividendYield),
      fiftyTwoWeekHigh: parseFloat(data['52WeekHigh']),
      fiftyTwoWeekLow: parseFloat(data['52WeekLow']),
      exchange: data.Exchange,
      currency: data.Currency,
      source: 'alphaVantage'
    };
  }

  async getFinancialMetrics(symbol) {
    const [balanceSheet, incomeStatement, cashFlow] = await Promise.all([
      this.makeRequest('BALANCE_SHEET', symbol),
      this.makeRequest('INCOME_STATEMENT', symbol),
      this.makeRequest('CASH_FLOW', symbol)
    ]);

    // Process latest annual report
    const latestYear = Object.keys(balanceSheet.annualReports || {})[0];
    const latestIncome = Object.keys(incomeStatement.annualReports || {})[0];
    const latestCashFlow = Object.keys(cashFlow.annualReports || {})[0];

    if (!latestYear) {
      throw new Error('No financial data available');
    }

    const bs = balanceSheet.annualReports[latestYear];
    const ic = incomeStatement.annualReports[latestIncome];
    const cf = cashFlow.annualReports[latestCashFlow];

    return {
      symbol: symbol.toUpperCase(),
      date: new Date(latestYear + '-12-31'),
      metrics: {
        revenue: parseFloat(ic.totalRevenue),
        grossProfit: parseFloat(ic.grossProfit),
        netIncome: parseFloat(ic.netIncome),
        totalAssets: parseFloat(bs.totalAssets),
        totalLiabilities: parseFloat(bs.totalLiabilities),
        shareholdersEquity: parseFloat(bs.totalShareholderEquity),
        operatingCashFlow: parseFloat(cf.operatingCashflow),
        capitalExpenditures: parseFloat(cf.capitalExpenditures),
        freeCashFlow: parseFloat(cf.operatingCashflow) - parseFloat(cf.capitalExpenditures),
        ebitda: parseFloat(ic.ebitda),
        eps: parseFloat(ic.eps),
        bookValue: parseFloat(bs.tangibleBookValuePerShare),
        returnOnEquity: (parseFloat(ic.netIncome) / parseFloat(bs.totalShareholderEquity)) * 100,
        returnOnAssets: (parseFloat(ic.netIncome) / parseFloat(bs.totalAssets)) * 100,
        debtToEquity: parseFloat(bs.totalLiabilities) / parseFloat(bs.totalShareholderEquity),
        currentRatio: parseFloat(bs.totalCurrentAssets) / parseFloat(bs.totalCurrentLiabilities),
        quickRatio: (parseFloat(bs.totalCurrentAssets) - parseFloat(bs.inventory)) / parseFloat(bs.totalCurrentLiabilities)
      },
      period: 'annual',
      fiscalYear: parseInt(latestYear),
      source: 'alphaVantage'
    };
  }
}

// Yahoo Finance Service
class YahooFinanceService {
  constructor() {
    this.baseUrl = financialConfig.yahooFinance.baseUrl;
  }

  async makeRequest(endpoint, params = {}) {
    if (!checkRateLimit('yahooFinance')) {
      throw new Error('Yahoo Finance rate limit exceeded');
    }

    try {
      const response = await axios.get(`${this.baseUrl}${endpoint}`, {
        params,
        timeout: financialConfig.errorHandling.timeout,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });

      providerStatus.yahooFinance.lastChecked = new Date();
      providerStatus.yahooFinance.available = true;
      providerStatus.yahooFinance.errorCount = 0;

      return response.data;
    } catch (error) {
      providerStatus.yahooFinance.errorCount++;
      if (providerStatus.yahooFinance.errorCount >= financialConfig.errorHandling.circuitBreakerThreshold) {
        providerStatus.yahooFinance.available = false;
      }
      throw error;
    }
  }

  async getStockQuote(symbol) {
    const data = await this.makeRequest(`/chart/${symbol}`);

    if (!data.chart || !data.chart.result || data.chart.result.length === 0) {
      throw new Error('Invalid response format from Yahoo Finance');
    }

    const result = data.chart.result[0];
    const meta = result.meta;
    const quote = result.meta;

    return {
      symbol: symbol.toUpperCase(),
      companyName: meta.longName || meta.shortName,
      price: {
        current: meta.regularMarketPrice,
        open: meta.regularMarketOpen,
        high: meta.regularMarketDayHigh,
        low: meta.regularMarketDayLow,
        previousClose: meta.previousClose,
        change: meta.regularMarketPrice - meta.previousClose,
        changePercent: ((meta.regularMarketPrice - meta.previousClose) / meta.previousClose) * 100
      },
      volume: meta.regularMarketVolume,
      marketCap: meta.marketCap,
      peRatio: meta.trailingPE,
      dividendYield: meta.dividendYield,
      fiftyTwoWeekHigh: meta.fiftyTwoWeekHigh,
      fiftyTwoWeekLow: meta.fiftyTwoWeekLow,
      exchange: meta.exchangeName,
      currency: meta.currency,
      lastUpdated: new Date(meta.regularMarketTime * 1000),
      source: 'yahooFinance'
    };
  }

  async getHistoricalData(symbol, period = '1y') {
    const data = await this.makeRequest(`/chart/${symbol}`, {
      range: period,
      interval: '1d'
    });

    if (!data.chart || !data.chart.result || data.chart.result.length === 0) {
      throw new Error('Invalid response format from Yahoo Finance');
    }

    const result = data.chart.result[0];
    return result.timestamp.map((timestamp, index) => ({
      date: new Date(timestamp * 1000),
      open: result.indicators.quote[0].open[index],
      high: result.indicators.quote[0].high[index],
      low: result.indicators.quote[0].low[index],
      close: result.indicators.quote[0].close[index],
      volume: result.indicators.quote[0].volume[index]
    }));
  }
}

// Plaid Service (for banking data)
class PlaidService {
  constructor() {
    this.clientId = financialConfig.plaid.clientId;
    this.secret = financialConfig.plaid.secret;
    this.environment = financialConfig.plaid.environment;
    this.baseUrl = financialConfig.plaid.baseUrl[this.environment];
  }

  async makeRequest(endpoint, data) {
    if (!this.clientId || !this.secret) {
      throw new Error('Plaid credentials not configured');
    }

    if (!checkRateLimit('plaid')) {
      throw new Error('Plaid rate limit exceeded');
    }

    try {
      const response = await axios.post(`${this.baseUrl}${endpoint}`, data, {
        headers: {
          'Content-Type': 'application/json'
        },
        auth: {
          username: this.clientId,
          password: this.secret
        },
        timeout: financialConfig.errorHandling.timeout
      });

      providerStatus.plaid.lastChecked = new Date();
      providerStatus.plaid.available = true;
      providerStatus.plaid.errorCount = 0;

      return response.data;
    } catch (error) {
      providerStatus.plaid.errorCount++;
      if (providerStatus.plaid.errorCount >= financialConfig.errorHandling.circuitBreakerThreshold) {
        providerStatus.plaid.available = false;
      }
      throw error;
    }
  }

  async createLinkToken(userId) {
    const data = {
      user: { client_user_id: userId },
      client_name: 'AI Dashboard',
      products: ['transactions', 'accounts'],
      country_codes: ['US'],
      language: 'en'
    };

    return await this.makeRequest('/link/token/create', data);
  }

  async exchangePublicToken(publicToken) {
    const data = {
      public_token: publicToken
    };

    return await this.makeRequest('/item/public_token/exchange', data);
  }

  async getAccounts(accessToken) {
    const data = {
      access_token: accessToken
    };

    return await this.makeRequest('/accounts/get', data);
  }

  async getTransactions(accessToken, startDate, endDate) {
    const data = {
      access_token: accessToken,
      start_date: startDate,
      end_date: endDate
    };

    return await this.makeRequest('/transactions/get', data);
  }

  async getLiabilities(accessToken) {
    const data = {
      access_token: accessToken
    };

    return await this.makeRequest('/liabilities/get', data);
  }
}

// Financial Data Manager
class FinancialDataManager {
  constructor() {
    this.alphaVantage = new AlphaVantageService();
    this.yahooFinance = new YahooFinanceService();
    this.plaid = new PlaidService();
  }

  async getStockQuote(symbol, source = 'auto') {
    // Try to get from database first
    const cached = await StockQuote.findOne({
      symbol: symbol.toUpperCase()
    }).sort({ lastUpdated: -1 });

    if (cached && (new Date() - cached.lastUpdated) < 5 * 60 * 1000) { // 5 minutes cache
      return cached;
    }

    // Get fresh data
    let data;
    try {
      if (source === 'alphaVantage' || source === 'auto') {
        data = await this.alphaVantage.getStockQuote(symbol);
      } else if (source === 'yahooFinance') {
        data = await this.yahooFinance.getStockQuote(symbol);
      } else {
        throw new Error('Invalid source specified');
      }

      // Save to database
      await StockQuote.findOneAndUpdate(
        { symbol: data.symbol },
        { ...data, lastUpdated: new Date() },
        { upsert: true, new: true }
      );

      return data;
    } catch (error) {
      console.error(`Error fetching stock quote for ${symbol}:`, error.message);
      if (cached) {
        return cached; // Return cached data if fresh data fails
      }
      throw error;
    }
  }

  async getFinancialMetrics(symbol) {
    const cached = await FinancialMetrics.findOne({
      symbol: symbol.toUpperCase()
    }).sort({ date: -1 });

    if (cached && (new Date() - cached.lastUpdated) < 60 * 60 * 1000) { // 1 hour cache
      return cached;
    }

    try {
      const data = await this.alphaVantage.getFinancialMetrics(symbol);

      await FinancialMetrics.findOneAndUpdate(
        { symbol: data.symbol, date: data.date },
        { ...data, lastUpdated: new Date() },
        { upsert: true, new: true }
      );

      return data;
    } catch (error) {
      console.error(`Error fetching financial metrics for ${symbol}:`, error.message);
      if (cached) {
        return cached;
      }
      throw error;
    }
  }

  async getBankingTransactions(accessToken, startDate, endDate) {
    try {
      const data = await this.plaid.getTransactions(accessToken, startDate, endDate);

      // Save transactions to database
      for (const transaction of data.transactions) {
        await BankingTransaction.findOneAndUpdate(
          { transactionId: transaction.transaction_id },
          {
            accountId: transaction.account_id,
            transactionId: transaction.transaction_id,
            amount: transaction.amount,
            currency: transaction.iso_currency_code || 'USD',
            date: new Date(transaction.date),
            description: transaction.name,
            category: this.categorizeTransaction(transaction),
            merchantName: transaction.merchant_name,
            pending: transaction.pending,
            institution: data.item.institution_id,
            metadata: transaction
          },
          { upsert: true, new: true }
        );
      }

      return data.transactions;
    } catch (error) {
      console.error('Error fetching banking transactions:', error.message);
      throw error;
    }
  }

  categorizeTransaction(transaction) {
    const name = transaction.name.toLowerCase();
    const amount = Math.abs(transaction.amount);

    if (name.includes('dividend') || name.includes('interest')) {
      return 'dividend';
    } else if (name.includes('fee') || name.includes('charge')) {
      return 'fee';
    } else if (name.includes('tax')) {
      return 'tax';
    } else if (amount > 10000) {
      return 'investment';
    } else if (transaction.amount < 0) {
      return 'expense';
    } else {
      return 'income';
    }
  }

  getProviderStatus() {
    return providerStatus;
  }

  getRateLimitStatus() {
    return rateLimiters;
  }

  async getLiabilities(accessToken, userId) {
    try {
      const data = await this.plaid.getLiabilities(accessToken);

      // Process and store credit card liabilities
      const creditCards = [];
      if (data.liabilities && data.liabilities.credit) {
        for (const creditAccount of data.liabilities.credit) {
          const creditData = {
            accountId: creditAccount.account_id,
            userId: userId,
            aprs: creditAccount.aprs.map(apr => ({
              aprPercentage: apr.apr_percentage,
              aprType: apr.apr_type,
              balanceSubjectToApr: apr.balance_subject_to_apr,
              interestChargeAmount: apr.interest_charge_amount
            })),
            isOverdue: creditAccount.is_overdue,
            lastPaymentAmount: creditAccount.last_payment_amount,
            lastPaymentDate: creditAccount.last_payment_date ? new Date(creditAccount.last_payment_date) : null,
            lastStatementIssueDate: creditAccount.last_statement_issue_date ? new Date(creditAccount.last_statement_issue_date) : null,
            lastStatementBalance: creditAccount.last_statement_balance,
            minimumPaymentAmount: creditAccount.minimum_payment_amount,
            nextPaymentDueDate: creditAccount.next_payment_due_date ? new Date(creditAccount.next_payment_due_date) : null,
            lastUpdated: new Date()
          };

          const saved = await CreditCardLiability.findOneAndUpdate(
            { accountId: creditData.accountId, userId: userId },
            creditData,
            { upsert: true, new: true }
          );

          creditCards.push(saved);
        }
      }

      // Process and store student loan liabilities
      const studentLoans = [];
      if (data.liabilities && data.liabilities.student) {
        for (const loanAccount of data.liabilities.student) {
          const loanData = {
            accountId: loanAccount.account_id,
            userId: userId,
            accountNumber: loanAccount.account_number,
            disbursementDates: loanAccount.disbursement_dates ? loanAccount.disbursement_dates.map(d => new Date(d)) : [],
            expectedPayoffDate: loanAccount.expected_payoff_date ? new Date(loanAccount.expected_payoff_date) : null,
            guarantor: loanAccount.guarantor,
            interestRatePercentage: loanAccount.interest_rate_percentage,
            isOverdue: loanAccount.is_overdue,
            lastPaymentAmount: loanAccount.last_payment_amount,
            lastPaymentDate: loanAccount.last_payment_date ? new Date(loanAccount.last_payment_date) : null,
            lastStatementIssueDate: loanAccount.last_statement_issue_date ? new Date(loanAccount.last_statement_issue_date) : null,
            loanName: loanAccount.loan_name,
            loanStatus: loanAccount.loan_status ? {
              type: loanAccount.loan_status.type,
              endDate: loanAccount.loan_status.end_date ? new Date(loanAccount.loan_status.end_date) : null
            } : null,
            minimumPaymentAmount: loanAccount.minimum_payment_amount,
            nextPaymentDueDate: loanAccount.next_payment_due_date ? new Date(loanAccount.next_payment_due_date) : null,
            originationDate: loanAccount.origination_date ? new Date(loanAccount.origination_date) : null,
            originationPrincipalAmount: loanAccount.origination_principal_amount,
            outstandingInterestAmount: loanAccount.outstanding_interest_amount,
            paymentReferenceNumber: loanAccount.payment_reference_number,
            pslfStatus: loanAccount.pslf_status ? {
              estimatedEligibilityDate: loanAccount.pslf_status.estimated_eligibility_date ? new Date(loanAccount.pslf_status.estimated_eligibility_date) : null,
              paymentsMade: loanAccount.pslf_status.payments_made,
              paymentsRemaining: loanAccount.pslf_status.payments_remaining
            } : null,
            repaymentPlan: loanAccount.repayment_plan ? {
              type: loanAccount.repayment_plan.type,
              description: loanAccount.repayment_plan.description
            } : null,
            sequenceNumber: loanAccount.sequence_number,
            servicerAddress: loanAccount.servicer_address,
            ytdInterestPaid: loanAccount.ytd_interest_paid,
            ytdPrincipalPaid: loanAccount.ytd_principal_paid,
            lastUpdated: new Date()
          };

          const saved = await StudentLoanLiability.findOneAndUpdate(
            { accountId: loanData.accountId, userId: userId },
            loanData,
            { upsert: true, new: true }
          );

          studentLoans.push(saved);
        }
      }

      // Process and store mortgage liabilities
      const mortgages = [];
      if (data.liabilities && data.liabilities.mortgage) {
        for (const mortgageAccount of data.liabilities.mortgage) {
          const mortgageData = {
            accountId: mortgageAccount.account_id,
            userId: userId,
            accountNumber: mortgageAccount.account_number,
            currentLateFee: mortgageAccount.current_late_fee,
            escrowBalance: mortgageAccount.escrow_balance,
            hasPmi: mortgageAccount.has_pmi,
            hasPrepaymentPenalty: mortgageAccount.has_prepayment_penalty,
            interestRate: mortgageAccount.interest_rate ? {
              percentage: mortgageAccount.interest_rate.percentage,
              type: mortgageAccount.interest_rate.type
            } : null,
            lastPaymentAmount: mortgageAccount.last_payment_amount,
            lastPaymentDate: mortgageAccount.last_payment_date ? new Date(mortgageAccount.last_payment_date) : null,
            loanTerm: mortgageAccount.loan_term,
            loanTypeDescription: mortgageAccount.loan_type_description,
            maturityDate: mortgageAccount.maturity_date ? new Date(mortgageAccount.maturity_date) : null,
            nextMonthlyPayment: mortgageAccount.next_monthly_payment,
            nextPaymentDueDate: mortgageAccount.next_payment_due_date ? new Date(mortgageAccount.next_payment_due_date) : null,
            originationDate: mortgageAccount.origination_date ? new Date(mortgageAccount.origination_date) : null,
            originationPrincipalAmount: mortgageAccount.origination_principal_amount,
            pastDueAmount: mortgageAccount.past_due_amount,
            propertyAddress: mortgageAccount.property_address,
            ytdInterestPaid: mortgageAccount.ytd_interest_paid,
            ytdPrincipalPaid: mortgageAccount.ytd_principal_paid,
            lastUpdated: new Date()
          };

          const saved = await MortgageLiability.findOneAndUpdate(
            { accountId: mortgageData.accountId, userId: userId },
            mortgageData,
            { upsert: true, new: true }
          );

          mortgages.push(saved);
        }
      }

      // Calculate and update liabilities summary
      const summary = {
        userId: userId,
        totalDebt: 0,
        creditCards: {
          totalBalance: 0,
          totalMinimumPayment: 0,
          numberOfAccounts: creditCards.length,
          averageApr: 0
        },
        studentLoans: {
          totalBalance: 0,
          totalMinimumPayment: 0,
          numberOfLoans: studentLoans.length,
          averageInterestRate: 0,
          totalYtdInterestPaid: 0,
          totalYtdPrincipalPaid: 0
        },
        mortgages: {
          totalBalance: 0,
          totalMonthlyPayment: 0,
          numberOfMortgages: mortgages.length,
          totalPropertyValue: 0,
          totalYtdInterestPaid: 0,
          totalYtdPrincipalPaid: 0
        },
        lastUpdated: new Date()
      };

      // Calculate credit card totals
      let totalApr = 0;
      creditCards.forEach(cc => {
        summary.creditCards.totalBalance += cc.lastStatementBalance || 0;
        summary.creditCards.totalMinimumPayment += cc.minimumPaymentAmount || 0;
        if (cc.aprs && cc.aprs.length > 0) {
          totalApr += cc.aprs[0].aprPercentage || 0;
        }
      });
      if (creditCards.length > 0) {
        summary.creditCards.averageApr = totalApr / creditCards.length;
      }

      // Calculate student loan totals
      let totalInterestRate = 0;
      studentLoans.forEach(loan => {
        summary.studentLoans.totalBalance += loan.originationPrincipalAmount || 0;
        summary.studentLoans.totalMinimumPayment += loan.minimumPaymentAmount || 0;
        summary.studentLoans.totalYtdInterestPaid += loan.ytdInterestPaid || 0;
        summary.studentLoans.totalYtdPrincipalPaid += loan.ytdPrincipalPaid || 0;
        totalInterestRate += loan.interestRatePercentage || 0;
      });
      if (studentLoans.length > 0) {
        summary.studentLoans.averageInterestRate = totalInterestRate / studentLoans.length;
      }

      // Calculate mortgage totals
      mortgages.forEach(mortgage => {
        summary.mortgages.totalBalance += mortgage.originationPrincipalAmount || 0;
        summary.mortgages.totalMonthlyPayment += mortgage.nextMonthlyPayment || 0;
        summary.mortgages.totalYtdInterestPaid += mortgage.ytdInterestPaid || 0;
        summary.mortgages.totalYtdPrincipalPaid += mortgage.ytdPrincipalPaid || 0;
      });

      summary.totalDebt = summary.creditCards.totalBalance +
                         summary.studentLoans.totalBalance +
                         summary.mortgages.totalBalance;

      await LiabilitiesSummary.findOneAndUpdate(
        { userId: userId },
        summary,
        { upsert: true, new: true }
      );

      return {
        credit: creditCards,
        student: studentLoans,
        mortgage: mortgages,
        summary: summary
      };
    } catch (error) {
      console.error('Error fetching liabilities:', error.message);
      throw error;
    }
  }

  async getLiabilitiesSummary(userId) {
    try {
      const summary = await LiabilitiesSummary.findOne({ userId: userId });
      return summary;
    } catch (error) {
      console.error('Error fetching liabilities summary:', error.message);
      throw error;
    }
  }
}

module.exports = {
  AlphaVantageService,
  YahooFinanceService,
  PlaidService,
  FinancialDataManager
};
