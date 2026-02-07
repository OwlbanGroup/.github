/**
 * Plaid Integration Test Suite
 * Tests the Plaid API integration endpoints
 */

const axios = require('axios');

// Configuration
const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const TEST_USER = {
    username: 'plaid_test_user',
    password: 'test_password_123'
};

let authToken = null;
let linkToken = null;
let publicToken = null;
let accessToken = null;

// Helper function to make authenticated requests
async function makeRequest(method, endpoint, data = null, useAuth = true) {
    const config = {
        method,
        url: `${BASE_URL}${endpoint}`,
        headers: {
            'Content-Type': 'application/json'
        }
    };

    if (useAuth && authToken) {
        config.headers['Authorization'] = `Bearer ${authToken}`;
    }

    if (data) {
        if (method === 'GET') {
            config.params = data;
        } else {
            config.data = data;
        }
    }

    try {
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
async function testHealthCheck() {
    console.log('\n🔍 Testing Health Check...');
    const result = await makeRequest('GET', '/health', null, false);
    
    if (result.success) {
        console.log('✅ Health check passed');
        console.log('   Status:', result.data.status);
        console.log('   Version:', result.data.version);
        return true;
    } else {
        console.log('❌ Health check failed:', result.error);
        return false;
    }
}

async function testUserRegistration() {
    console.log('\n🔍 Testing User Registration...');
    const result = await makeRequest('POST', '/api/auth/register', TEST_USER, false);
    
    if (result.success || (result.status === 400 && result.error.error === 'User already exists')) {
        console.log('✅ User registration passed (user exists or created)');
        return true;
    } else {
        console.log('❌ User registration failed:', result.error);
        return false;
    }
}

async function testUserLogin() {
    console.log('\n🔍 Testing User Login...');
    const result = await makeRequest('POST', '/api/auth/login', TEST_USER, false);
    
    if (result.success && result.data.token) {
        authToken = result.data.token;
        console.log('✅ User login passed');
        console.log('   Token received:', authToken.substring(0, 20) + '...');
        return true;
    } else {
        console.log('❌ User login failed:', result.error);
        return false;
    }
}

async function testCreateLinkToken() {
    console.log('\n🔍 Testing Create Link Token...');
    const result = await makeRequest('POST', '/api/plaid/link/token/create', {
        userId: TEST_USER.username,
        products: ['transactions', 'auth']
    });
    
    if (result.success && result.data.link_token) {
        linkToken = result.data.link_token;
        console.log('✅ Create link token passed');
        console.log('   Link Token:', linkToken.substring(0, 30) + '...');
        console.log('   Expiration:', result.data.expiration);
        console.log('   Request ID:', result.data.request_id);
        return true;
    } else {
        console.log('❌ Create link token failed:', result.error);
        console.log('   Note: This requires valid PLAID_CLIENT_ID and PLAID_SECRET environment variables');
        return false;
    }
}

async function testExchangePublicToken() {
    console.log('\n🔍 Testing Exchange Public Token...');
    
    // Note: In a real scenario, you would get the public_token from Plaid Link
    // For testing purposes, we'll use a sandbox token if available
    const testPublicToken = process.env.PLAID_TEST_PUBLIC_TOKEN;
    
    if (!testPublicToken) {
        console.log('⚠️  Skipping: No test public token available');
        console.log('   Set PLAID_TEST_PUBLIC_TOKEN environment variable to test this endpoint');
        return true; // Skip but don't fail
    }
    
    const result = await makeRequest('POST', '/api/plaid/item/public_token/exchange', {
        public_token: testPublicToken
    });
    
    if (result.success && result.data.access_token) {
        accessToken = result.data.access_token;
        console.log('✅ Exchange public token passed');
        console.log('   Access Token:', accessToken.substring(0, 30) + '...');
        console.log('   Item ID:', result.data.item_id);
        return true;
    } else {
        console.log('❌ Exchange public token failed:', result.error);
        return false;
    }
}

async function testGetAccounts() {
    console.log('\n🔍 Testing Get Accounts...');
    
    const testAccessToken = accessToken || process.env.PLAID_TEST_ACCESS_TOKEN;
    
    if (!testAccessToken) {
        console.log('⚠️  Skipping: No access token available');
        console.log('   Complete the public token exchange first or set PLAID_TEST_ACCESS_TOKEN');
        return true; // Skip but don't fail
    }
    
    const result = await makeRequest('POST', '/api/plaid/accounts/get', {
        access_token: testAccessToken
    });
    
    if (result.success && result.data.accounts) {
        console.log('✅ Get accounts passed');
        console.log('   Number of accounts:', result.data.accounts.length);
        if (result.data.accounts.length > 0) {
            console.log('   First account:', result.data.accounts[0].name);
        }
        return true;
    } else {
        console.log('❌ Get accounts failed:', result.error);
        return false;
    }
}

async function testGetTransactions() {
    console.log('\n🔍 Testing Get Transactions...');
    
    const testAccessToken = accessToken || process.env.PLAID_TEST_ACCESS_TOKEN;
    
    if (!testAccessToken) {
        console.log('⚠️  Skipping: No access token available');
        console.log('   Complete the public token exchange first or set PLAID_TEST_ACCESS_TOKEN');
        return true; // Skip but don't fail
    }
    
    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    
    const result = await makeRequest('POST', '/api/plaid/transactions/get', {
        access_token: testAccessToken,
        start_date: startDate,
        end_date: endDate
    });
    
    if (result.success && result.data.transactions) {
        console.log('✅ Get transactions passed');
        console.log('   Number of transactions:', result.data.transactions.length);
        console.log('   Total transactions:', result.data.total_transactions);
        if (result.data.transactions.length > 0) {
            console.log('   First transaction:', result.data.transactions[0].name);
        }
        return true;
    } else {
        console.log('❌ Get transactions failed:', result.error);
        return false;
    }
}

async function testGetBalance() {
    console.log('\n🔍 Testing Get Balance...');
    
    const testAccessToken = accessToken || process.env.PLAID_TEST_ACCESS_TOKEN;
    
    if (!testAccessToken) {
        console.log('⚠️  Skipping: No access token available');
        console.log('   Complete the public token exchange first or set PLAID_TEST_ACCESS_TOKEN');
        return true; // Skip but don't fail
    }
    
    const result = await makeRequest('POST', '/api/plaid/accounts/balance/get', {
        access_token: testAccessToken
    });
    
    if (result.success && result.data.accounts) {
        console.log('✅ Get balance passed');
        console.log('   Number of accounts:', result.data.accounts.length);
        if (result.data.accounts.length > 0) {
            const account = result.data.accounts[0];
            console.log('   First account balance:', account.balances.current, account.balances.iso_currency_code);
        }
        return true;
    } else {
        console.log('❌ Get balance failed:', result.error);
        return false;
    }
}

async function testGetAuth() {
    console.log('\n🔍 Testing Get Auth...');
    
    const testAccessToken = accessToken || process.env.PLAID_TEST_ACCESS_TOKEN;
    
    if (!testAccessToken) {
        console.log('⚠️  Skipping: No access token available');
        console.log('   Complete the public token exchange first or set PLAID_TEST_ACCESS_TOKEN');
        return true; // Skip but don't fail
    }
    
    const result = await makeRequest('POST', '/api/plaid/auth/get', {
        access_token: testAccessToken
    });
    
    if (result.success && result.data.numbers) {
        console.log('✅ Get auth passed');
        console.log('   ACH numbers available:', result.data.numbers.ach?.length || 0);
        console.log('   EFT numbers available:', result.data.numbers.eft?.length || 0);
        return true;
    } else {
        console.log('❌ Get auth failed:', result.error);
        return false;
    }
}

async function testGetItem() {
    console.log('\n🔍 Testing Get Item...');
    
    const testAccessToken = accessToken || process.env.PLAID_TEST_ACCESS_TOKEN;
    
    if (!testAccessToken) {
        console.log('⚠️  Skipping: No access token available');
        console.log('   Complete the public token exchange first or set PLAID_TEST_ACCESS_TOKEN');
        return true; // Skip but don't fail
    }
    
    const result = await makeRequest('POST', '/api/plaid/item/get', {
        access_token: testAccessToken
    });
    
    if (result.success && result.data.item) {
        console.log('✅ Get item passed');
        console.log('   Item ID:', result.data.item.item_id);
        console.log('   Institution ID:', result.data.item.institution_id);
        console.log('   Available products:', result.data.item.available_products?.join(', ') || 'None');
        return true;
    } else {
        console.log('❌ Get item failed:', result.error);
        return false;
    }
}

async function testProviderStatus() {
    console.log('\n🔍 Testing Financial Provider Status...');
    const result = await makeRequest('GET', '/api/financial/status');
    
    if (result.success) {
        console.log('✅ Provider status check passed');
        console.log('   Plaid available:', result.data.providers.plaid.available);
        console.log('   Plaid error count:', result.data.providers.plaid.errorCount);
        return true;
    } else {
        console.log('❌ Provider status check failed:', result.error);
        return false;
    }
}

// Main test runner
async function runTests() {
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║         Plaid Integration Test Suite                      ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log('\nBase URL:', BASE_URL);
    console.log('Environment:', process.env.PLAID_ENV || 'sandbox');
    
    const tests = [
        { name: 'Health Check', fn: testHealthCheck },
        { name: 'User Registration', fn: testUserRegistration },
        { name: 'User Login', fn: testUserLogin },
        { name: 'Create Link Token', fn: testCreateLinkToken },
        { name: 'Exchange Public Token', fn: testExchangePublicToken },
        { name: 'Get Accounts', fn: testGetAccounts },
        { name: 'Get Transactions', fn: testGetTransactions },
        { name: 'Get Balance', fn: testGetBalance },
        { name: 'Get Auth', fn: testGetAuth },
        { name: 'Get Item', fn: testGetItem },
        { name: 'Provider Status', fn: testProviderStatus }
    ];
    
    let passed = 0;
    let failed = 0;
    let skipped = 0;
    
    for (const test of tests) {
        try {
            const result = await test.fn();
            if (result) {
                passed++;
            } else {
                failed++;
            }
        } catch (error) {
            console.log(`❌ ${test.name} threw an error:`, error.message);
            failed++;
        }
    }
    
    console.log('\n╔════════════════════════════════════════════════════════════╗');
    console.log('║                    Test Results                            ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\n✅ Passed: ${passed}`);
    console.log(`❌ Failed: ${failed}`);
    console.log(`⚠️  Skipped: ${skipped}`);
    console.log(`📊 Total: ${tests.length}`);
    
    if (failed === 0) {
        console.log('\n🎉 All tests passed!');
    } else {
        console.log('\n⚠️  Some tests failed. Please check the output above.');
    }
    
    console.log('\n📝 Notes:');
    console.log('   - Some tests require valid Plaid credentials (PLAID_CLIENT_ID, PLAID_SECRET)');
    console.log('   - Transaction tests require a valid access token');
    console.log('   - Use Plaid Sandbox environment for testing');
    console.log('   - See https://plaid.com/docs/sandbox/ for test credentials');
}

// Run tests if executed directly
if (require.main === module) {
    runTests().catch(error => {
        console.error('Test suite failed:', error);
        process.exit(1);
    });
}

module.exports = { runTests };
