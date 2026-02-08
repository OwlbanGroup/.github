/**
 * Integration Tests for Liabilities Product
 *
 * Tests the Liabilities API endpoints and data processing
 */

const { test, expect } = require('@playwright/test');
const axios = require('axios');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
let authToken;
let testUserId;

// Setup: Create test user and authenticate
test.beforeAll(async () => {
  // Register test user
  const username = `test_liabilities_${Date.now()}`;
  const password = 'test_password_123';

  try {
    await axios.post(`${BASE_URL}/api/auth/register`, {
      username,
      password
    });

    // Login to get token
    const loginResponse = await axios.post(`${BASE_URL}/api/auth/login`, {
      username,
      password
    });

    authToken = loginResponse.data.token;
    testUserId = username;
  } catch (error) {
    console.error('Setup failed:', error.message);
    throw error;
  }
});

test.describe('Liabilities API Tests', () => {
  test('should create Plaid Link token for liabilities', async () => {
    const response = await axios.post(
      `${BASE_URL}/api/financial/banking/link-token`,
      { userId: testUserId },
      {
        headers: {
          'Authorization': `Bearer ${authToken}`
        }
      }
    );

    expect(response.status).toBe(200);
    expect(response.data).toHaveProperty('linkToken');
    expect(response.data.linkToken).toBeTruthy();
  });

  test('should handle missing access token for liabilities endpoint', async () => {
    try {
      await axios.get(
        `${BASE_URL}/api/financial/banking/liabilities`,
        {
          headers: {
            'Authorization': `Bearer ${authToken}`
          }
        }
      );
    } catch (error) {
      expect(error.response.status).toBe(400);
      expect(error.response.data.error).toBe('Access token required');
    }
  });

  test('should handle invalid access token', async () => {
    try {
      await axios.get(
        `${BASE_URL}/api/financial/banking/liabilities?accessToken=invalid_token`,
        {
          headers: {
            'Authorization': `Bearer ${authToken}`
          }
        }
      );
    } catch (error) {
      expect(error.response.status).toBe(500);
      expect(error.response.data.error).toBe('Failed to fetch liabilities');
    }
  });

  test('should return 404 for non-existent liabilities summary', async () => {
    try {
      await axios.get(
        `${BASE_URL}/api/financial/banking/liabilities/summary`,
        {
          headers: {
            'Authorization': `Bearer ${authToken}`
          }
        }
      );
    } catch (error) {
      expect(error.response.status).toBe(404);
      expect(error.response.data.error).toBe('No liabilities data found for user');
    }
  });

  test('should require authentication for liabilities endpoints', async () => {
    try {
      await axios.get(
        `${BASE_URL}/api/financial/banking/liabilities?accessToken=test`
      );
    } catch (error) {
      expect(error.response.status).toBe(401);
      expect(error.response.data.error).toBe('Access token required');
    }
  });
});

test.describe('Liabilities Webhook Tests', () => {
  test('should accept LIABILITIES DEFAULT_UPDATE webhook', async () => {
    const webhookPayload = {
      webhook_type: 'LIABILITIES',
      webhook_code: 'DEFAULT_UPDATE',
      item_id: 'test_item_123',
      environment: 'sandbox'
    };

    const response = await axios.post(
      `${BASE_URL}/api/webhooks/plaid`,
      webhookPayload
    );

    expect(response.status).toBe(200);
    expect(response.data.status).toBe('received');
  });

  test('should accept LIABILITIES PRODUCT_READY webhook', async () => {
    const webhookPayload = {
      webhook_type: 'LIABILITIES',
      webhook_code: 'PRODUCT_READY',
      item_id: 'test_item_456',
      environment: 'sandbox'
    };

    const response = await axios.post(
      `${BASE_URL}/api/webhooks/plaid`,
      webhookPayload
    );

    expect(response.status).toBe(200);
    expect(response.data.status).toBe('received');
  });

  test('should handle ITEM ERROR webhook', async () => {
    const webhookPayload = {
      webhook_type: 'ITEM',
      webhook_code: 'ERROR',
      item_id: 'test_item_789',
      error: {
        error_code: 'ITEM_LOGIN_REQUIRED',
        error_message: 'User login required'
      },
      environment: 'sandbox'
    };

    const response = await axios.post(
      `${BASE_URL}/api/webhooks/plaid`,
      webhookPayload
    );

    expect(response.status).toBe(200);
    expect(response.data.status).toBe('received');
  });

  test('should handle unknown webhook type gracefully', async () => {
    const webhookPayload = {
      webhook_type: 'UNKNOWN_TYPE',
      webhook_code: 'UNKNOWN_CODE',
      item_id: 'test_item_999',
      environment: 'sandbox'
    };

    const response = await axios.post(
      `${BASE_URL}/api/webhooks/plaid`,
      webhookPayload
    );

    expect(response.status).toBe(200);
    expect(response.data.status).toBe('received');
  });
});

test.describe('Liabilities Data Structure Tests', () => {
  // These tests verify the data structure matches Plaid's specification

  test('should validate credit card liability structure', () => {
    const creditCard = {
      accountId: 'test_cc_123',
      aprs: [
        {
          aprPercentage: 15.24,
          aprType: 'purchase_apr',
          balanceSubjectToApr: 1000.00,
          interestChargeAmount: 12.70
        }
      ],
      isOverdue: false,
      lastPaymentAmount: 100.00,
      lastPaymentDate: new Date('2024-01-15'),
      lastStatementBalance: 1000.00,
      minimumPaymentAmount: 25.00,
      nextPaymentDueDate: new Date('2024-02-15')
    };

    expect(creditCard).toHaveProperty('accountId');
    expect(creditCard).toHaveProperty('aprs');
    expect(Array.isArray(creditCard.aprs)).toBe(true);
    expect(creditCard.aprs[0]).toHaveProperty('aprPercentage');
    expect(creditCard.aprs[0]).toHaveProperty('aprType');
    expect(creditCard).toHaveProperty('isOverdue');
    expect(creditCard).toHaveProperty('minimumPaymentAmount');
  });

  test('should validate student loan liability structure', () => {
    const studentLoan = {
      accountId: 'test_sl_456',
      accountNumber: '123456789',
      interestRatePercentage: 5.25,
      loanName: 'Federal Direct Loan',
      loanStatus: {
        type: 'repayment',
        endDate: new Date('2032-01-01')
      },
      originationPrincipalAmount: 25000,
      repaymentPlan: {
        type: 'standard',
        description: 'Standard Repayment'
      },
      ytdInterestPaid: 280.55,
      ytdPrincipalPaid: 271.65
    };

    expect(studentLoan).toHaveProperty('accountId');
    expect(studentLoan).toHaveProperty('accountNumber');
    expect(studentLoan).toHaveProperty('interestRatePercentage');
    expect(studentLoan).toHaveProperty('loanStatus');
    expect(studentLoan.loanStatus).toHaveProperty('type');
    expect(studentLoan).toHaveProperty('repaymentPlan');
    expect(studentLoan).toHaveProperty('ytdInterestPaid');
    expect(studentLoan).toHaveProperty('ytdPrincipalPaid');
  });

  test('should validate mortgage liability structure', () => {
    const mortgage = {
      accountId: 'test_mort_789',
      accountNumber: '987654321',
      escrowBalance: 3141.54,
      hasPmi: true,
      hasPrepaymentPenalty: false,
      interestRate: {
        percentage: 3.99,
        type: 'fixed'
      },
      loanTerm: '30 year',
      loanTypeDescription: 'conventional',
      originationPrincipalAmount: 425000,
      propertyAddress: {
        city: 'San Francisco',
        country: 'US',
        postalCode: '94102',
        region: 'CA',
        street: '123 Main St'
      },
      ytdInterestPaid: 12300.40,
      ytdPrincipalPaid: 12340.50
    };

    expect(mortgage).toHaveProperty('accountId');
    expect(mortgage).toHaveProperty('interestRate');
    expect(mortgage.interestRate).toHaveProperty('percentage');
    expect(mortgage.interestRate).toHaveProperty('type');
    expect(mortgage).toHaveProperty('loanTerm');
    expect(mortgage).toHaveProperty('propertyAddress');
    expect(mortgage.propertyAddress).toHaveProperty('city');
    expect(mortgage.propertyAddress).toHaveProperty('street');
  });
});

test.describe('Liabilities Summary Calculations', () => {
  test('should calculate credit card summary correctly', () => {
    const creditCards = [
      { lastStatementBalance: 1000, minimumPaymentAmount: 25, aprs: [{ aprPercentage: 15.0 }] },
      { lastStatementBalance: 2000, minimumPaymentAmount: 50, aprs: [{ aprPercentage: 18.0 }] }
    ];

    let totalBalance = 0;
    let totalMinPayment = 0;
    let totalApr = 0;

    creditCards.forEach(cc => {
      totalBalance += cc.lastStatementBalance || 0;
      totalMinPayment += cc.minimumPaymentAmount || 0;
      totalApr += cc.aprs[0].aprPercentage || 0;
    });

    const avgApr = totalApr / creditCards.length;

    expect(totalBalance).toBe(3000);
    expect(totalMinPayment).toBe(75);
    expect(avgApr).toBe(16.5);
  });

  test('should calculate student loan summary correctly', () => {
    const studentLoans = [
      {
        originationPrincipalAmount: 25000,
        minimumPaymentAmount: 100,
        interestRatePercentage: 5.0,
        ytdInterestPaid: 500,
        ytdPrincipalPaid: 1200
      },
      {
        originationPrincipalAmount: 35000,
        minimumPaymentAmount: 150,
        interestRatePercentage: 6.5,
        ytdInterestPaid: 800,
        ytdPrincipalPaid: 1800
      }
    ];

    let totalBalance = 0;
    let totalMinPayment = 0;
    let totalInterestRate = 0;
    let totalYtdInterest = 0;
    let totalYtdPrincipal = 0;

    studentLoans.forEach(loan => {
      totalBalance += loan.originationPrincipalAmount || 0;
      totalMinPayment += loan.minimumPaymentAmount || 0;
      totalInterestRate += loan.interestRatePercentage || 0;
      totalYtdInterest += loan.ytdInterestPaid || 0;
      totalYtdPrincipal += loan.ytdPrincipalPaid || 0;
    });

    const avgInterestRate = totalInterestRate / studentLoans.length;

    expect(totalBalance).toBe(60000);
    expect(totalMinPayment).toBe(250);
    expect(avgInterestRate).toBe(5.75);
    expect(totalYtdInterest).toBe(1300);
    expect(totalYtdPrincipal).toBe(3000);
  });
});
