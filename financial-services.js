/**
 * Financial Services Module
 * Handles integration with external financial APIs
 */

const axios = require('axios');
const querystring = require('querystring');
const { financialConfig, providerStatus, rateLimiters } = require('./financial-config');
const {
  StockQuote, FinancialMetrics, BankingTransaction, MarketNews,
  JPMAccessToken, PayrollPayment, PayrollBatch, QuickPayTransaction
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
}

// JPMorgan OAuth2 Authentication Service
class JPMorganAuthService {
  constructor() {
    this.tokenUrl = financialConfig.jpmorgan.tokenUrl;
    this.clientId = financialConfig.jpmorgan.clientId;
    this.clientSecret = financialConfig.jpmorgan.clientSecret;
    this.scope = financialConfig.jpmorgan.scope;
    this.cachedToken = null;
    this.tokenExpiresAt = null;
  }

  async getAccessToken() {
    // Check in-memory cache first
    if (this.cachedToken && this.tokenExpiresAt && new Date() < this.tokenExpiresAt) {
      return this.cachedToken;
    }

    // Check database cache
    const dbToken = await JPMAccessToken.findOne({
      expiresAt: { $gt: new Date() }
    }).sort({ createdAt: -1 });

    if (dbToken) {
      this.cachedToken = dbToken.accessToken;
      this.tokenExpiresAt = dbToken.expiresAt;
      return dbToken.accessToken;
    }

    // Request new token
    return await this.requestNewToken();
  }

  async requestNewToken() {
    if (!this.clientId || !this.clientSecret) {
      throw new Error('JPMorgan client credentials not configured');
    }

    try {
      const response = await axios.post(
        this.tokenUrl,
        querystring.stringify({
          client_id: this.clientId,
          client_secret: this.clientSecret,
          grant_type: financialConfig.jpmorgan.grantType,
          scope: this.scope
        }),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          timeout: financialConfig.errorHandling.timeout
        }
      );

      const { access_token, token_type, expires_in, scope } = response.data;
      const expiresAt = new Date(Date.now() + (expires_in - 60) * 1000); // Refresh 60s early

      // Cache in memory
      this.cachedToken = access_token;
      this.tokenExpiresAt = expiresAt;

      // Persist to database
      await JPMAccessToken.create({
        accessToken: access_token,
        tokenType: token_type || 'Bearer',
        expiresIn: expires_in,
        expiresAt,
        scope
      });

      providerStatus.jpmorgan.lastChecked = new Date();
      providerStatus.jpmorgan.available = true;
      providerStatus.jpmorgan.errorCount = 0;

      return access_token;
    } catch (error) {
      providerStatus.jpmorgan.errorCount++;
      if (providerStatus.jpmorgan.errorCount >= financialConfig.errorHandling.circuitBreakerThreshold) {
        providerStatus.jpmorgan.available = false;
      }
      throw new Error(`JPMorgan authentication failed: ${error.response?.data?.error_description || error.message}`);
    }
  }

  invalidateToken() {
    this.cachedToken = null;
    this.tokenExpiresAt = null;
  }
}

// JPMorgan Payroll Service
class JPMorganPayrollService {
  constructor() {
    this.auth = new JPMorganAuthService();
    this.baseUrl = financialConfig.jpmorgan.apiBaseUrl;
    this.endpoints = financialConfig.jpmorgan.endpoints;
    this.payrollConfig = financialConfig.jpmorgan.payroll;
  }

  async makeAuthenticatedRequest(method, endpoint, data = null, params = {}) {
    if (!checkRateLimit('jpmorgan')) {
      throw new Error('JPMorgan API rate limit exceeded. Please try again later.');
    }

    const accessToken = await this.auth.getAccessToken();

    try {
      const config = {
        method,
        url: `${this.baseUrl}${endpoint}`,
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        params,
        timeout: financialConfig.errorHandling.timeout
      };

      if (data) {
        config.data = data;
      }

      const response = await axios(config);

      providerStatus.jpmorgan.lastChecked = new Date();
      providerStatus.jpmorgan.available = true;
      providerStatus.jpmorgan.errorCount = 0;

      return response.data;
    } catch (error) {
      // If 401, invalidate token and retry once
      if (error.response?.status === 401) {
        this.auth.invalidateToken();
        const newToken = await this.auth.getAccessToken();
        try {
          const retryConfig = {
            method,
            url: `${this.baseUrl}${endpoint}`,
            headers: {
              'Authorization': `Bearer ${newToken}`,
              'Content-Type': 'application/json',
              'Accept': 'application/json'
            },
            params,
            timeout: financialConfig.errorHandling.timeout
          };
          if (data) retryConfig.data = data;
          const retryResponse = await axios(retryConfig);
          return retryResponse.data;
        } catch (retryError) {
          providerStatus.jpmorgan.errorCount++;
          throw retryError;
        }
      }

      providerStatus.jpmorgan.errorCount++;
      if (providerStatus.jpmorgan.errorCount >= financialConfig.errorHandling.circuitBreakerThreshold) {
        providerStatus.jpmorgan.available = false;
      }
      throw error;
    }
  }

  validatePayrollPayment(payment) {
    const errors = [];

    if (!payment.employeeId) {
      errors.push('employeeId is required');
    }
    if (!payment.amount || payment.amount < this.payrollConfig.minPaymentAmount) {
      errors.push(`amount must be at least ${this.payrollConfig.minPaymentAmount}`);
    }
    if (payment.amount > this.payrollConfig.maxSinglePaymentAmount) {
      errors.push(`amount cannot exceed ${this.payrollConfig.maxSinglePaymentAmount}`);
    }
    if (!payment.destinationAccount?.routingNumber || !/^\d{9}$/.test(payment.destinationAccount.routingNumber)) {
      errors.push('Valid 9-digit routing number is required');
    }
    if (!payment.destinationAccount?.accountNumber || !/^\d{4,17}$/.test(payment.destinationAccount.accountNumber)) {
      errors.push('Valid account number (4-17 digits) is required');
    }
    if (payment.paymentType && !this.payrollConfig.supportedTypes.includes(payment.paymentType)) {
      errors.push(`paymentType must be one of: ${this.payrollConfig.supportedTypes.join(', ')}`);
    }

    return errors;
  }

  async createPayrollBatch(batchData, userId) {
    const { name, description, payments, effectiveDate } = batchData;

    if (!payments || !Array.isArray(payments) || payments.length === 0) {
      throw new Error('At least one payment is required in the batch');
    }
    if (payments.length > this.payrollConfig.maxBatchSize) {
      throw new Error(`Batch size cannot exceed ${this.payrollConfig.maxBatchSize} payments`);
    }
    if (!effectiveDate) {
      throw new Error('effectiveDate is required');
    }

    // Validate all payments
    const allErrors = [];
    payments.forEach((payment, index) => {
      const errors = this.validatePayrollPayment(payment);
      if (errors.length > 0) {
        allErrors.push({ index, employeeId: payment.employeeId, errors });
      }
    });

    if (allErrors.length > 0) {
      const error = new Error('Payment validation failed');
      error.validationErrors = allErrors;
      throw error;
    }

    const totalAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    const batchId = `PAYROLL_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Build payment records
    const paymentRecords = payments.map((p, index) => {
      const paymentId = `${batchId}_PAY_${index + 1}`;
      return {
        paymentId,
        employeeId: p.employeeId,
        employeeName: p.employeeName || '',
        amount: p.amount,
        paymentType: p.paymentType || 'ACH_DIRECT_DEPOSIT',
        status: 'PENDING'
      };
    });

    // Submit to JPMorgan API
    const apiPayload = {
      batchId,
      payments: payments.map((p, index) => ({
        employeeId: p.employeeId,
        amount: p.amount,
        currency: 'USD',
        destinationAccount: `routing:${p.destinationAccount.routingNumber}|account:${p.destinationAccount.accountNumber}`,
        type: p.paymentType || 'ACH_DIRECT_DEPOSIT'
      })),
      totalAmount,
      effectiveDate
    };

    let jpmResponse;
    try {
      jpmResponse = await this.makeAuthenticatedRequest(
        'POST',
        this.endpoints.payrollBatch,
        apiPayload
      );
    } catch (apiError) {
      // Store batch as DRAFT if API call fails
      const batch = await PayrollBatch.create({
        batchId,
        userId,
        name: name || `Payroll Batch ${new Date(effectiveDate).toLocaleDateString()}`,
        description,
        payments: paymentRecords,
        totalAmount,
        totalPayments: payments.length,
        effectiveDate: new Date(effectiveDate),
        status: 'DRAFT',
        statusMessage: `API submission failed: ${apiError.message}`,
        summary: { pending: payments.length, completed: 0, failed: 0, totalProcessed: 0 }
      });

      return {
        batchId: batch.batchId,
        status: batch.status,
        statusMessage: batch.statusMessage,
        totalAmount,
        totalPayments: payments.length,
        effectiveDate,
        createdAt: batch.createdAt
      };
    }

    // Save individual payment records
    for (const p of payments) {
      const paymentId = `${batchId}_PAY_${payments.indexOf(p) + 1}`;
      await PayrollPayment.create({
        paymentId,
        batchId,
        employeeId: p.employeeId,
        employeeName: p.employeeName,
        amount: p.amount,
        destinationAccount: {
          routingNumber: p.destinationAccount.routingNumber,
          accountNumber: p.destinationAccount.accountNumber,
          accountType: p.destinationAccount.accountType || 'CHECKING'
        },
        paymentType: p.paymentType || 'ACH_DIRECT_DEPOSIT',
        status: 'PENDING',
        description: p.description
      });
    }

    // Save batch record
    const batch = await PayrollBatch.create({
      batchId,
      userId,
      name: name || `Payroll Batch ${new Date(effectiveDate).toLocaleDateString()}`,
      description,
      payments: paymentRecords,
      totalAmount,
      totalPayments: payments.length,
      effectiveDate: new Date(effectiveDate),
      status: 'SUBMITTED',
      jpmBatchReference: jpmResponse?.batchReference || jpmResponse?.id,
      submittedAt: new Date(),
      summary: { pending: payments.length, completed: 0, failed: 0, totalProcessed: 0 }
    });

    return {
      batchId: batch.batchId,
      status: batch.status,
      jpmBatchReference: batch.jpmBatchReference,
      totalAmount,
      totalPayments: payments.length,
      effectiveDate,
      submittedAt: batch.submittedAt,
      createdAt: batch.createdAt
    };
  }

  async getPayrollBatchStatus(batchId) {
    // Get local record
    const batch = await PayrollBatch.findOne({ batchId });
    if (!batch) {
      throw new Error(`Payroll batch ${batchId} not found`);
    }

    // Try to get latest status from JPMorgan API
    try {
      const apiStatus = await this.makeAuthenticatedRequest(
        'GET',
        `${this.endpoints.payrollBatchStatus}${batchId}`
      );

      // Update local record with API status
      if (apiStatus.status) {
        batch.status = apiStatus.status;
        batch.statusMessage = apiStatus.statusMessage || '';
        if (apiStatus.summary) {
          batch.summary = apiStatus.summary;
        }
        if (apiStatus.status === 'COMPLETED' || apiStatus.status === 'PARTIALLY_COMPLETED') {
          batch.completedAt = new Date();
        }
        batch.updatedAt = new Date();
        await batch.save();
      }
    } catch (apiError) {
      // Return local data if API is unavailable
      console.error(`Failed to fetch JPM batch status for ${batchId}:`, apiError.message);
    }

    return {
      batchId: batch.batchId,
      name: batch.name,
      status: batch.status,
      statusMessage: batch.statusMessage,
      totalAmount: batch.totalAmount,
      totalPayments: batch.totalPayments,
      currency: batch.currency,
      effectiveDate: batch.effectiveDate,
      summary: batch.summary,
      payments: batch.payments,
      submittedAt: batch.submittedAt,
      completedAt: batch.completedAt,
      createdAt: batch.createdAt,
      updatedAt: batch.updatedAt
    };
  }

  async createQuickPay(paymentData, userId) {
    const { payerAccount, payee, amount, purpose, deliverySpeed, description } = paymentData;

    if (!payerAccount) throw new Error('payerAccount is required');
    if (!payee?.name) throw new Error('payee.name is required');
    if (!payee?.routingNumber || !/^\d{9}$/.test(payee.routingNumber)) {
      throw new Error('Valid 9-digit payee routing number is required');
    }
    if (!payee?.accountNumber || !/^\d{4,17}$/.test(payee.accountNumber)) {
      throw new Error('Valid payee account number (4-17 digits) is required');
    }
    if (!amount || amount < 0.01) throw new Error('amount must be at least 0.01');
    if (amount > this.payrollConfig.maxSinglePaymentAmount) {
      throw new Error(`amount cannot exceed ${this.payrollConfig.maxSinglePaymentAmount}`);
    }

    const transactionId = `QP_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const apiPayload = {
      transactionId,
      payerAccount,
      payee: {
        name: payee.name,
        accountType: payee.accountType || 'CHECKING',
        routingNumber: payee.routingNumber,
        accountNumber: payee.accountNumber
      },
      amount,
      currency: 'USD',
      purpose: purpose || 'OTHER',
      deliverySpeed: deliverySpeed || 'SAME_DAY'
    };

    let jpmResponse;
    let status = 'PENDING';
    let statusMessage = '';

    try {
      jpmResponse = await this.makeAuthenticatedRequest(
        'POST',
        this.endpoints.quickPay,
        apiPayload
      );
      status = 'PROCESSING';
    } catch (apiError) {
      statusMessage = `API submission failed: ${apiError.message}`;
    }

    const transaction = await QuickPayTransaction.create({
      transactionId,
      userId,
      payerAccount,
      payee: {
        name: payee.name,
        accountType: payee.accountType || 'CHECKING',
        routingNumber: payee.routingNumber,
        accountNumber: payee.accountNumber,
        email: payee.email,
        phone: payee.phone
      },
      amount,
      purpose: purpose || 'OTHER',
      deliverySpeed: deliverySpeed || 'SAME_DAY',
      status,
      statusMessage,
      jpmTransactionReference: jpmResponse?.transactionReference || jpmResponse?.id,
      estimatedDelivery: jpmResponse?.estimatedDelivery ? new Date(jpmResponse.estimatedDelivery) : null
    });

    return {
      transactionId: transaction.transactionId,
      status: transaction.status,
      statusMessage: transaction.statusMessage || undefined,
      jpmTransactionReference: transaction.jpmTransactionReference,
      amount: transaction.amount,
      currency: transaction.currency,
      payee: { name: payee.name },
      deliverySpeed: transaction.deliverySpeed,
      estimatedDelivery: transaction.estimatedDelivery,
      createdAt: transaction.createdAt
    };
  }

  async getQuickPayStatus(transactionId) {
    const transaction = await QuickPayTransaction.findOne({ transactionId });
    if (!transaction) {
      throw new Error(`Quick pay transaction ${transactionId} not found`);
    }

    // Try to get latest status from JPMorgan API
    try {
      const apiStatus = await this.makeAuthenticatedRequest(
        'GET',
        `${this.endpoints.quickPayStatus}${transactionId}`
      );

      if (apiStatus.status) {
        transaction.status = apiStatus.status;
        transaction.statusMessage = apiStatus.statusMessage || '';
        if (apiStatus.status === 'COMPLETED') {
          transaction.completedAt = new Date();
        }
        transaction.updatedAt = new Date();
        await transaction.save();
      }
    } catch (apiError) {
      console.error(`Failed to fetch JPM quick pay status for ${transactionId}:`, apiError.message);
    }

    return {
      transactionId: transaction.transactionId,
      status: transaction.status,
      statusMessage: transaction.statusMessage,
      amount: transaction.amount,
      currency: transaction.currency,
      payee: transaction.payee,
      payerAccount: transaction.payerAccount,
      purpose: transaction.purpose,
      deliverySpeed: transaction.deliverySpeed,
      estimatedDelivery: transaction.estimatedDelivery,
      completedAt: transaction.completedAt,
      createdAt: transaction.createdAt,
      updatedAt: transaction.updatedAt
    };
  }

  async listPayments(filters = {}) {
    const { status, startDate, endDate, limit = 50, offset = 0 } = filters;

    const query = {};
    if (status) query.status = status;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const [batches, quickPays, totalBatches, totalQuickPays] = await Promise.all([
      PayrollBatch.find(query).sort({ createdAt: -1 }).skip(offset).limit(limit).lean(),
      QuickPayTransaction.find(query).sort({ createdAt: -1 }).skip(offset).limit(limit).lean(),
      PayrollBatch.countDocuments(query),
      QuickPayTransaction.countDocuments(query)
    ]);

    return {
      batches,
      quickPays,
      pagination: {
        totalBatches,
        totalQuickPays,
        total: totalBatches + totalQuickPays,
        limit,
        offset
      }
    };
  }

  getProviderStatus() {
    return {
      jpmorgan: {
        ...providerStatus.jpmorgan,
        configured: !!(financialConfig.jpmorgan.clientId && financialConfig.jpmorgan.clientSecret),
        tokenUrl: financialConfig.jpmorgan.tokenUrl,
        apiBaseUrl: financialConfig.jpmorgan.apiBaseUrl
      }
    };
  }
}

// Financial Data Manager
class FinancialDataManager {
  constructor() {
    this.alphaVantage = new AlphaVantageService();
    this.yahooFinance = new YahooFinanceService();
    this.plaid = new PlaidService();
    this.jpmorgan = new JPMorganPayrollService();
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
}

module.exports = {
  AlphaVantageService,
  YahooFinanceService,
  PlaidService,
  JPMorganAuthService,
  JPMorganPayrollService,
  FinancialDataManager
};
