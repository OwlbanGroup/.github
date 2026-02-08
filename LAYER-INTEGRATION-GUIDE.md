# Plaid Layer Integration Guide

## Overview

This guide provides comprehensive instructions for implementing and using Plaid Layer in the AI Dashboard application. Layer enables instant user onboarding with just a phone number, leveraging the Plaid Network for identity verification and account connection.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Configuration](#configuration)
3. [Backend Implementation](#backend-implementation)
4. [Frontend Implementation](#frontend-implementation)
5. [Webhook Setup](#webhook-setup)
6. [Testing](#testing)
7. [Metrics and Analytics](#metrics-and-analytics)
8. [Troubleshooting](#troubleshooting)

---

## Prerequisites

### Required SDK Versions

- **Web (JavaScript)**: Latest version (automatically provided by Plaid)
- **iOS**: 6.0.4 or later (6.3.1+ for Extended Autofill)
- **Android**: 4.5.0 or later (5.3.0+ for Extended Autofill)
- **React Native**: 11.11.0 or later (12.4.0+ for Extended Autofill)
- **React**: 3.5.2 or later (4.1.1+ for Extended Autofill)

### Required API Keys

- Plaid Client ID
- Plaid Secret (sandbox/development/production)
- Plaid Environment configuration

---

## Configuration

### Step 1: Configure Layer Template via Plaid Dashboard

1. Log in to your [Plaid Dashboard](https://dashboard.plaid.com/)
2. Navigate to **Layer** section
3. Create or configure your Layer template:
   - **Template Name**: Choose a descriptive name (e.g., "AI Dashboard Onboarding")
   - **Branding**: Upload your logo and set brand colors
   - **Eligibility Requirements**:
     - **Required fields**: Select data you must have (e.g., name, email, SSN)
     - **Optional fields**: Select nice-to-have data (e.g., address, DOB)
     - **Financial accounts**: Set to "Required" or "Optional" based on your needs

   > **Note**: Fill rates for identity fields are highly correlated. If Plaid has one piece of identity information, it likely has all of them. Set requirements based on true business needs.

4. Copy your **Template ID** (format: `tmpl_XXXXX`)

### Step 2: Environment Variables

Add these variables to your `.env` file:

```bash
# Plaid Configuration
PLAID_CLIENT_ID=your-plaid-client-id
PLAID_SECRET=your-plaid-secret
PLAID_ENV=sandbox  # or development, production

# Layer Template ID (from Plaid Dashboard)
LAYER_TEMPLATE_ID=tmpl_XXXXX
```

### Step 3: Update Financial Configuration

The Layer configuration is already integrated into the `PlaidService` class in `financial-services.js`. No additional configuration needed.

---

## Backend Implementation

### Available Endpoints

#### 1. Create Layer Session Token

**Endpoint**: `POST /api/financial/layer/session-token`

**Headers**:
```
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

**Request Body**:
```json
{
  "userId": "user_12345",
  "templateId": "tmpl_XXXXX"
}
```

**Response**:
```json
{
  "linkToken": "link-sandbox-abc123...",
  "expiration": "2024-01-15T12:00:00Z",
  "requestId": "req_xyz789"
}
```

#### 2. Retrieve User Account Session

**Endpoint**: `POST /api/financial/layer/user-account-session`

**Headers**:
```
Authorization: Bearer <JWT_TOKEN>
Content-Type: application/json
```

**Request Body**:
```json
{
  "publicToken": "public-sandbox-token123..."
}
```

**Response**:
```json
{
  "user": {
    "id": "user_12345",
    "phoneNumber": "+14155550011",
    "identity": {
      "name": "John Doe",
      "email": "john@example.com",
      "address": "123 Main St, San Francisco, CA 94102",
      "ssn": "XXX-XX-1234",
      "dateOfBirth": "1990-01-01"
    },
    "accounts": [
      {
        "accountId": "acc_123",
        "name": "Checking",
        "type": "depository",
        "subtype": "checking",
        "mask": "0000"
      }
    ]
  },
  "items": [
    {
      "itemId": "item_456",
      "institutionId": "ins_789"
    }
  ],
  "requestId": "req_xyz789"
}
```

#### 3. Webhook Handler

**Endpoint**: `POST /api/webhooks/plaid-layer`

This endpoint receives Layer webhooks from Plaid:

- `LAYER_AUTHENTICATION_PASSED`: User successfully verified phone number
- `SESSION_FINISHED`: Layer session completed
- `ERROR`: Error occurred during Layer flow

**Webhook Payload Example**:
```json
{
  "webhook_type": "LAYER",
  "webhook_code": "LAYER_AUTHENTICATION_PASSED",
  "user_id": "user_12345",
  "timestamp": "2024-01-15T12:00:00Z"
}
```

---

## Frontend Implementation

### Integration Overview

The frontend implementation is provided in `dashboard/layer-onboarding.html`. Here's how to integrate it:

### Step 1: Include Plaid Link SDK

```html
<script src="https://cdn.plaid.com/link/v2/stable/link-initialize.js"></script>
```

### Step 2: Initialize Layer Handler

```javascript
// Configuration
const LAYER_TEMPLATE_ID = 'tmpl_XXXXX'; // Your template ID

// Create session token
async function createLayerSessionToken(userId, templateId) {
  const response = await fetch('/api/financial/layer/session-token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${authToken}`
    },
    body: JSON.stringify({ userId, templateId })
  });

  const data = await response.json();
  return data.linkToken;
}

// Initialize Plaid handler early for preloading
const linkToken = await createLayerSessionToken(userId, LAYER_TEMPLATE_ID);

const plaidHandler = Plaid.create({
  token: linkToken,
  onSuccess: handleSuccess,
  onExit: handleExit,
  onEvent: handleEvent,
});
```

### Step 3: Submit Phone Number

```javascript
// User enters phone number
const phoneNumber = '+14155550011'; // Format: +1 followed by 10 digits

// Submit to Plaid
plaidHandler.submit({ phone_number: phoneNumber });
```

### Step 4: Handle Layer Events

```javascript
function handleEvent(eventName, metadata) {
  switch (eventName) {
    case 'LAYER_READY':
      // User is eligible, open Layer UI
      plaidHandler.open();
      break;

    case 'LAYER_NOT_AVAILABLE':
      // Phone number not eligible
      // Optionally prompt for date of birth for Extended Autofill
      const dateOfBirth = '1975-01-18'; // YYYY-MM-DD format
      plaidHandler.submit({ date_of_birth: dateOfBirth });
      break;

    case 'LAYER_AUTOFILL_NOT_AVAILABLE':
      // Neither Layer nor Extended Autofill available
      // Fall back to standard flow
      break;

    case 'VERIFY_PHONE':
      // Phone verification successful
      break;

    case 'ERROR':
      // Handle errors
      console.error('Layer error:', metadata);
      break;
  }
}
```

### Step 5: Handle Success

```javascript
async function handleSuccess(publicToken, metadata) {
  // Retrieve user account session data
  const response = await fetch('/api/financial/layer/user-account-session', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${authToken}`
    },
    body: JSON.stringify({ publicToken })
  });

  const userData = await response.json();

  // Process user data
  console.log('User profile:', userData.user.identity);
  console.log('Connected accounts:', userData.user.accounts);
}
```

---

## Webhook Setup

### Configure Webhook URL in Plaid Dashboard

1. Go to **Plaid Dashboard** > **Account** > **Webhooks**
2. Add your webhook URL: `https://yourdomain.com/api/webhooks/plaid-layer`
3. Select webhook types:
   - `LAYER_AUTHENTICATION_PASSED`
   - `SESSION_FINISHED`

### Webhook Security (Recommended)

Add webhook signature verification:

```javascript
const crypto = require('crypto');

function verifyPlaidWebhook(payload, signature, secret) {
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(payload);
  const digest = hmac.digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(digest)
  );
}

// In webhook handler
app.post('/api/webhooks/plaid-layer', express.raw({type: 'application/json'}), (req, res) => {
  const signature = req.headers['plaid-signature'];
  const isValid = verifyPlaidWebhook(req.body, signature, PLAID_WEBHOOK_SECRET);

  if (!isValid) {
    return res.status(401).json({ error: 'Invalid signature' });
  }

  // Process webhook...
});
```

---

## Testing

### Sandbox Test Phone Numbers

Use these phone numbers in Plaid Sandbox:

| Phone Number | Description |
|-------------|-------------|
| +14155550011 | Default test number with full PII and 2 banks |
| +14155550000 | Missing all identity and bank data |
| +14155550012 | Missing PII; 3 connected banks |
| +14155550015 | Standard profile with single bank |
| +15155550013 | Missing email |
| +15155550015 | Missing DOB |
| +15155550016 | Missing SSN |
| +15155550017 | Missing address |
| +15155550018 | Missing name |
| +15155550019 | Savings account only |

### OTP Code in Sandbox

All sandbox phone numbers use OTP code: **123456**

### Testing Extended Autofill

1. Use phone number `+14155550000` (fails Layer eligibility)
2. Submit date of birth: `1975-01-18`
3. User becomes eligible for Extended Autofill

### Testing with Custom Sandbox Users

1. Launch Layer with eligible phone number (e.g., `+14155550011`)
2. On "Confirm details" pane, click edit (pencil icon) next to "Bank Account"
3. Select "Add new account"
4. Log in as your custom Sandbox user
5. Complete the flow

---

## Metrics and Analytics

### Key Metrics to Track

1. **Layer Eligibility Rate**
   ```
   Eligibility Rate = (LAYER_READY events / phone_number submissions) × 100%
   ```

2. **Layer Conversion Rate**
   ```
   Conversion Rate = (onSuccess callbacks / OPEN events) × 100%
   ```

3. **Extended Autofill Usage**
   - Count of `LAYER_NOT_AVAILABLE` events
   - Count of date_of_birth submissions
   - Extended Autofill success rate

### Tracking Implementation

The frontend includes built-in metrics tracking:

```javascript
let metrics = {
  phoneSubmissions: 0,
  layerReadyCount: 0,
  layerOpenCount: 0,
  conversionCount: 0,
  layerNotAvailable: 0
};

// Update metrics on events
function handleEvent(eventName) {
  switch (eventName) {
    case 'LAYER_READY':
      metrics.layerReadyCount++;
      break;
    case 'LAYER_NOT_AVAILABLE':
      metrics.layerNotAvailable++;
      break;
  }
  updateMetricsDisplay();
}
```

---

## Troubleshooting

### Common Issues

#### 1. LAYER_NOT_AVAILABLE immediately

**Cause**: Phone number format incorrect or not eligible

**Solution**:
- Verify phone number format: `+1` followed by 10 digits
- Layer only supports US phone numbers (+1)
- Try a different test phone number in Sandbox

#### 2. Invalid OTP Error

**Cause**: Incorrect OTP code entered

**Solution**:
- In Sandbox, always use OTP: `123456`
- User has 3 attempts before session fails
- In Production, OTP is sent via SMS

#### 3. Session Token Expired

**Cause**: Link token expired (tokens expire after 30 minutes)

**Solution**:
- Generate a new session token
- Implement token refresh logic

#### 4. Webhook Not Received

**Cause**: Webhook URL not configured or unreachable

**Solution**:
- Verify webhook URL in Plaid Dashboard
- Ensure your server is publicly accessible
- Check firewall/security group settings
- Use ngrok for local testing

#### 5. Missing User Data

**Cause**: User doesn't meet template eligibility requirements

**Solution**:
- Review template configuration in Plaid Dashboard
- Adjust "Required" vs "Optional" fields
- Use test phone numbers with complete data

### Debug Mode

Enable detailed logging:

```javascript
// Frontend
function handleEvent(eventName, metadata) {
  console.log('Layer Event:', {
    event: eventName,
    metadata: metadata,
    timestamp: new Date().toISOString()
  });
  // ... rest of handler
}

// Backend
app.post('/api/financial/layer/session-token', async (req, res) => {
  console.log('Creating Layer session token:', {
    userId: req.body.userId,
    templateId: req.body.templateId,
    timestamp: new Date().toISOString()
  });
  // ... rest of endpoint
});
```

---

## Best Practices

### 1. Preload Plaid Handler

Create the Plaid handler as early as possible for fastest loading:

```javascript
// Create handler immediately after getting phone number
const plaidHandler = Plaid.create({...});
// Then submit phone number
plaidHandler.submit({ phone_number });
```

### 2. Handle Extended Autofill Gracefully

Only prompt for date of birth after `LAYER_NOT_AVAILABLE`:

```javascript
case 'LAYER_NOT_AVAILABLE':
  // Show DOB input field
  document.getElementById('dobField').style.display = 'block';
  break;
```

### 3. Secure Webhook Endpoint

- Verify webhook signatures
- Use HTTPS only
- Log all webhook events
- Return 200 status even on processing errors

### 4. Optimize Template Configuration

- Start with "Optional" for financial accounts if not critical
- Set realistic eligibility requirements
- Monitor fill rates and adjust accordingly

### 5. Monitor Performance

Track and optimize:
- Layer eligibility rates
- Conversion rates
- Time to complete flow
- Error rates by type

---

## Production Deployment

### Pre-launch Checklist

- [ ] Layer template configured with production branding
- [ ] Environment variables set to production values
- [ ] Webhook URL configured and verified
- [ ] SSL/TLS certificates installed
- [ ] Rate limiting configured
- [ ] Error logging enabled
- [ ] Metrics tracking implemented
- [ ] Compliance requirements met (KYC/KYB if applicable)

### Environment Variables for Production

```bash
PLAID_ENV=production
PLAID_CLIENT_ID=<production_client_id>
PLAID_SECRET=<production_secret>
LAYER_TEMPLATE_ID=<production_template_id>
```

### Monitoring

Set up alerts for:
- High error rates
- Low conversion rates
- Webhook failures
- API timeout/failures

---

## Additional Resources

- [Plaid Layer Documentation](https://plaid.com/docs/layer/)
- [Plaid Dashboard](https://dashboard.plaid.com/)
- [Plaid API Reference](https://plaid.com/docs/api/)
- [Plaid Support](https://support.plaid.com/)

---

## Support

For issues or questions:
1. Check [Troubleshooting](#troubleshooting) section
2. Review Plaid documentation
3. Contact Plaid support
4. Review implementation in `financial-services.js` and `app.js`

---

## Changelog

### Version 1.0.0 (Initial Release)
- Backend endpoints for Layer session token creation
- User account session retrieval
- Webhook handler implementation
- Frontend Layer onboarding page
- Extended Autofill support
- Metrics tracking
- Comprehensive documentation
