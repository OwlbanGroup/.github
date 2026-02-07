/**
 * Test script for Plaid Transfer API endpoints
 * This script tests the newly implemented transfer endpoints
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:3000';
let authToken = '';

// Test data
const testUser = {
  username: 'transfer_test_user',
  password: 'test_password_123'
};

const testTransferAuth = {
  accessToken: 'access-sandbox-test-token',
  accountId: 'test-account-id',
  type: 'debit',
  network: 'ach',
  amount: '12.34',
  achClass: 'ppd',
  user: {
    legal_name: 'John Doe',
    phone_number: '555-0123',
    email_address: 'john@example.com',
    address: {
      street: '123 Main St',
      city: 'San Francisco',
      region: 'CA',
      postal_code: '94103',
      country: 'US'
    }
  },
  isoCurrencyCode: 'USD',
  idempotencyKey: `test-key-${Date.now()}`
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
async function testRegisterUser() {
  console.log('\n📝 Testing User Registration...');
  const result = await makeRequest('POST', '/api/auth/register', testUser);
  
  if (result.success || result.error?.error === 'User already exists') {
    console.log('✅ User registration successful or user already exists');
    return true;
  } else {
    console.log('❌ User registration failed:', result.error);
    return false;
  }
}

async function testLoginUser() {
  console.log('\n🔐 Testing User Login...');
  const result = await makeRequest('POST', '/api/auth/login', testUser);
  
  if (result.success && result.data.token) {
    authToken = result.data.token;
    console.log('✅ User login successful');
    console.log('   Token:', authToken.substring(0, 20) + '...');
    return true;
  } else {
    console.log('❌ User login failed:', result.error);
    return false;
  }
}

async function testCreateTransferAuthorization() {
  console.log('\n💳 Testing Create Transfer Authorization...');
  const result = await makeRequest('POST', '/api/financial/transfer/authorization/create', testTransferAuth);
  
  if (result.success) {
    console.log('✅ Transfer authorization created successfully');
    console.log('   Authorization ID:', result.data.authorization?.id);
    console.log('   Decision:', result.data.authorization?.decision);
    return result.data.authorization?.id;
  } else {
    console.log('❌ Transfer authorization failed:', result.error);
    return null;
  }
}

async function testCreateTransferAuthorizationValidation() {
  console.log('\n🔍 Testing Transfer Authorization Validation...');
  
  // Test missing required fields
  const invalidData = {
    accessToken: 'test-token',
    // Missing other required fields
  };
  
  const result = await makeRequest('POST', '/api/financial/transfer/authorization/create', invalidData);
  
  if (!result.success && result.status === 400) {
    console.log('✅ Validation working correctly - rejected invalid request');
    console.log('   Error:', result.error.error);
    return true;
  } else {
    console.log('❌ Validation not working properly');
    return false;
  }
}

async function testCancelTransferAuthorization(authorizationId) {
  console.log('\n🚫 Testing Cancel Transfer Authorization...');
  
  if (!authorizationId) {
    console.log('⚠️  Skipping - no authorization ID available');
    return false;
  }
  
  const result = await makeRequest('POST', '/api/financial/transfer/authorization/cancel', {
    authorizationId
  });
  
  if (result.success) {
    console.log('✅ Transfer authorization cancelled successfully');
    return true;
  } else {
    console.log('❌ Transfer authorization cancellation failed:', result.error);
    return false;
  }
}

async function testCreateTransfer(authorizationId) {
  console.log('\n💸 Testing Create Transfer...');
  
  if (!authorizationId) {
    console.log('⚠️  Skipping - no authorization ID available');
    return null;
  }
  
  const transferData = {
    accessToken: testTransferAuth.accessToken,
    accountId: testTransferAuth.accountId,
    authorizationId,
    amount: '12.34',
    description: 'Test Pay',
    metadata: {
      test: 'true',
      timestamp: new Date().toISOString()
    }
  };
  
  const result = await makeRequest('POST', '/api/financial/transfer/create', transferData);
  
  if (result.success) {
    console.log('✅ Transfer created successfully');
    console.log('   Transfer ID:', result.data.transfer?.id);
    console.log('   Status:', result.data.transfer?.status);
    return result.data.transfer?.id;
  } else {
    console.log('❌ Transfer creation failed:', result.error);
    return null;
  }
}

async function testGetTransferDetails(transferId) {
  console.log('\n📋 Testing Get Transfer Details...');
  
  if (!transferId) {
    console.log('⚠️  Skipping - no transfer ID available');
    return false;
  }
  
  const result = await makeRequest('GET', `/api/financial/transfer/${transferId}`);
  
  if (result.success) {
    console.log('✅ Transfer details retrieved successfully');
    console.log('   Transfer ID:', result.data.transfer?.transferId || result.data.transfer?.id);
    console.log('   Status:', result.data.transfer?.status);
    return true;
  } else {
    console.log('❌ Get transfer details failed:', result.error);
    return false;
  }
}

async function testListTransfers() {
  console.log('\n📜 Testing List Transfers...');
  
  const result = await makeRequest('GET', '/api/financial/transfers?limit=10&offset=0');
  
  if (result.success) {
    console.log('✅ Transfers listed successfully');
    console.log('   Count:', result.data.count);
    console.log('   Transfers:', result.data.transfers?.length || 0);
    return true;
  } else {
    console.log('❌ List transfers failed:', result.error);
    return false;
  }
}

async function testCancelTransfer(transferId) {
  console.log('\n🛑 Testing Cancel Transfer...');
  
  if (!transferId) {
    console.log('⚠️  Skipping - no transfer ID available');
    return false;
  }
  
  const result = await makeRequest('POST', '/api/financial/transfer/cancel', {
    transferId,
    reasonCode: 'CUST'
  });
  
  if (result.success) {
    console.log('✅ Transfer cancelled successfully');
    return true;
  } else {
    console.log('❌ Transfer cancellation failed:', result.error);
    return false;
  }
}

async function testGetAuthorizationDetails(authorizationId) {
  console.log('\n🔍 Testing Get Authorization Details...');
  
  if (!authorizationId) {
    console.log('⚠️  Skipping - no authorization ID available');
    return false;
  }
  
  const result = await makeRequest('GET', `/api/financial/transfer/authorization/${authorizationId}`);
  
  if (result.success) {
    console.log('✅ Authorization details retrieved successfully');
    console.log('   Authorization ID:', result.data.authorization?.authorizationId);
    console.log('   Status:', result.data.authorization?.status);
    return true;
  } else {
    console.log('❌ Get authorization details failed:', result.error);
    return false;
  }
}

// Main test runner
async function runTests() {
  console.log('🚀 Starting Plaid Transfer API Tests');
  console.log('=====================================');
  
  let authorizationId = null;
  let transferId = null;
  
  try {
    // Authentication tests
    await testRegisterUser();
    const loginSuccess = await testLoginUser();
    
    if (!loginSuccess) {
      console.log('\n❌ Cannot proceed without authentication');
      return;
    }
    
    // Transfer authorization tests
    await testCreateTransferAuthorizationValidation();
    authorizationId = await testCreateTransferAuthorization();
    
    if (authorizationId) {
      await testGetAuthorizationDetails(authorizationId);
    }
    
    // Transfer tests
    transferId = await testCreateTransfer(authorizationId);
    
    if (transferId) {
      await testGetTransferDetails(transferId);
    }
    
    await testListTransfers();
    
    // Cancellation tests (these might fail if transfer is already processed)
    if (transferId) {
      await testCancelTransfer(transferId);
    }
    
    // Create another authorization for cancellation test
    const authId2 = await testCreateTransferAuthorization();
    if (authId2) {
      await testCancelTransferAuthorization(authId2);
    }
    
    console.log('\n=====================================');
    console.log('✅ All tests completed!');
    console.log('\nNote: Some tests may fail if the Plaid API is not configured');
    console.log('or if running in sandbox mode without proper credentials.');
    
  } catch (error) {
    console.error('\n❌ Test suite error:', error.message);
  }
}

// Check if server is running
async function checkServer() {
  try {
    const response = await axios.get(`${BASE_URL}/health`);
    if (response.status === 200) {
      console.log('✅ Server is running');
      return true;
    }
  } catch (error) {
    console.log('❌ Server is not running. Please start the server first:');
    console.log('   npm start');
    return false;
  }
}

// Run tests
(async () => {
  const serverRunning = await checkServer();
  if (serverRunning) {
    await runTests();
  }
  process.exit(0);
})();
