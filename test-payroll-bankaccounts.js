/**
 * Test Script for Payroll and Bank Accounts Functionality
 * 
 * This script demonstrates the activation of payroll and bank accounts features.
 * Run this after starting the server to verify all endpoints are working.
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:3000';
let authToken = '';
let bankAccountId = '';
let payrollId = '';

// Helper function to make authenticated requests
const makeRequest = async (method, endpoint, data = null) => {
  try {
    const config = {
      method,
      url: `${BASE_URL}${endpoint}`,
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json'
      }
    };
    
    if (data) {
      config.data = data;
    }
    
    const response = await axios(config);
    return response.data;
  } catch (error) {
    console.error(`Error in ${method} ${endpoint}:`, error.response?.data || error.message);
    throw error;
  }
};

// Test functions
async function testAuthentication() {
  console.log('\n📝 Testing Authentication...');
  
  try {
    // Register a test user
    const registerData = {
      username: `testuser_${Date.now()}`,
      password: 'TestPassword123!'
    };
    
    await axios.post(`${BASE_URL}/api/auth/register`, registerData);
    console.log('✅ User registered successfully');
    
    // Login
    const loginResponse = await axios.post(`${BASE_URL}/api/auth/login`, registerData);
    authToken = loginResponse.data.token;
    console.log('✅ User logged in successfully');
    console.log('   Token:', authToken.substring(0, 20) + '...');
    
    return true;
  } catch (error) {
    console.error('❌ Authentication failed:', error.response?.data || error.message);
    return false;
  }
}

async function testBankAccounts() {
  console.log('\n🏦 Testing Bank Accounts...');
  
  try {
    // Create a bank account
    const accountData = {
      accountName: 'Test Checking Account',
      accountType: 'checking',
      accountNumber: '1234567890',
      routingNumber: '021000021',
      institution: {
        name: 'Test Bank',
        id: 'test_bank_001'
      },
      balance: {
        current: 10000.00,
        available: 9500.00,
        currency: 'USD'
      },
      isPrimary: true
    };
    
    const createResponse = await makeRequest('POST', '/api/financial/banking/accounts', accountData);
    bankAccountId = createResponse.account.accountId;
    console.log('✅ Bank account created');
    console.log('   Account ID:', bankAccountId);
    console.log('   Account Name:', createResponse.account.accountName);
    console.log('   Balance:', `$${createResponse.account.balance.current}`);
    
    // Get all bank accounts
    const accountsResponse = await makeRequest('GET', '/api/financial/banking/accounts');
    console.log('✅ Retrieved all bank accounts');
    console.log('   Total accounts:', accountsResponse.count);
    
    // Get specific bank account
    const accountResponse = await makeRequest('GET', `/api/financial/banking/accounts/${bankAccountId}`);
    console.log('✅ Retrieved specific bank account');
    console.log('   Account Type:', accountResponse.account.accountType);
    console.log('   Status:', accountResponse.account.status);
    
    // Update bank account
    const updateData = {
      balance: {
        current: 12000.00,
        available: 11500.00
      }
    };
    const updateResponse = await makeRequest('PUT', `/api/financial/banking/accounts/${bankAccountId}`, updateData);
    console.log('✅ Bank account updated');
    console.log('   New Balance:', `$${updateResponse.account.balance.current}`);
    
    return true;
  } catch (error) {
    console.error('❌ Bank account tests failed');
    return false;
  }
}

async function testPayroll() {
  console.log('\n💰 Testing Payroll...');
  
  try {
    // Create a payroll entry
    const payrollData = {
      employeeId: 'EMP001',
      employeeName: {
        firstName: 'John',
        lastName: 'Doe',
        middleName: 'Michael'
      },
      department: 'Engineering',
      position: 'Senior Developer',
      payPeriod: {
        startDate: '2026-02-01',
        endDate: '2026-02-15',
        payDate: '2026-02-20',
        type: 'bi-weekly'
      },
      earnings: {
        regularHours: 80,
        overtimeHours: 5,
        hourlyRate: 50,
        regularPay: 4000.00,
        overtimePay: 375.00,
        bonus: 500.00,
        commission: 0,
        other: 0
      },
      deductions: {
        federalTax: 875.00,
        stateTax: 292.50,
        socialSecurity: 302.25,
        medicare: 70.69,
        healthInsurance: 150.00,
        retirement401k: 487.50,
        other: 0
      },
      paymentMethod: 'direct_deposit',
      notes: 'Test payroll entry'
    };
    
    const createResponse = await makeRequest('POST', '/api/financial/payroll', payrollData);
    payrollId = createResponse.payroll._id;
    console.log('✅ Payroll entry created');
    console.log('   Payroll ID:', payrollId);
    console.log('   Employee:', `${createResponse.payroll.employeeName.firstName} ${createResponse.payroll.employeeName.lastName}`);
    console.log('   Gross Pay:', `$${createResponse.payroll.earnings.grossPay.toFixed(2)}`);
    console.log('   Total Deductions:', `$${createResponse.payroll.deductions.totalDeductions.toFixed(2)}`);
    console.log('   Net Pay:', `$${createResponse.payroll.netPay.toFixed(2)}`);
    console.log('   Status:', createResponse.payroll.status);
    
    // Get all payroll entries
    const payrollsResponse = await makeRequest('GET', '/api/financial/payroll');
    console.log('✅ Retrieved all payroll entries');
    console.log('   Total payrolls:', payrollsResponse.count);
    
    // Get specific payroll entry
    const payrollResponse = await makeRequest('GET', `/api/financial/payroll/${payrollId}`);
    console.log('✅ Retrieved specific payroll entry');
    console.log('   Department:', payrollResponse.payroll.department);
    console.log('   Position:', payrollResponse.payroll.position);
    
    // Update payroll entry
    const updateData = {
      earnings: {
        bonus: 1000.00
      },
      notes: 'Updated with performance bonus'
    };
    const updateResponse = await makeRequest('PUT', `/api/financial/payroll/${payrollId}`, updateData);
    console.log('✅ Payroll entry updated');
    console.log('   New Gross Pay:', `$${updateResponse.payroll.earnings.grossPay.toFixed(2)}`);
    console.log('   New Net Pay:', `$${updateResponse.payroll.netPay.toFixed(2)}`);
    
    // Process payroll
    const processResponse = await makeRequest('POST', `/api/financial/payroll/${payrollId}/process`);
    console.log('✅ Payroll processed');
    console.log('   Status:', processResponse.payroll.status);
    console.log('   Processed At:', processResponse.payroll.processedAt);
    
    // Mark as paid
    const paidResponse = await makeRequest('POST', `/api/financial/payroll/${payrollId}/paid`);
    console.log('✅ Payroll marked as paid');
    console.log('   Status:', paidResponse.payroll.status);
    console.log('   Paid At:', paidResponse.payroll.paidAt);
    
    // Get payroll summary
    const summaryResponse = await makeRequest('GET', '/api/financial/payroll/summary/report?startDate=2026-01-01&endDate=2026-12-31');
    console.log('✅ Retrieved payroll summary');
    console.log('   Total Payrolls:', summaryResponse.summary.totalPayrolls);
    console.log('   Total Gross Pay:', `$${summaryResponse.summary.totalGrossPay.toFixed(2)}`);
    console.log('   Total Net Pay:', `$${summaryResponse.summary.totalNetPay.toFixed(2)}`);
    console.log('   Average Net Pay:', `$${summaryResponse.summary.averageNetPay.toFixed(2)}`);
    
    return true;
  } catch (error) {
    console.error('❌ Payroll tests failed');
    return false;
  }
}

async function testIntegration() {
  console.log('\n🔗 Testing Integration (Payroll + Bank Account)...');
  
  try {
    // Create a payroll entry linked to the bank account
    const payrollData = {
      employeeId: 'EMP002',
      employeeName: {
        firstName: 'Jane',
        lastName: 'Smith'
      },
      department: 'Sales',
      position: 'Sales Manager',
      payPeriod: {
        startDate: '2026-02-01',
        endDate: '2026-02-15',
        payDate: '2026-02-20',
        type: 'bi-weekly'
      },
      earnings: {
        regularHours: 80,
        hourlyRate: 60,
        regularPay: 4800.00,
        overtimePay: 0,
        bonus: 1000.00,
        commission: 500.00,
        other: 0
      },
      deductions: {
        federalTax: 1260.00,
        stateTax: 378.00,
        socialSecurity: 390.60,
        medicare: 91.35,
        healthInsurance: 200.00,
        retirement401k: 630.00,
        other: 0
      },
      paymentMethod: 'direct_deposit',
      bankAccount: bankAccountId,
      notes: 'Payroll linked to bank account'
    };
    
    const createResponse = await makeRequest('POST', '/api/financial/payroll', payrollData);
    console.log('✅ Payroll created with bank account link');
    console.log('   Employee:', `${createResponse.payroll.employeeName.firstName} ${createResponse.payroll.employeeName.lastName}`);
    console.log('   Net Pay:', `$${createResponse.payroll.netPay.toFixed(2)}`);
    console.log('   Payment Method:', createResponse.payroll.paymentMethod);
    
    return true;
  } catch (error) {
    console.error('❌ Integration tests failed');
    return false;
  }
}

// Main test runner
async function runTests() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║  Payroll and Bank Accounts Functionality Test Suite       ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  
  const results = {
    authentication: false,
    bankAccounts: false,
    payroll: false,
    integration: false
  };
  
  try {
    // Test authentication
    results.authentication = await testAuthentication();
    
    if (results.authentication) {
      // Test bank accounts
      results.bankAccounts = await testBankAccounts();
      
      // Test payroll
      results.payroll = await testPayroll();
      
      // Test integration
      results.integration = await testIntegration();
    }
    
    // Print summary
    console.log('\n╔════════════════════════════════════════════════════════════╗');
    console.log('║  Test Results Summary                                      ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\n   Authentication:        ${results.authentication ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`   Bank Accounts:         ${results.bankAccounts ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`   Payroll:               ${results.payroll ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`   Integration:           ${results.integration ? '✅ PASSED' : '❌ FAILED'}`);
    
    const allPassed = Object.values(results).every(r => r === true);
    console.log(`\n   Overall Status:        ${allPassed ? '✅ ALL TESTS PASSED' : '❌ SOME TESTS FAILED'}`);
    console.log('\n╚════════════════════════════════════════════════════════════╝\n');
    
    process.exit(allPassed ? 0 : 1);
    
  } catch (error) {
    console.error('\n❌ Test suite failed with error:', error.message);
    process.exit(1);
  }
}

// Check if server is running
async function checkServer() {
  try {
    await axios.get(`${BASE_URL}/health`);
    console.log('✅ Server is running\n');
    return true;
  } catch (error) {
    console.error('❌ Server is not running. Please start the server first:');
    console.error('   npm start');
    console.error('   or');
    console.error('   node app.js\n');
    return false;
  }
}

// Run the tests
(async () => {
  const serverRunning = await checkServer();
  if (serverRunning) {
    await runTests();
  } else {
    process.exit(1);
  }
})();
