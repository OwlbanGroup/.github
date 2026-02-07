/**
 * Test script for Transfer for Platforms API endpoints
 * This script tests all the implemented endpoints
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:3000';
let authToken = '';

// Test data
const testData = {
  username: 'testuser_' + Date.now(),
  password: 'testpassword123',
  originator_client_id: 'test_originator_' + Date.now(),
  person_id: null,
  funding_account_id: null
};

// Helper function to make authenticated requests
async function makeRequest(method, endpoint, data = null) {
  try {
    const config = {
      method,
      url: `${BASE_URL}${endpoint}`,
      headers: authToken ? { 'Authorization': `Bearer ${authToken}` } : {},
      data
    };
    const response = await axios(config);
    return { success: true, data: response.data };
  } catch (error) {
    return {
      success: false,
      error: error.response?.data || error.message,
      status: error.response?.status
    };
  }
}

// Test functions
async function testRegister() {
  console.log('\n1. Testing User Registration...');
  const result = await makeRequest('POST', '/api/auth/register', {
    username: testData.username,
    password: testData.password
  });
  console.log('Result:', JSON.stringify(result, null, 2));
  return result.success;
}

async function testLogin() {
  console.log('\n2. Testing User Login...');
  const result = await makeRequest('POST', '/api/auth/login', {
    username: testData.username,
    password: testData.password
  });
  if (result.success && result.data.token) {
    authToken = result.data.token;
    console.log('Login successful, token received');
  }
  console.log('Result:', JSON.stringify(result, null, 2));
  return result.success;
}

async function testCreateOriginator() {
  console.log('\n3. Testing Create Originator...');
  const result = await makeRequest('POST', '/api/transfer/platform/originator/create', {
    originator_client_id: testData.originator_client_id,
    tos_acceptance_metadata: {
      agreement_accepted: true,
      originator_ip_address: '192.0.2.42',
      agreement_accepted_at: new Date().toISOString()
    },
    originator_reviewed_at: new Date().toISOString(),
    webhook: 'https://example.com/webhook'
  });
  console.log('Result:', JSON.stringify(result, null, 2));
  return result.success;
}

async function testCreatePerson() {
  console.log('\n4. Testing Create Person...');
  const result = await makeRequest('POST', '/api/transfer/platform/person/create', {
    originator_client_id: testData.originator_client_id,
    name: {
      given_name: 'John',
      family_name: 'Doe'
    },
    email_address: 'john.doe@example.com',
    phone_number: '+12223334444',
    address: {
      street: '123 Main St',
      street2: 'Apt 456',
      city: 'San Francisco',
      region: 'CA',
      postal_code: '94105',
      country: 'US'
    },
    id_number: {
      type: 'us_ssn',
      value: '123456789'
    },
    date_of_birth: '1990-01-15',
    relationship_to_originator: 'BENEFICIAL_OWNER',
    ownership_percentage: 50,
    title: 'CEO'
  });
  if (result.success && result.data.person_id) {
    testData.person_id = result.data.person_id;
    console.log('Person created with ID:', testData.person_id);
  }
  console.log('Result:', JSON.stringify(result, null, 2));
  return result.success;
}

async function testSubmitRequirement() {
  console.log('\n5. Testing Submit Requirement...');
  const result = await makeRequest('POST', '/api/transfer/platform/requirement/submit', {
    originator_client_id: testData.originator_client_id,
    requirement_submissions: [
      {
        requirement_type: 'BUSINESS_NAME',
        value: 'Test Business Inc.'
      },
      {
        requirement_type: 'BUSINESS_EIN',
        value: '12-3456789'
      },
      {
        requirement_type: 'BUSINESS_ORG_TYPE',
        value: 'LIMITED LIABILITY COMPANY'
      },
      {
        requirement_type: 'BUSINESS_INDUSTRY',
        value: 'TECHNOLOGY'
      },
      {
        requirement_type: 'BUSINESS_ADDRESS',
        value: JSON.stringify({
          city: 'San Francisco',
          country: 'US',
          postal_code: '94105',
          region: 'CA',
          street: '123 Market St',
          street2: 'Suite 400'
        })
      }
    ]
  });
  console.log('Result:', JSON.stringify(result, null, 2));
  return result.success;
}

async function testGetOriginator() {
  console.log('\n6. Testing Get Originator...');
  const result = await makeRequest('POST', '/api/transfer/originator/get', {
    originator_client_id: testData.originator_client_id
  });
  console.log('Result:', JSON.stringify(result, null, 2));
  return result.success;
}

async function testListOriginators() {
  console.log('\n7. Testing List Originators...');
  const result = await makeRequest('POST', '/api/transfer/originator/list', {
    count: 10,
    offset: 0
  });
  console.log('Result:', JSON.stringify(result, null, 2));
  return result.success;
}

async function testCreateFundingAccount() {
  console.log('\n8. Testing Create Funding Account...');
  const result = await makeRequest('POST', '/api/transfer/originator/funding_account/create', {
    originator_client_id: testData.originator_client_id,
    funding_account: {
      access_token: 'access-sandbox-test-token',
      account_id: 'test-account-id-123',
      display_name: 'Test Funding Account'
    }
  });
  if (result.success && result.data.funding_account_id) {
    testData.funding_account_id = result.data.funding_account_id;
    console.log('Funding account created with ID:', testData.funding_account_id);
  }
  console.log('Result:', JSON.stringify(result, null, 2));
  return result.success;
}

async function testGetPersons() {
  console.log('\n9. Testing Get Persons (Helper Endpoint)...');
  const result = await makeRequest('GET', `/api/transfer/originator/${testData.originator_client_id}/persons`);
  console.log('Result:', JSON.stringify(result, null, 2));
  return result.success;
}

async function testGetRequirements() {
  console.log('\n10. Testing Get Requirements (Helper Endpoint)...');
  const result = await makeRequest('GET', `/api/transfer/originator/${testData.originator_client_id}/requirements`);
  console.log('Result:', JSON.stringify(result, null, 2));
  return result.success;
}

// Validation tests
async function testValidationErrors() {
  console.log('\n11. Testing Validation Errors...');
  
  // Test missing required fields
  console.log('\n11a. Testing missing originator_client_id...');
  const result1 = await makeRequest('POST', '/api/transfer/platform/originator/create', {
    tos_acceptance_metadata: {
      agreement_accepted: true,
      originator_ip_address: '192.0.2.42',
      agreement_accepted_at: new Date().toISOString()
    },
    originator_reviewed_at: new Date().toISOString()
  });
  console.log('Result:', JSON.stringify(result1, null, 2));
  
  // Test invalid email
  console.log('\n11b. Testing invalid email address...');
  const result2 = await makeRequest('POST', '/api/transfer/platform/person/create', {
    originator_client_id: testData.originator_client_id,
    name: {
      given_name: 'Jane',
      family_name: 'Smith'
    },
    email_address: 'invalid-email'
  });
  console.log('Result:', JSON.stringify(result2, null, 2));
  
  // Test invalid phone number
  console.log('\n11c. Testing invalid phone number...');
  const result3 = await makeRequest('POST', '/api/transfer/platform/person/create', {
    originator_client_id: testData.originator_client_id,
    name: {
      given_name: 'Jane',
      family_name: 'Smith'
    },
    phone_number: '123-456-7890'
  });
  console.log('Result:', JSON.stringify(result3, null, 2));
  
  return true;
}

// Run all tests
async function runTests() {
  console.log('='.repeat(60));
  console.log('Transfer for Platforms API Test Suite');
  console.log('='.repeat(60));
  
  const results = {
    passed: 0,
    failed: 0,
    total: 0
  };
  
  const tests = [
    { name: 'Register', fn: testRegister },
    { name: 'Login', fn: testLogin },
    { name: 'Create Originator', fn: testCreateOriginator },
    { name: 'Create Person', fn: testCreatePerson },
    { name: 'Submit Requirement', fn: testSubmitRequirement },
    { name: 'Get Originator', fn: testGetOriginator },
    { name: 'List Originators', fn: testListOriginators },
    { name: 'Create Funding Account', fn: testCreateFundingAccount },
    { name: 'Get Persons', fn: testGetPersons },
    { name: 'Get Requirements', fn: testGetRequirements },
    { name: 'Validation Errors', fn: testValidationErrors }
  ];
  
  for (const test of tests) {
    results.total++;
    try {
      const success = await test.fn();
      if (success) {
        results.passed++;
        console.log(`✅ ${test.name} - PASSED`);
      } else {
        results.failed++;
        console.log(`❌ ${test.name} - FAILED`);
      }
    } catch (error) {
      results.failed++;
      console.log(`❌ ${test.name} - ERROR:`, error.message);
    }
    
    // Wait a bit between tests
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  console.log('\n' + '='.repeat(60));
  console.log('Test Results Summary');
  console.log('='.repeat(60));
  console.log(`Total Tests: ${results.total}`);
  console.log(`Passed: ${results.passed}`);
  console.log(`Failed: ${results.failed}`);
  console.log(`Success Rate: ${((results.passed / results.total) * 100).toFixed(2)}%`);
  console.log('='.repeat(60));
}

// Check if server is running
async function checkServer() {
  try {
    await axios.get(`${BASE_URL}/health`);
    console.log('✅ Server is running');
    return true;
  } catch (error) {
    console.log('❌ Server is not running. Please start the server first with: npm start');
    return false;
  }
}

// Main execution
(async () => {
  const serverRunning = await checkServer();
  if (serverRunning) {
    await runTests();
  }
  process.exit(0);
})();
