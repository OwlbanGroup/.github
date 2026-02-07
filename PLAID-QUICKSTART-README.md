# Plaid Quickstart Integration

This project includes a complete Plaid Quickstart implementation that allows users to connect their bank accounts and view financial data.

## Features

- ✅ Plaid Link integration for secure bank account connection
- ✅ Account balance retrieval
- ✅ Transaction history viewing
- ✅ Real-time data updates
- ✅ Sandbox environment support for testing
- ✅ Modern, responsive UI

## Setup Instructions

### 1. Get Plaid API Credentials

1. Sign up for a free Plaid account at [https://dashboard.plaid.com/signup](https://dashboard.plaid.com/signup)
2. Navigate to the API Keys section in your dashboard
3. Copy your `client_id` and `sandbox` secret

### 2. Configure Environment Variables

Create a `.env` file in the project root (or update your existing one) with your Plaid credentials:

```bash
# Plaid Configuration
PLAID_CLIENT_ID=your-plaid-client-id
PLAID_SECRET=your-plaid-sandbox-secret
PLAID_ENV=sandbox
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the Server

```bash
npm start
```

The server will start on `http://localhost:3000`

### 5. Access the Plaid Quickstart

Open your browser and navigate to:

```
http://localhost:3000/plaid-quickstart.html
```

## Using the Quickstart

### Step 1: Connect Your Bank Account

1. Click the **"Launch Link"** button
2. Select any financial institution from the list
3. Use the Sandbox test credentials:
   - **Username:** `user_good`
   - **Password:** `pass_good`
   - **2FA Code (if prompted):** `1234`

### Step 2: View Your Accounts

After successfully connecting, you'll see:
- Account names and types
- Current balances
- Available balances
- Account masks (last 4 digits)

### Step 3: View Transactions

Click the **"View Transactions"** button to see:
- Transaction dates
- Merchant names and descriptions
- Categories
- Transaction amounts (color-coded: green for income, red for expenses)

## API Endpoints

The following endpoints are available:

### Create Link Token
```
POST /api/plaid/create_link_token
Body: { "userId": "unique-user-id" }
Response: { "link_token": "link-sandbox-...", "expiration": "..." }
```

### Exchange Public Token
```
POST /api/plaid/exchange_public_token
Body: { "public_token": "public-sandbox-..." }
Response: { "access_token": "access-sandbox-...", "item_id": "..." }
```

### Get Accounts
```
POST /api/plaid/accounts
Body: { "access_token": "access-sandbox-..." }
Response: { "accounts": [...], "item": {...} }
```

### Get Balance
```
POST /api/plaid/balance
Body: { "access_token": "access-sandbox-..." }
Response: { "accounts": [...], "item": {...} }
```

### Get Transactions
```
POST /api/plaid/transactions
Body: { 
  "access_token": "access-sandbox-...",
  "start_date": "2024-01-01",
  "end_date": "2024-01-31"
}
Response: { "transactions": [...], "accounts": [...], "total_transactions": 100 }
```

### Get Item
```
POST /api/plaid/item
Body: { "access_token": "access-sandbox-..." }
Response: { "item": {...}, "status": {...} }
```

## Testing

Run the integration tests:

```bash
node test-plaid-quickstart.js
```

This will verify:
- Plaid SDK is properly installed
- All required methods are available
- Configuration is correct

## Sandbox Test Credentials

Plaid provides several test credentials for different scenarios:

### Successful Authentication
- Username: `user_good`
- Password: `pass_good`

### Multi-Factor Authentication
- Username: `user_good`
- Password: `pass_good`
- MFA Code: `1234`

### Invalid Credentials (for testing error handling)
- Username: `user_bad`
- Password: `pass_bad`

## File Structure

```
/vercel/sandbox/
├── app.js                          # Main server with Plaid endpoints
├── financial-services.js           # Plaid service implementation
├── financial-config.js             # Financial services configuration
├── dashboard/
│   ├── plaid-quickstart.html      # Plaid Quickstart UI
│   └── plaid-quickstart.js        # Client-side Plaid Link integration
└── test-plaid-quickstart.js       # Integration tests
```

## Architecture

### Backend (Node.js/Express)

The backend uses the official Plaid Node SDK (`plaid` package v15.4.0) to:
1. Create link tokens for initializing Plaid Link
2. Exchange public tokens for access tokens
3. Retrieve account information and balances
4. Fetch transaction history
5. Get Item status and metadata

### Frontend (Vanilla JavaScript)

The frontend uses:
1. Plaid Link v2 JavaScript SDK for the OAuth-like flow
2. Fetch API for backend communication
3. Modern CSS for responsive design
4. No framework dependencies (vanilla JS)

### Flow Diagram

```
User clicks "Launch Link"
    ↓
Frontend requests link_token from backend
    ↓
Backend creates link_token via Plaid API
    ↓
Frontend initializes Plaid Link with link_token
    ↓
User authenticates with bank (Sandbox credentials)
    ↓
Plaid Link returns public_token to frontend
    ↓
Frontend sends public_token to backend
    ↓
Backend exchanges public_token for access_token
    ↓
Backend stores access_token (in production: database)
    ↓
Frontend uses access_token to fetch accounts/transactions
```

## Security Best Practices

⚠️ **Important Security Notes:**

1. **Never expose access tokens to the client** - In production, store access tokens securely in your database associated with user accounts
2. **Use HTTPS in production** - All Plaid API calls should be made over HTTPS
3. **Implement proper authentication** - The demo endpoints are public for testing; add authentication in production
4. **Rotate secrets regularly** - Keep your Plaid secrets secure and rotate them periodically
5. **Use environment variables** - Never commit API keys to version control

## Moving to Production

To move from Sandbox to Production:

1. Get your Production API credentials from the Plaid Dashboard
2. Update your `.env` file:
   ```bash
   PLAID_ENV=production
   PLAID_SECRET=your-production-secret
   ```
3. Implement proper user authentication and authorization
4. Store access tokens securely in a database
5. Add webhook handling for real-time updates
6. Implement proper error handling and logging
7. Add rate limiting and request validation
8. Use HTTPS for all communications

## Troubleshooting

### "Failed to create link token"
- Verify your `PLAID_CLIENT_ID` and `PLAID_SECRET` are correct
- Ensure `PLAID_ENV` is set to `sandbox`
- Check that the Plaid package is installed: `npm list plaid`

### "Module not found: plaid"
- Run `npm install` to install all dependencies
- Verify `plaid` is listed in `package.json` dependencies

### "Invalid credentials" in Link
- Make sure you're using the correct Sandbox credentials:
  - Username: `user_good`
  - Password: `pass_good`

### Server won't start
- Check if port 3000 is already in use
- Verify MongoDB and Redis are running (if required)
- Check the console for error messages

## Resources

- [Plaid Quickstart Guide](https://plaid.com/docs/quickstart/)
- [Plaid API Documentation](https://plaid.com/docs/api/)
- [Plaid Node SDK](https://github.com/plaid/plaid-node)
- [Plaid Link Documentation](https://plaid.com/docs/link/)
- [Plaid Dashboard](https://dashboard.plaid.com/)

## Support

For issues or questions:
1. Check the [Plaid Quickstart Troubleshooting Guide](https://plaid.com/docs/quickstart/troubleshooting/)
2. Visit [Plaid's Stack Overflow Community](https://stackoverflow.com/questions/tagged/plaid)
3. Contact Plaid Support through the Dashboard

## License

This implementation follows the same license as the main project.
