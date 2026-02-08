# Plaid Assets API Integration Guide

## Overview

This document provides comprehensive documentation for the Plaid Assets API integration in the JPMorgan Dashboard Backend. The Assets product allows you to access users' Asset Reports, which include identity information, account balances, and transaction history for loan underwriting and verification purposes.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Configuration](#configuration)
3. [Authentication Flow](#authentication-flow)
4. [API Endpoints](#api-endpoints)
5. [Webhook Integration](#webhook-integration)
6. [Error Handling](#error-handling)
7. [Usage Examples](#usage-examples)
8. [Best Practices](#best-practices)

---

## Prerequisites

Before using the Assets API, ensure you have:

1. **Plaid Account**: Sign up at [Plaid Dashboard](https://dashboard.plaid.com)
2. **API Credentials**: Obtain your `PLAID_CLIENT_ID` and `PLAID_SECRET`
3. **Environment Setup**: Configure your environment (sandbox, development, production)
4. **Access Tokens**: Users must complete the Link flow to generate access tokens

## Configuration

### Environment Variables

Add the following to your `.env` file:

```bash
# Plaid Configuration
PLAID_CLIENT_ID=your_client_id
PLAID_SECRET=your_secret
PLAID_ENV=sandbox  # sandbox, development, or production
```

### Financial Config

The Plaid configuration is managed in `/financial-config.js`:

```javascript
plaid: {
  clientId: process.env.PLAID_CLIENT_ID,
  secret: process.env.PLAID_SECRET,
  environment: process.env.PLAID_ENV || 'sandbox',
  baseUrl: {
    sandbox: 'https://sandbox.plaid.com',
    development: 'https://development.plaid.com',
    production: 'https://production.plaid.com'
  },
  rateLimit: {
    requestsPerMinute: 100,
    requestsPerDay: 1000
  }
}
```

---

## Authentication Flow

### 1. Create Link Token for Assets

To enable Assets, include `'assets'` in the products array when creating a Link token:

**Endpoint**: `POST /api/financial/banking/link-token`

**Request Body**:
```json
{
  "userId": "user_12345",
  "products": ["assets"],
  "options": {
    "webhook": "https://your-domain.com/api/webhooks/plaid",
    "client_name": "Your App Name"
  }
}
```

**Response**:
```json
{
  "linkToken": "link-sandbox-abc123..."
}
```

### 2. Initialize Plaid Link

Use the Link token in your frontend to initialize Plaid Link:

```javascript
const handler = Plaid.create({
  token: linkToken,
  onSuccess: (public_token, metadata) => {
    // Exchange public token for access token
    exchangePublicToken(public_token);
  },
  onExit: (err, metadata) => {
    // Handle user exit
  }
});

handler.open();
```

### 3. Exchange Public Token

**Endpoint**: `POST /api/financial/banking/exchange-token`

**Request Body**:
```json
{
  "publicToken": "public-sandbox-xyz789..."
}
```

**Response**:
```json
{
  "accessToken": "access-sandbox-abc123...",
  "itemId": "item_xyz789"
}
```

---

## API Endpoints

### 1. Create Asset Report

Creates a new Asset Report for one or more financial institutions.

**Endpoint**: `POST /api/financial/assets/create`

**Authentication**: Required (JWT)

**Request Body**:
```json
{
  "accessTokens": ["access-sandbox-token1", "access-sandbox-token2"],
  "daysRequested": 60,
  "options": {
    "client_report_id": "report_12345",
    "webhook": "https://your-domain.com/api/webhooks/plaid",
    "user": {
      "client_user_id": "user_12345",
      "first_name": "John",
      "middle_name": "A",
      "last_name": "Doe",
      "ssn": "1234",
      "phone_number": "5551234567",
      "email": "john.doe@example.com"
    },
    "add_ons": ["fast_assets"]
  }
}
```

**Parameters**:
- `accessTokens` (required): Array of access tokens from connected institutions
- `daysRequested` (optional, default: 60): Number of days of transaction history (1-730)
- `options.client_report_id` (optional): Your internal report identifier
- `options.webhook` (optional): URL to receive webhook notifications
- `options.user` (optional): User information to include in the report
- `options.add_ons` (optional): Array of add-ons (e.g., `["fast_assets"]`)

**Response** (200 OK):
```json
{
  "assetReportToken": "assets-sandbox-abc123...",
  "assetReportId": "d2e7e7b1-8f2d-4c5a-9a1b-2c3d4e5f6a7b",
  "requestId": "abc123",
  "message": "Asset Report creation initiated. You will receive a webhook notification when ready."
}
```

**Response Time**:
- Standard: 1-2 minutes
- With `fast_assets`: ~10 seconds for initial report (balances + identity only)

---

### 2. Get Asset Report (JSON)

Retrieves an Asset Report in JSON format.

**Endpoint**: `GET /api/financial/assets/report/:assetReportToken`

**Authentication**: Required (JWT)

**Query Parameters**:
- `include_insights` (optional, default: false): Include transaction insights
- `fast_report` (optional, default: false): Retrieve fast version if available

**Example Request**:
```
GET /api/financial/assets/report/assets-sandbox-abc123?include_insights=true
```

**Response** (200 OK):
```json
{
  "report": {
    "asset_report_id": "d2e7e7b1-8f2d-4c5a-9a1b-2c3d4e5f6a7b",
    "client_report_id": "report_12345",
    "date_generated": "2024-01-15T10:30:00Z",
    "days_requested": 60,
    "items": [
      {
        "item_id": "item_xyz789",
        "institution_id": "ins_3",
        "institution_name": "Chase",
        "date_last_updated": "2024-01-15T10:25:00Z",
        "accounts": [
          {
            "account_id": "acc_123",
            "name": "Plaid Checking",
            "official_name": "Plaid Gold Standard 0% Interest Checking",
            "type": "depository",
            "subtype": "checking",
            "mask": "0000",
            "balances": {
              "available": 100.00,
              "current": 110.00,
              "iso_currency_code": "USD",
              "limit": null,
              "unofficial_currency_code": null
            },
            "days_available": 60,
            "historical_balances": [...],
            "owners": [...],
            "transactions": [...]
          }
        ]
      }
    ],
    "user": {
      "client_user_id": "user_12345",
      "first_name": "John",
      "last_name": "Doe",
      "email": "john.doe@example.com"
    }
  },
  "warnings": [],
  "requestId": "abc123"
}
```

**Response** (202 Accepted - Report Not Ready):
```json
{
  "message": "Asset Report is still being generated. Please try again later.",
  "retryable": true,
  "code": "PRODUCT_NOT_READY"
}
```

---

### 3. Get Asset Report (PDF)

Retrieves an Asset Report in PDF format.

**Endpoint**: `GET /api/financial/assets/report/:assetReportToken/pdf`

**Authentication**: Required (JWT)

**Example Request**:
```
GET /api/financial/assets/report/assets-sandbox-abc123/pdf
```

**Response** (200 OK):
- Content-Type: `application/pdf`
- Content-Disposition: `attachment; filename="asset-report-abc123.pdf"`
- Body: PDF binary data

**Usage in Browser**:
```javascript
// Download PDF
fetch('/api/financial/assets/report/assets-sandbox-abc123/pdf', {
  headers: {
    'Authorization': `Bearer ${jwtToken}`
  }
})
.then(response => response.blob())
.then(blob => {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'asset-report.pdf';
  a.click();
});
```

---

### 4. Refresh Asset Report

Creates a new Asset Report based on an existing one with updated data.

**Endpoint**: `POST /api/financial/assets/refresh`

**Authentication**: Required (JWT)

**Request Body**:
```json
{
  "assetReportToken": "assets-sandbox-abc123...",
  "daysRequested": 90,
  "options": {
    "client_report_id": "report_12345_v2",
    "webhook": "https://your-domain.com/api/webhooks/plaid"
  }
}
```

**Response** (200 OK):
```json
{
  "assetReportToken": "assets-sandbox-def456...",
  "assetReportId": "a1b2c3d4-5e6f-7g8h-9i0j-1k2l3m4n5o6p",
  "requestId": "def456",
  "message": "Asset Report refresh initiated. You will receive a webhook notification when ready."
}
```

---

### 5. Create Audit Copy

Creates an Audit Copy token for third-party auditors (e.g., Fannie Mae, Freddie Mac, Ocrolus).

**Endpoint**: `POST /api/financial/assets/audit-copy`

**Authentication**: Required (JWT)

**Request Body**:
```json
{
  "assetReportToken": "assets-sandbox-abc123...",
  "auditorId": "fannie_mae"
}
```

**Response** (200 OK):
```json
{
  "auditCopyToken": "audit-sandbox-xyz789...",
  "requestId": "ghi789",
  "message": "Audit copy created successfully"
}
```

**Supported Auditors**:
- `fannie_mae` - Fannie Mae
- `freddie_mac` - Freddie Mac
- Contact Plaid for additional auditor integrations

---

### 6. Filter Asset Report

Creates a filtered version of an Asset Report, excluding specified accounts.

**Endpoint**: `POST /api/financial/assets/filter`

**Authentication**: Required (JWT)

**Request Body**:
```json
{
  "assetReportToken": "assets-sandbox-abc123...",
  "accountIdsToExclude": ["acc_123", "acc_456"]
}
```

**Response** (200 OK):
```json
{
  "assetReportToken": "assets-sandbox-filtered-jkl012...",
  "assetReportId": "b2c3d4e5-6f7g-8h9i-0j1k-2l3m4n5o6p7q",
  "requestId": "jkl012",
  "message": "Asset Report filtered successfully"
}
```

---

### 7. Remove Asset Report

Deletes an Asset Report. Asset Reports are automatically deleted after 35 days.

**Endpoint**: `DELETE /api/financial/assets/report/:assetReportToken`

**Authentication**: Required (JWT)

**Response** (200 OK):
```json
{
  "removed": true,
  "requestId": "mno345",
  "message": "Asset Report removed successfully"
}
```

---

### 8. Remove Audit Copy

Deletes an Audit Copy token.

**Endpoint**: `DELETE /api/financial/assets/audit-copy/:auditCopyToken`

**Authentication**: Required (JWT)

**Response** (200 OK):
```json
{
  "removed": true,
  "requestId": "pqr678",
  "message": "Audit copy removed successfully"
}
```

---

## Webhook Integration

### Webhook Endpoint

**Endpoint**: `POST /api/webhooks/plaid`

**Authentication**: None (webhook is called by Plaid)

### Webhook Types

#### 1. PRODUCT_READY

Fired when an Asset Report is ready to be retrieved.

**Payload**:
```json
{
  "webhook_type": "ASSETS",
  "webhook_code": "PRODUCT_READY",
  "asset_report_id": "d2e7e7b1-8f2d-4c5a-9a1b-2c3d4e5f6a7b",
  "asset_report_token": "assets-sandbox-abc123..."
}
```

**Handler Actions**:
1. Store the `asset_report_token` in your database
2. Notify the user via WebSocket, email, or push notification
3. Optionally auto-fetch and cache the report

#### 2. ERROR

Fired when Asset Report generation fails.

**Payload**:
```json
{
  "webhook_type": "ASSETS",
  "webhook_code": "ERROR",
  "asset_report_id": "d2e7e7b1-8f2d-4c5a-9a1b-2c3d4e5f6a7b",
  "error": {
    "error_type": "ASSET_REPORT_ERROR",
    "error_code": "PRODUCT_NOT_READY",
    "error_message": "Asset Report generation failed",
    "display_message": "We were unable to generate your Asset Report. Please try again."
  }
}
```

### WebSocket Events

When webhooks are received, the following WebSocket events are emitted:

#### asset-report-ready
```javascript
{
  "assetReportId": "d2e7e7b1-8f2d-4c5a-9a1b-2c3d4e5f6a7b",
  "assetReportToken": "assets-sandbox-abc123...",
  "timestamp": "2024-01-15T10:30:00Z"
}
```

#### asset-report-error
```javascript
{
  "assetReportId": "d2e7e7b1-8f2d-4c5a-9a1b-2c3d4e5f6a7b",
  "errorCode": "PRODUCT_NOT_READY",
  "errorMessage": "Asset Report generation failed",
  "timestamp": "2024-01-15T10:30:00Z"
}
```

---

## Error Handling

### Common Error Codes

| Error Code | Description | Retry Strategy |
|------------|-------------|----------------|
| `PRODUCT_NOT_READY` | Asset Report is still being generated | Retry after 10-30 seconds |
| `INVALID_REQUEST` | Request parameters are invalid | Fix parameters and retry |
| `INVALID_INPUT` | One or more input fields are invalid | Fix input and retry |
| `ITEM_LOGIN_REQUIRED` | User needs to re-authenticate | Prompt user to re-link account via Link |
| `ASSET_REPORT_ERROR` | Asset Report generation failed | Check error details and retry |
| `RATE_LIMIT_EXCEEDED` | Too many requests | Wait and retry with backoff |

### Error Response Format

All error responses follow this structure:

```json
{
  "error": "Failed to create asset report",
  "details": "Invalid access token",
  "plaidErrorCode": "INVALID_INPUT",
  "plaidErrorType": "INVALID_REQUEST"
}
```

### Handling PRODUCT_NOT_READY

The Asset Report may not be ready immediately. Implement polling or wait for webhook:

**Option 1: Polling**
```javascript
async function pollAssetReport(assetReportToken, maxAttempts = 12, interval = 10000) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const response = await fetch(`/api/financial/assets/report/${assetReportToken}`, {
        headers: { 'Authorization': `Bearer ${jwtToken}` }
      });

      if (response.status === 200) {
        return await response.json();
      } else if (response.status === 202) {
        // Report not ready, wait and retry
        await new Promise(resolve => setTimeout(resolve, interval));
        continue;
      } else {
        throw new Error('Asset Report retrieval failed');
      }
    } catch (error) {
      console.error('Error polling asset report:', error);
      throw error;
    }
  }

  throw new Error('Asset Report polling timeout');
}
```

**Option 2: WebSocket** (Recommended)
```javascript
const socket = io();

// Listen for asset report ready event
socket.on('asset-report-ready', (data) => {
  console.log('Asset Report ready:', data.assetReportId);
  fetchAssetReport(data.assetReportToken);
});

// Listen for error events
socket.on('asset-report-error', (data) => {
  console.error('Asset Report error:', data.errorMessage);
  showErrorToUser(data.errorMessage);
});
```

---

## Usage Examples

### Complete Flow Example

```javascript
// 1. Create Link Token for Assets
async function initializeAssetFlow(userId) {
  const linkTokenResponse = await fetch('/api/financial/banking/link-token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${jwtToken}`
    },
    body: JSON.stringify({
      userId: userId,
      products: ['assets'],
      options: {
        webhook: 'https://your-domain.com/api/webhooks/plaid'
      }
    })
  });

  const { linkToken } = await linkTokenResponse.json();

  // 2. Initialize Plaid Link
  const handler = Plaid.create({
    token: linkToken,
    onSuccess: async (public_token, metadata) => {
      // 3. Exchange public token
      const exchangeResponse = await fetch('/api/financial/banking/exchange-token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${jwtToken}`
        },
        body: JSON.stringify({ publicToken: public_token })
      });

      const { accessToken, itemId } = await exchangeResponse.json();

      // 4. Create Asset Report
      await createAssetReport([accessToken]);
    }
  });

  handler.open();
}

// 5. Create Asset Report
async function createAssetReport(accessTokens) {
  const response = await fetch('/api/financial/assets/create', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${jwtToken}`
    },
    body: JSON.stringify({
      accessTokens: accessTokens,
      daysRequested: 60,
      options: {
        client_report_id: `user_${userId}_${Date.now()}`,
        webhook: 'https://your-domain.com/api/webhooks/plaid',
        add_ons: ['fast_assets']
      }
    })
  });

  const { assetReportToken, assetReportId } = await response.json();
  console.log('Asset Report creation initiated:', assetReportId);

  // Store token for later retrieval
  return assetReportToken;
}

// 6. Retrieve Asset Report (when webhook fires)
async function retrieveAssetReport(assetReportToken) {
  const response = await fetch(`/api/financial/assets/report/${assetReportToken}?include_insights=true`, {
    headers: {
      'Authorization': `Bearer ${jwtToken}`
    }
  });

  if (response.status === 200) {
    const data = await response.json();
    console.log('Asset Report retrieved:', data.report);
    return data.report;
  } else if (response.status === 202) {
    console.log('Asset Report not ready yet');
    return null;
  }
}

// 7. Download PDF Report
async function downloadPdfReport(assetReportToken) {
  const response = await fetch(`/api/financial/assets/report/${assetReportToken}/pdf`, {
    headers: {
      'Authorization': `Bearer ${jwtToken}`
    }
  });

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `asset-report-${Date.now()}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}
```

---

## Best Practices

### 1. Security

- **Never expose access tokens** in client-side code
- **Validate webhook signatures** (if Plaid provides signature verification)
- **Use HTTPS** for all webhook endpoints
- **Store tokens securely** in encrypted database fields
- **Implement rate limiting** on your API endpoints

### 2. Performance

- **Use webhooks** instead of polling for Asset Report readiness
- **Enable Fast Assets** (`add_ons: ['fast_assets']`) for low-latency use cases
- **Cache reports** to reduce API calls (reports are valid for 35 days)
- **Implement connection pooling** for database operations

### 3. User Experience

- **Show loading indicators** during Asset Report generation
- **Provide clear error messages** to users
- **Allow users to re-authenticate** if Item requires login
- **Notify users** when reports are ready via email/push/WebSocket

### 4. Data Management

- **Delete old reports** to comply with data retention policies
- **Log all API interactions** for debugging and compliance
- **Monitor webhook deliveries** to ensure reliability
- **Store minimal user data** required for compliance

### 5. Testing

- **Use Plaid Sandbox** for development and testing
- **Test error scenarios** (invalid tokens, expired items, etc.)
- **Validate webhook handling** with mock webhooks
- **Test with multiple Items** (5+ for Additional History pricing)

### 6. Compliance

- **Obtain user consent** before generating Asset Reports
- **Follow FCRA guidelines** if using for credit decisions
- **Implement data deletion** on user request
- **Maintain audit logs** for compliance purposes

---

## Additional Resources

- [Plaid Assets Documentation](https://plaid.com/docs/assets/)
- [Plaid API Reference](https://plaid.com/docs/api/products/assets/)
- [Plaid Sandbox Testing Guide](https://plaid.com/docs/sandbox/)
- [Plaid Webhook Guide](https://plaid.com/docs/api/webhooks/)
- [Plaid GitHub Attributes Library](https://github.com/plaid/credit-attributes-library)

---

## Support

For issues or questions:
- **Plaid Support**: https://dashboard.plaid.com/support
- **API Status**: https://status.plaid.com
- **Community**: https://plaid.com/community

---

**Last Updated**: 2024-01-15
**API Version**: Plaid API v2020-09-14
