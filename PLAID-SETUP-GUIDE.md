# Plaid Integration - Quick Setup Guide

## 🚀 Quick Start

This guide will help you set up and test the Plaid integration in 5 minutes.

## Step 1: Install Dependencies

The Plaid package is already installed. If you need to reinstall:

```bash
npm install plaid@15.4.0
```

## Step 2: Get Plaid Credentials

### Option A: Use Sandbox (Recommended for Testing)

1. Go to [Plaid Dashboard](https://dashboard.plaid.com/signup)
2. Sign up for a free account
3. Create a new application
4. Go to **Team Settings** → **Keys**
5. Copy your **Sandbox** credentials:
   - `client_id`
   - `secret`

### Option B: Use Existing Credentials

If you already have Plaid credentials, use them.

## Step 3: Configure Environment Variables

Create or update your `.env` file:

```bash
# Plaid Configuration
PLAID_CLIENT_ID=your_client_id_here
PLAID_SECRET=your_secret_here
PLAID_ENV=sandbox

# Other required variables (if not already set)
MONGODB_URI=mongodb://localhost:27017/dashboard
JWT_SECRET=your-secret-key
```

## Step 4: Start the Server

```bash
npm start
```

You should see:
```
✅ Plaid client initialized for sandbox environment
✅ AI Dashboard Server running at http://localhost:3000
```

## Step 5: Test the Integration

### Option A: Use the Test Suite

```bash
# In a new terminal
node test-plaid-integration.js
```

### Option B: Manual Testing with cURL

```bash
# 1. Register a user
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"testpass123"}'

# 2. Login to get JWT token
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"testpass123"}'

# Save the token from response, then:

# 3. Create a link token
curl -X POST http://localhost:3000/api/plaid/link/token/create \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"userId":"testuser","products":["transactions","auth"]}'
```

## Step 6: Test with Plaid Link (Frontend)

### HTML Example

Create a file `test-plaid-link.html`:

```html
<!DOCTYPE html>
<html>
<head>
    <title>Plaid Link Test</title>
    <script src="https://cdn.plaid.com/link/v2/stable/link-initialize.js"></script>
</head>
<body>
    <h1>Plaid Integration Test</h1>
    <button id="linkButton">Connect Bank Account</button>
    
    <script>
        const JWT_TOKEN = 'YOUR_JWT_TOKEN_HERE'; // From login
        const API_URL = 'http://localhost:3000';
        
        document.getElementById('linkButton').addEventListener('click', async () => {
            // Step 1: Get link token
            const linkTokenResponse = await fetch(`${API_URL}/api/plaid/link/token/create`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${JWT_TOKEN}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    userId: 'testuser',
                    products: ['transactions', 'auth']
                })
            });
            
            const { link_token } = await linkTokenResponse.json();
            
            // Step 2: Initialize Plaid Link
            const handler = Plaid.create({
                token: link_token,
                onSuccess: async (public_token, metadata) => {
                    console.log('Public Token:', public_token);
                    
                    // Step 3: Exchange public token
                    const exchangeResponse = await fetch(`${API_URL}/api/plaid/item/public_token/exchange`, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${JWT_TOKEN}`,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({ public_token })
                    });
                    
                    const { access_token, item_id } = await exchangeResponse.json();
                    console.log('Access Token:', access_token);
                    console.log('Item ID:', item_id);
                    
                    // Step 4: Get transactions
                    const transactionsResponse = await fetch(`${API_URL}/api/plaid/transactions/get`, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${JWT_TOKEN}`,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({
                            access_token,
                            start_date: '2024-01-01',
                            end_date: '2026-02-07'
                        })
                    });
                    
                    const { transactions } = await transactionsResponse.json();
                    console.log('Transactions:', transactions);
                    alert(`Success! Found ${transactions.length} transactions`);
                },
                onExit: (err, metadata) => {
                    if (err) {
                        console.error('Error:', err);
                    }
                }
            });
            
            handler.open();
        });
    </script>
</body>
</html>
```

### Sandbox Test Credentials

When Plaid Link opens, use these test credentials:

- **Username:** `user_good`
- **Password:** `pass_good`
- **Institution:** Select any institution (e.g., "First Platypus Bank")

## 📊 Available Endpoints

| Endpoint | Description |
|----------|-------------|
| `POST /api/plaid/link/token/create` | Create link token |
| `POST /api/plaid/item/public_token/exchange` | Exchange public token |
| `POST /api/plaid/accounts/get` | Get accounts |
| `POST /api/plaid/transactions/get` | Get transactions |
| `POST /api/plaid/accounts/balance/get` | Get balance |
| `POST /api/plaid/identity/get` | Get identity |
| `POST /api/plaid/auth/get` | Get auth data |
| `POST /api/plaid/item/get` | Get item info |
| `POST /api/plaid/item/remove` | Remove item |

## 🔍 Troubleshooting

### "Plaid credentials not configured"

**Solution:** Make sure `PLAID_CLIENT_ID` and `PLAID_SECRET` are set in your `.env` file.

### "Invalid credentials"

**Solution:** 
1. Check that you're using the correct environment (sandbox/development/production)
2. Verify credentials in Plaid Dashboard
3. Make sure you're using the correct secret for the environment

### "Access token required"

**Solution:** Include `access_token` in the request body for endpoints that require it.

### "ITEM_LOGIN_REQUIRED"

**Solution:** User needs to re-authenticate. Use Plaid Link in update mode.

## 📚 Documentation

- **Complete API Reference:** See `PLAID-API-DOCUMENTATION.md`
- **Implementation Details:** See `PLAID-IMPLEMENTATION-SUMMARY.md`
- **Official Plaid Docs:** https://plaid.com/docs/

## 🎯 Next Steps

1. ✅ Set up Plaid credentials
2. ✅ Test with Sandbox
3. ✅ Integrate Plaid Link in your frontend
4. ✅ Store access tokens securely
5. ✅ Request Production access when ready

## 💡 Tips

- **Start with Sandbox:** Always test in Sandbox before going to Production
- **Store tokens securely:** Encrypt access tokens in your database
- **Use webhooks:** Set up webhooks for real-time updates
- **Handle errors:** Implement proper error handling for all scenarios
- **Rate limiting:** Be aware of Plaid's rate limits

## 🔒 Security Checklist

- [ ] Environment variables are not committed to git
- [ ] Access tokens are encrypted in database
- [ ] HTTPS is used in production
- [ ] JWT tokens have expiration
- [ ] Input validation is implemented
- [ ] Error messages don't expose sensitive data

## 📞 Support

- **Plaid Status:** https://status.plaid.com/
- **Plaid Support:** Available through Dashboard
- **Documentation:** `PLAID-API-DOCUMENTATION.md`

---

**Ready to go!** 🚀

Start the server and run the test suite to verify everything works.
