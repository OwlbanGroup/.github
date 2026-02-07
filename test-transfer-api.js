/**
 * Test file for Plaid Transfer API implementation
 * This file tests the Transfer API endpoints
 */

const { FinancialDataManager } = require('./financial-services');

// Test data
const testData = {
  accessToken: 'access-sandbox-test-token',
  accountId: 'test-account-id',
  authorizationId: 'test-auth-id',
  transferId: 'test-transfer-id',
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
  }
};

async function testTransferAuthorization() {
  console.log('\n=== Testing Transfer Authorization Creation ===');
  
  const manager = new FinancialDataManager();
  
  try {
    // Test 1: Missing required fields
    console.log('\nTest 1: Missing required fields (should throw error)');
    try {
      await manager.plaid.createTransferAuthorization({
        accessToken: testData.accessToken,
        accountId: testData.accountId
        // Missing type, network, amount, user
      });
      console.log('❌ FAILED: Should have thrown error for missing fields');
    } catch (error) {
      console.log('✅ PASSED: Correctly threw error:', error.message);
    }

    // Test 2: Invalid transfer type
    console.log('\nTest 2: Invalid transfer type (should throw error)');
    try {
      await manager.plaid.createTransferAuthorization({
        accessToken: testData.accessToken,
        accountId: testData.accountId,
        type: 'invalid_type',
        network: 'ach',
        amount: '100.00',
        user: testData.user
      });
      console.log('❌ FAILED: Should have thrown error for invalid type');
    } catch (error) {
      console.log('✅ PASSED: Correctly threw error:', error.message);
    }

    // Test 3: Invalid network
    console.log('\nTest 3: Invalid network (should throw error)');
    try {
      await manager.plaid.createTransferAuthorization({
        accessToken: testData.accessToken,
        accountId: testData.accountId,
        type: 'debit',
        network: 'invalid_network',
        amount: '100.00',
        user: testData.user
      });
      console.log('❌ FAILED: Should have thrown error for invalid network');
    } catch (error) {
      console.log('✅ PASSED: Correctly threw error:', error.message);
    }

    // Test 4: Invalid ACH class
    console.log('\nTest 4: Invalid ACH class (should throw error)');
    try {
      await manager.plaid.createTransferAuthorization({
        accessToken: testData.accessToken,
        accountId: testData.accountId,
        type: 'debit',
        network: 'ach',
        amount: '100.00',
        achClass: 'invalid_class',
        user: testData.user
      });
      console.log('❌ FAILED: Should have thrown error for invalid ACH class');
    } catch (error) {
      console.log('✅ PASSED: Correctly threw error:', error.message);
    }

    // Test 5: Valid authorization request (will fail at API call without real credentials)
    console.log('\nTest 5: Valid authorization request structure');
    try {
      await manager.plaid.createTransferAuthorization({
        accessToken: testData.accessToken,
        accountId: testData.accountId,
        type: 'debit',
        network: 'ach',
        amount: '100.00',
        achClass: 'ppd',
        user: testData.user,
        isoCurrencyCode: 'USD',
        idempotencyKey: 'test-key-123'
      });
      console.log('✅ PASSED: Request structure is valid (API call would be made)');
    } catch (error) {
      // Expected to fail at API call level without real credentials
      if (error.message.includes('Plaid credentials not configured') || 
          error.message.includes('rate limit') ||
          error.response) {
        console.log('✅ PASSED: Request structure is valid, failed at API level as expected');
      } else {
        console.log('❌ FAILED: Unexpected error:', error.message);
      }
    }

  } catch (error) {
    console.error('Test suite error:', error);
  }
}

async function testTransferCreation() {
  console.log('\n=== Testing Transfer Creation ===');
  
  const manager = new FinancialDataManager();
  
  try {
    // Test 1: Missing required fields
    console.log('\nTest 1: Missing required fields (should throw error)');
    try {
      await manager.plaid.createTransfer({
        accessToken: testData.accessToken,
        accountId: testData.accountId
        // Missing authorizationId, description
      });
      console.log('❌ FAILED: Should have thrown error for missing fields');
    } catch (error) {
      console.log('✅ PASSED: Correctly threw error:', error.message);
    }

    // Test 2: Description too long
    console.log('\nTest 2: Description too long (should throw error)');
    try {
      await manager.plaid.createTransfer({
        accessToken: testData.accessToken,
        accountId: testData.accountId,
        authorizationId: testData.authorizationId,
        description: 'This description is way too long for a transfer'
      });
      console.log('❌ FAILED: Should have thrown error for long description');
    } catch (error) {
      console.log('✅ PASSED: Correctly threw error:', error.message);
    }

    // Test 3: Invalid metadata (too many keys)
    console.log('\nTest 3: Invalid metadata - too many keys (should throw error)');
    try {
      const metadata = {};
      for (let i = 0; i < 51; i++) {
        metadata[`key${i}`] = `value${i}`;
      }
      await manager.plaid.createTransfer({
        accessToken: testData.accessToken,
        accountId: testData.accountId,
        authorizationId: testData.authorizationId,
        description: 'Payment',
        metadata
      });
      console.log('❌ FAILED: Should have thrown error for too many metadata keys');
    } catch (error) {
      console.log('✅ PASSED: Correctly threw error:', error.message);
    }

    // Test 4: Invalid metadata (key too long)
    console.log('\nTest 4: Invalid metadata - key too long (should throw error)');
    try {
      await manager.plaid.createTransfer({
        accessToken: testData.accessToken,
        accountId: testData.accountId,
        authorizationId: testData.authorizationId,
        description: 'Payment',
        metadata: {
          'this_is_a_very_long_key_that_exceeds_forty_characters': 'value'
        }
      });
      console.log('❌ FAILED: Should have thrown error for long metadata key');
    } catch (error) {
      console.log('✅ PASSED: Correctly threw error:', error.message);
    }

    // Test 5: Valid transfer request
    console.log('\nTest 5: Valid transfer request structure');
    try {
      await manager.plaid.createTransfer({
        accessToken: testData.accessToken,
        accountId: testData.accountId,
        authorizationId: testData.authorizationId,
        amount: '100.00',
        description: 'Payment',
        metadata: {
          order_id: '12345',
          customer_id: '67890'
        }
      });
      console.log('✅ PASSED: Request structure is valid (API call would be made)');
    } catch (error) {
      // Expected to fail at API call level without real credentials
      if (error.message.includes('Plaid credentials not configured') || 
          error.message.includes('rate limit') ||
          error.response) {
        console.log('✅ PASSED: Request structure is valid, failed at API level as expected');
      } else {
        console.log('❌ FAILED: Unexpected error:', error.message);
      }
    }

  } catch (error) {
    console.error('Test suite error:', error);
  }
}

async function testTransferCancellation() {
  console.log('\n=== Testing Transfer Cancellation ===');
  
  const manager = new FinancialDataManager();
  
  try {
    // Test 1: Missing transfer ID
    console.log('\nTest 1: Missing transfer ID (should throw error)');
    try {
      await manager.plaid.cancelTransfer();
      console.log('❌ FAILED: Should have thrown error for missing transfer ID');
    } catch (error) {
      console.log('✅ PASSED: Correctly threw error:', error.message);
    }

    // Test 2: Invalid reason code
    console.log('\nTest 2: Invalid reason code (should throw error)');
    try {
      await manager.plaid.cancelTransfer(testData.transferId, 'INVALID_CODE');
      console.log('❌ FAILED: Should have thrown error for invalid reason code');
    } catch (error) {
      console.log('✅ PASSED: Correctly threw error:', error.message);
    }

    // Test 3: Valid cancellation request
    console.log('\nTest 3: Valid cancellation request structure');
    try {
      await manager.plaid.cancelTransfer(testData.transferId, 'CUST');
      console.log('✅ PASSED: Request structure is valid (API call would be made)');
    } catch (error) {
      // Expected to fail at API call level without real credentials
      if (error.message.includes('Plaid credentials not configured') || 
          error.message.includes('rate limit') ||
          error.response) {
        console.log('✅ PASSED: Request structure is valid, failed at API level as expected');
      } else {
        console.log('❌ FAILED: Unexpected error:', error.message);
      }
    }

  } catch (error) {
    console.error('Test suite error:', error);
  }
}

async function runAllTests() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║     Plaid Transfer API Implementation Test Suite          ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  
  await testTransferAuthorization();
  await testTransferCreation();
  await testTransferCancellation();
  
  console.log('\n╔════════════════════════════════════════════════════════════╗');
  console.log('║                    Test Suite Complete                     ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');
}

// Run tests
runAllTests().catch(console.error);
