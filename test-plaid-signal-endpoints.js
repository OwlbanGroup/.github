/**
 * Test file for Plaid Signal Transaction Scores and Balance endpoints
 * This file demonstrates how to use the new endpoints
 */

const axios = require('axios');

// Configuration
const BASE_URL = 'http://localhost:3000';
const TEST_TOKEN = 'your_jwt_token_here'; // Replace with actual JWT token from login

// Test data
const testData = {
  signalEvaluate: {
    access_token: 'access-sandbox-71e02f71-0960-4a27-abd2-5631e04f2175',
    account_id: '3gE5gnRzNyfXpBK5wEEKcymJ5albGVUqg77gr',
    client_transaction_id: 'txn12345',
    amount: 123.45,
    client_user_id: 'user123',
    is_recurring: false,
    default_payment_method: 'STANDARD_ACH',
    user: {
      name: {
        given_name: 'John',
        family_name: 'Doe'
      },
      phone_number: '+14151234567',
      email_address: 'john.doe@example.com',
      address: {
        street: '123 Main St',
        city: 'San Francisco',
        region: 'CA',
        postal_code: '94102',
        country: 'US'
      }
    },
    device: {
      ip_address: '192.168.1.1',
      user_agent: 'Mozilla/5.0'
    },
    ruleset_key: 'normal_risk'
  },
  signalDecisionReport: {
    client_transaction_id: 'txn12345',
    initiated: true,
    days_funds_on_hold: 0,
    decision_outcome: 'APPROVE',
    payment_method: 'STANDARD_ACH',
    amount_instantly_available: 123.45
  },
  signalReturnReport: {
    client_transaction_id: 'txn12345',
    return_code: 'R01',
    returned_at: new Date().toISOString()
  },
  signalPrepare: {
    access_token: 'access-sandbox-71e02f71-0960-4a27-abd2-5631e04f2175'
  },
  accountsBalanceGet: {
    access_token: 'access-sandbox-71e02f71-0960-4a27-abd2-5631e04f2175',
    options: {
      account_ids: ['3gE5gnRzNyfXpBK5wEEKcymJ5albGVUqg77gr']
    }
  }
};

// Helper function to make authenticated requests
async function makeRequest(endpoint, data) {
  try {
    const response = await axios.post(`${BASE_URL}${endpoint}`, data, {
      headers: {
        'Authorization': `Bearer ${TEST_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });
    return { success: true, data: response.data };
  } catch (error) {
    return {
      success: false,
      error: error.response?.data || error.message
    };
  }
}

// Test functions
async function testSignalEvaluate() {
  console.log('\n=== Testing /api/plaid/signal/evaluate ===');
  const result = await makeRequest('/api/plaid/signal/evaluate', testData.signalEvaluate);
  console.log('Result:', JSON.stringify(result, null, 2));
  return result;
}

async function testSignalDecisionReport() {
  console.log('\n=== Testing /api/plaid/signal/decision/report ===');
  const result = await makeRequest('/api/plaid/signal/decision/report', testData.signalDecisionReport);
  console.log('Result:', JSON.stringify(result, null, 2));
  return result;
}

async function testSignalReturnReport() {
  console.log('\n=== Testing /api/plaid/signal/return/report ===');
  const result = await makeRequest('/api/plaid/signal/return/report', testData.signalReturnReport);
  console.log('Result:', JSON.stringify(result, null, 2));
  return result;
}

async function testSignalPrepare() {
  console.log('\n=== Testing /api/plaid/signal/prepare ===');
  const result = await makeRequest('/api/plaid/signal/prepare', testData.signalPrepare);
  console.log('Result:', JSON.stringify(result, null, 2));
  return result;
}

async function testAccountsBalanceGet() {
  console.log('\n=== Testing /api/plaid/accounts/balance/get ===');
  const result = await makeRequest('/api/plaid/accounts/balance/get', testData.accountsBalanceGet);
  console.log('Result:', JSON.stringify(result, null, 2));
  return result;
}

// Test validation errors
async function testValidationErrors() {
  console.log('\n=== Testing Validation Errors ===');
  
  // Test missing required fields
  console.log('\n--- Testing missing access_token ---');
  const result1 = await makeRequest('/api/plaid/signal/evaluate', {
    account_id: '123',
    client_transaction_id: 'txn123',
    amount: 100
  });
  console.log('Result:', JSON.stringify(result1, null, 2));

  console.log('\n--- Testing missing client_transaction_id ---');
  const result2 = await makeRequest('/api/plaid/signal/decision/report', {
    initiated: true
  });
  console.log('Result:', JSON.stringify(result2, null, 2));

  console.log('\n--- Testing invalid initiated type ---');
  const result3 = await makeRequest('/api/plaid/signal/decision/report', {
    client_transaction_id: 'txn123',
    initiated: 'yes' // Should be boolean
  });
  console.log('Result:', JSON.stringify(result3, null, 2));
}

// Run all tests
async function runAllTests() {
  console.log('========================================');
  console.log('Plaid Signal & Balance Endpoints Tests');
  console.log('========================================');
  console.log(`Base URL: ${BASE_URL}`);
  console.log(`Note: Update TEST_TOKEN with a valid JWT token before running`);
  console.log('========================================');

  try {
    // Run validation tests first (these don't require valid Plaid credentials)
    await testValidationErrors();

    // Run endpoint tests (these require valid Plaid credentials)
    // Uncomment when you have valid credentials
    /*
    await testSignalEvaluate();
    await testSignalDecisionReport();
    await testSignalReturnReport();
    await testSignalPrepare();
    await testAccountsBalanceGet();
    */

    console.log('\n========================================');
    console.log('Tests completed!');
    console.log('========================================');
  } catch (error) {
    console.error('Test execution error:', error);
  }
}

// Export for use in other test files
module.exports = {
  testSignalEvaluate,
  testSignalDecisionReport,
  testSignalReturnReport,
  testSignalPrepare,
  testAccountsBalanceGet,
  testValidationErrors,
  runAllTests
};

// Run tests if executed directly
if (require.main === module) {
  runAllTests();
}
