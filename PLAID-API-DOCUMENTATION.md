# Plaid API Integration Documentation

Complete documentation for the Plaid banking integration in the AI Dashboard application.

## 📋 Table of Contents

- [Overview](#overview)
- [Setup](#setup)
- [Authentication](#authentication)
- [API Endpoints](#api-endpoints)
- [Error Handling](#error-handling)
- [Testing](#testing)
- [Best Practices](#best-practices)

## 🔍 Overview

This application integrates with Plaid API to provide banking and financial data services. The integration uses the official `plaid` Node.js SDK (v15.4.0) and follows Plaid's API specifications.

### Supported Features

- ✅ Link Token Creation
- ✅ Public Token Exchange
- ✅ Account Information
- ✅ Transaction History
- ✅ Account Balances
- ✅ Identity Verification
- ✅ Auth (Bank Account Numbers)
- ✅ Item Management

### Environments

- **Sandbox**: For development and testing with test credentials
- **Development**: For integration testing
- **Production**: For live banking data

## 🔧 Setup

### Environment Variables

Add the following to your `.env` file:

```bash
# Plaid Configuration
PLAID_CLIENT_ID=your_plaid_client_id
PLAID_SECRET=your_plaid_secret
PLAID_ENV=sandbox  # sandbox, development, or production

# Optional: Webhook URL for Plaid events
PLAID_WEBHOOK_URL=https://yourdomain.com/api/plaid/webhook
```

### Getting Plaid Credentials

1. Sign up at [Plaid Dashboard](https://dashboard.plaid.com)
2. Create a new application
3. Copy your `client_id` and `secret` from the Keys section
4. Start with the Sandbox environment for testing

## 🔐 Authentication

All Plaid endpoints require JWT authentication. Include your JWT token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

### Getting a JWT Token

1. Register a user:
```bash
POST /api/auth/register
Content-Type: application/json

{
  "username": "your_username",
  "password": "your_password"
}
```

2. Login to get token:
```bash
POST /api/auth/login
Content-Type: application/json

{
  "username": "your_username",
  "password": "your_password"
}
```

Response:
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

## 📡 API Endpoints

### 1. Create Link Token

Creates a link token required to initialize Plaid Link on the frontend.

**Endpoint:** `POST /api/plaid/link/token/create`

**Request Body:**
```json
{
  "userId": "user_123",
  "products": ["transactions", "auth", "identity", "balance"]
}
```

**Response:**
```json
{
  "link_token": "link-sandbox-abc123...",
  "expiration": "2026-02-07T12:00:00Z",
  "request_id": "req_123"
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:3000/api/plaid/link/token/create \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user_123",
    "products": ["transactions", "auth"]
  }'
```

---

### 2. Exchange Public Token

Exchanges a public token (from Plaid Link) for an access token.

**Endpoint:** `POST /api/plaid/item/public_token/exchange`

**Request Body:**
```json
{
  "public_token": "public-sandbox-abc123..."
}
```

**Response:**
```json
{
  "access_token": "access-sandbox-xyz789...",
  "item_id": "item_123",
  "request_id": "req_456"
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:3000/api/plaid/item/public_token/exchange \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "public_token": "public-sandbox-abc123..."
  }'
```

**Important:** Store the `access_token` securely. It's required for all subsequent API calls.

---

### 3. Get Accounts

Retrieves account information for a connected Item.

**Endpoint:** `POST /api/plaid/accounts/get`

**Request Body:**
```json
{
  "access_token": "access-sandbox-xyz789..."
}
```

**Response:**
```json
{
  "accounts": [
    {
      "account_id": "acc_123",
      "balances": {
        "available": 1000.00,
        "current": 1200.00,
        "iso_currency_code": "USD",
        "limit": null
      },
      "mask": "0000",
      "name": "Plaid Checking",
      "official_name": "Plaid Gold Standard 0% Interest Checking",
      "subtype": "checking",
      "type": "depository"
    }
  ],
  "item": {
    "item_id": "item_123",
    "institution_id": "ins_3",
    "webhook": "https://yourdomain.com/webhook"
  },
  "request_id": "req_789"
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:3000/api/plaid/accounts/get \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "access_token": "access-sandbox-xyz789..."
  }'
```

---

### 4. Get Transactions

Retrieves transaction history for a date range.

**Endpoint:** `POST /api/plaid/transactions/get`

**Request Body:**
```json
{
  "access_token": "access-sandbox-xyz789...",
  "start_date": "2026-01-01",
  "end_date": "2026-02-07",
  "options": {
    "count": 100,
    "offset": 0
  }
}
```

**Response:**
```json
{
  "accounts": [...],
  "transactions": [
    {
      "transaction_id": "tx_123",
      "account_id": "acc_123",
      "amount": 25.50,
      "iso_currency_code": "USD",
      "category": ["Food and Drink", "Restaurants"],
      "category_id": "13005000",
      "date": "2026-02-05",
      "authorized_date": "2026-02-04",
      "name": "Starbucks",
      "merchant_name": "Starbucks",
      "payment_channel": "in store",
      "pending": false,
      "location": {
        "address": "123 Main St",
        "city": "San Francisco",
        "region": "CA",
        "postal_code": "94102",
        "country": "US"
      }
    }
  ],
  "total_transactions": 150,
  "item": {...},
  "request_id": "req_101"
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:3000/api/plaid/transactions/get \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "access_token": "access-sandbox-xyz789...",
    "start_date": "2026-01-01",
    "end_date": "2026-02-07"
  }'
```

---

### 5. Get Balance

Retrieves real-time balance information.

**Endpoint:** `POST /api/plaid/accounts/balance/get`

**Request Body:**
```json
{
  "access_token": "access-sandbox-xyz789..."
}
```

**Response:**
```json
{
  "accounts": [
    {
      "account_id": "acc_123",
      "balances": {
        "available": 1000.00,
        "current": 1200.00,
        "iso_currency_code": "USD",
        "limit": null,
        "unofficial_currency_code": null
      },
      "mask": "0000",
      "name": "Plaid Checking",
      "official_name": "Plaid Gold Standard 0% Interest Checking",
      "subtype": "checking",
      "type": "depository"
    }
  ],
  "item": {...},
  "request_id": "req_202"
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:3000/api/plaid/accounts/balance/get \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "access_token": "access-sandbox-xyz789..."
  }'
```

---

### 6. Get Identity

Retrieves identity information for account holders.

**Endpoint:** `POST /api/plaid/identity/get`

**Request Body:**
```json
{
  "access_token": "access-sandbox-xyz789..."
}
```

**Response:**
```json
{
  "accounts": [
    {
      "account_id": "acc_123",
      "owners": [
        {
          "names": ["John Doe"],
          "phone_numbers": [
            {
              "data": "555-123-4567",
              "primary": true,
              "type": "home"
            }
          ],
          "emails": [
            {
              "data": "john.doe@example.com",
              "primary": true,
              "type": "primary"
            }
          ],
          "addresses": [
            {
              "data": {
                "street": "123 Main St",
                "city": "San Francisco",
                "region": "CA",
                "postal_code": "94102",
                "country": "US"
              },
              "primary": true
            }
          ]
        }
      ]
    }
  ],
  "item": {...},
  "request_id": "req_303"
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:3000/api/plaid/identity/get \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "access_token": "access-sandbox-xyz789..."
  }'
```

---

### 7. Get Auth

Retrieves bank account and routing numbers for ACH/EFT transfers.

**Endpoint:** `POST /api/plaid/auth/get`

**Request Body:**
```json
{
  "access_token": "access-sandbox-xyz789..."
}
```

**Response:**
```json
{
  "accounts": [...],
  "numbers": {
    "ach": [
      {
        "account": "9900009606",
        "account_id": "acc_123",
        "routing": "011401533",
        "wire_routing": "021000021"
      }
    ],
    "eft": [],
    "international": [],
    "bacs": []
  },
  "item": {...},
  "request_id": "req_404"
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:3000/api/plaid/auth/get \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "access_token": "access-sandbox-xyz789..."
  }'
```

---

### 8. Get Item

Retrieves information about a Plaid Item.

**Endpoint:** `POST /api/plaid/item/get`

**Request Body:**
```json
{
  "access_token": "access-sandbox-xyz789..."
}
```

**Response:**
```json
{
  "item": {
    "item_id": "item_123",
    "institution_id": "ins_3",
    "webhook": "https://yourdomain.com/webhook",
    "error": null,
    "available_products": ["balance", "identity"],
    "billed_products": ["transactions", "auth"],
    "consent_expiration_time": null,
    "update_type": "background"
  },
  "status": {
    "transactions": {
      "last_successful_update": "2026-02-07T10:00:00Z",
      "last_failed_update": null
    }
  },
  "request_id": "req_505"
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:3000/api/plaid/item/get \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "access_token": "access-sandbox-xyz789..."
  }'
```

---

### 9. Remove Item

Removes a Plaid Item (disconnects bank connection).

**Endpoint:** `POST /api/plaid/item/remove`

**Request Body:**
```json
{
  "access_token": "access-sandbox-xyz789..."
}
```

**Response:**
```json
{
  "removed": true,
  "request_id": "req_606"
}
```

**cURL Example:**
```bash
curl -X POST http://localhost:3000/api/plaid/item/remove \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "access_token": "access-sandbox-xyz789..."
  }'
```

---

## ❌ Error Handling

### Error Response Format

```json
{
  "error": "Error message",
  "details": "Detailed error information"
}
```

### Common Errors

| Error | Description | Solution |
|-------|-------------|----------|
| `Plaid client not initialized` | Missing credentials | Set `PLAID_CLIENT_ID` and `PLAID_SECRET` |
| `Access token required` | Missing access_token in request | Include access_token in request body |
| `Plaid rate limit exceeded` | Too many requests | Wait before retrying |
| `INVALID_ACCESS_TOKEN` | Invalid or expired token | Re-authenticate with Plaid Link |
| `ITEM_LOGIN_REQUIRED` | User needs to re-authenticate | Use Plaid Link update mode |

### Plaid Error Codes

Plaid returns specific error codes. Common ones include:

- `INVALID_REQUEST`: Request is malformed
- `INVALID_INPUT`: Invalid parameter values
- `INVALID_ACCESS_TOKEN`: Access token is invalid
- `ITEM_LOGIN_REQUIRED`: User needs to re-authenticate
- `RATE_LIMIT_EXCEEDED`: Too many requests
- `PRODUCT_NOT_READY`: Product data not yet available

## 🧪 Testing

### Running Tests

```bash
# Start the server
npm start

# In another terminal, run tests
node test-plaid-integration.js
```

### Sandbox Test Credentials

For Plaid Sandbox environment, use these test credentials:

**Username:** `user_good`  
**Password:** `pass_good`

**Institution:** Any institution in the Plaid Sandbox

### Test Flow

1. Create a link token
2. Use Plaid Link (frontend) with the link token
3. Exchange the public token for an access token
4. Use the access token to fetch data

### Environment Variables for Testing

```bash
# Optional: For automated testing
PLAID_TEST_PUBLIC_TOKEN=public-sandbox-test-token
PLAID_TEST_ACCESS_TOKEN=access-sandbox-test-token
```

## 📚 Best Practices

### Security

1. **Never expose credentials**: Keep `PLAID_CLIENT_ID` and `PLAID_SECRET` secure
2. **Store access tokens securely**: Encrypt access tokens in your database
3. **Use HTTPS**: Always use HTTPS in production
4. **Validate requests**: Always validate user input
5. **Implement rate limiting**: Prevent abuse of your endpoints

### Performance

1. **Cache data**: Cache account and transaction data when appropriate
2. **Pagination**: Use pagination for large transaction sets
3. **Webhooks**: Use Plaid webhooks for real-time updates instead of polling
4. **Background jobs**: Process large data sets in background jobs

### Error Handling

1. **Graceful degradation**: Handle Plaid outages gracefully
2. **Retry logic**: Implement exponential backoff for retries
3. **User feedback**: Provide clear error messages to users
4. **Logging**: Log all Plaid API calls for debugging

### Data Management

1. **Regular updates**: Update transaction data regularly
2. **Data retention**: Follow data retention policies
3. **User consent**: Always get user consent before accessing data
4. **Compliance**: Follow financial data regulations (PCI DSS, etc.)

## 🔗 Resources

- [Plaid API Documentation](https://plaid.com/docs/)
- [Plaid Node.js SDK](https://github.com/plaid/plaid-node)
- [Plaid Sandbox Guide](https://plaid.com/docs/sandbox/)
- [Plaid Dashboard](https://dashboard.plaid.com)
- [Plaid Quickstart](https://github.com/plaid/quickstart)

## 📞 Support

For issues with the integration:

1. Check the [Plaid API Status](https://status.plaid.com/)
2. Review the [Plaid Documentation](https://plaid.com/docs/)
3. Check application logs for detailed error messages
4. Contact Plaid Support through the Dashboard

---

**Last Updated:** February 7, 2026  
**API Version:** Plaid API v2020-09-14  
**SDK Version:** plaid@15.4.0
