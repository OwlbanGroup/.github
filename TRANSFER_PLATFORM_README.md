# Transfer for Platforms Implementation

This document provides a comprehensive guide to the Plaid Transfer for Platforms API implementation in the AI Dashboard application.

## 📋 Overview

The Transfer for Platforms API enables platforms to onboard originators (businesses) for ACH transfers through Plaid. This implementation includes all 7 core endpoints plus additional helper endpoints for data management.

## 🏗️ Architecture

### Files Created

1. **transfer-platform-models.js** - MongoDB schemas for data persistence
   - Originator
   - Person (Beneficial Owners & Control Persons)
   - RequirementSubmission
   - DocumentSubmission
   - FundingAccount

2. **transfer-platform-service.js** - Service layer for Plaid API integration
   - Handles all API calls to Plaid
   - Manages data persistence
   - Implements business logic

3. **transfer-platform-routes.js** - Express routes for API endpoints
   - 7 core Plaid endpoints
   - 3 helper endpoints for local data access
   - Integrated with authentication middleware

4. **middleware/transferValidation.js** - Request validation middleware
   - Validates all required fields
   - Enforces data format requirements
   - Provides detailed error messages

5. **test-transfer-platform.js** - Comprehensive test suite
   - Tests all endpoints
   - Validates error handling
   - Provides test coverage report

## 🔌 API Endpoints

### Core Plaid Endpoints

All endpoints require authentication via JWT token in the Authorization header.

#### 1. Create Originator
```
POST /api/transfer/platform/originator/create
```
Creates a new originator and submits TOS acceptance metadata.

**Required Fields:**
- `originator_client_id`: Unique identifier for the originator
- `tos_acceptance_metadata`: Terms of Service acceptance details
  - `agreement_accepted`: Boolean
  - `originator_ip_address`: IPv4 or IPv6 address
  - `agreement_accepted_at`: ISO8601 timestamp
- `originator_reviewed_at`: ISO8601 timestamp

**Optional Fields:**
- `webhook`: URL for PLATFORM_ONBOARDING_UPDATE webhooks

#### 2. Create Person
```
POST /api/transfer/platform/person/create
```
Creates a beneficial owner or control person associated with an originator.

**Required Fields:**
- `originator_client_id`: Associated originator ID
- `name`: Object with `given_name` and `family_name`

**Optional Fields:**
- `email_address`: Valid email (no leading/trailing spaces)
- `phone_number`: E.164 format (e.g., +12223334444)
- `address`: Complete address object
- `id_number`: ID type and value
- `date_of_birth`: YYYY-MM-DD format
- `relationship_to_originator`: BENEFICIAL_OWNER or CONTROL_PERSON
- `ownership_percentage`: 25-100 (for beneficial owners)
- `title`: Job title (for control persons)

#### 3. Submit Requirements
```
POST /api/transfer/platform/requirement/submit
```
Submits additional onboarding information required by Plaid.

**Required Fields:**
- `originator_client_id`: Associated originator ID
- `requirement_submissions`: Array of 1-50 submissions
  - Each submission must have `requirement_type` and `value`
  - Optional `person_id` for person-specific requirements

#### 4. Submit Document
```
POST /api/transfer/platform/document/submit
```
Uploads verification documents (multipart/form-data).

**Required Fields:**
- `originator_client_id`: Associated originator ID
- `document_submission`: File upload
- `requirement_type`: Type of document being submitted

**Optional Fields:**
- `person_id`: If document relates to a specific person

#### 5. Get Originator
```
POST /api/transfer/originator/get
```
Retrieves the onboarding status of a specific originator.

**Required Fields:**
- `originator_client_id`: Originator to retrieve

**Response includes:**
- Diligence status
- Company name
- Outstanding requirements (if any)

#### 6. List Originators
```
POST /api/transfer/originator/list
```
Lists all originators with pagination.

**Optional Fields:**
- `count`: Number of results (1-25, default: 25)
- `offset`: Pagination offset (default: 0)

#### 7. Create Funding Account
```
POST /api/transfer/originator/funding_account/create
```
Creates a funding account for an originator.

**Required Fields:**
- `originator_client_id`: Associated originator ID
- `funding_account`: Object containing:
  - `access_token`: Plaid access token
  - `account_id`: Account identifier
  - `display_name`: Optional display name

### Helper Endpoints

These endpoints provide access to locally stored data:

#### Get Persons
```
GET /api/transfer/originator/:originator_client_id/persons
```
Returns all persons associated with an originator.

#### Get Requirements
```
GET /api/transfer/originator/:originator_client_id/requirements
```
Returns all requirement submissions for an originator.

#### Get Documents
```
GET /api/transfer/originator/:originator_client_id/documents
```
Returns all document submissions for an originator.

## 🔐 Authentication

All endpoints require JWT authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

To obtain a token:
1. Register: `POST /api/auth/register`
2. Login: `POST /api/auth/login`

## ✅ Validation

The implementation includes comprehensive validation:

### Email Validation
- Must be valid email format
- No leading or trailing spaces

### Phone Number Validation
- Must be in E.164 format
- Example: `+12223334444`

### Address Validation
- `country`: 2-letter ISO 3166-1 alpha-2 code
- `region`: ISO 3166-2 subdivision code
- `street`: Max 80 characters
- `street2`: Max 50 characters (optional)

### Date Validation
- ISO8601 format for timestamps
- YYYY-MM-DD for dates of birth

### IP Address Validation
- Supports both IPv4 and IPv6 formats

## 📊 Data Models

### Originator
Stores originator information and onboarding status.

**Key Fields:**
- `originatorClientId`: Unique identifier
- `transferDiligenceStatus`: Onboarding status
- `tosAcceptanceMetadata`: TOS acceptance details
- `outstandingRequirements`: Array of pending requirements
- `fundingAccounts`: Array of associated funding accounts

**Status Values:**
- `not_submitted`
- `submitted`
- `under_review`
- `approved`
- `denied`
- `more_information_required`

### Person
Stores beneficial owner and control person information.

**Key Fields:**
- `personId`: Unique identifier (UUID)
- `originatorClientId`: Associated originator
- `name`: Given and family names
- `relationshipToOriginator`: BENEFICIAL_OWNER or CONTROL_PERSON
- `ownershipPercentage`: For beneficial owners (25-100)
- `title`: For control persons

### RequirementSubmission
Tracks submitted requirements.

**Key Fields:**
- `requirementType`: Type of requirement
- `value`: Submitted value
- `personId`: Optional person association
- `status`: pending, approved, rejected, needs_review

### DocumentSubmission
Tracks uploaded documents.

**Key Fields:**
- `requirementType`: Type of document
- `documentPath`: File storage path
- `documentName`: Original filename
- `status`: pending, approved, rejected, needs_review

### FundingAccount
Stores funding account information.

**Key Fields:**
- `fundingAccountId`: Unique identifier
- `originatorClientId`: Associated originator
- `accessToken`: Plaid access token
- `accountId`: Account identifier
- `status`: active, inactive, pending_verification

## 🧪 Testing

A comprehensive test suite is provided in `test-transfer-platform.js`.

### Running Tests

1. Start the server:
```bash
npm start
```

2. In a new terminal, run the tests:
```bash
node test-transfer-platform.js
```

### Test Coverage

The test suite includes:
- User registration and authentication
- Originator creation
- Person creation
- Requirement submission
- Originator status retrieval
- Originator listing
- Funding account creation
- Helper endpoint testing
- Validation error testing

## 🔧 Configuration

### Environment Variables

Required Plaid credentials:
```env
PLAID_CLIENT_ID=your_client_id
PLAID_SECRET=your_secret
PLAID_ENV=sandbox  # or development, production
```

### MongoDB Connection

Ensure MongoDB is running and configured:
```env
MONGODB_URI=mongodb://localhost:27017/dashboard
```

## 📝 Requirement Types

### Business Requirements

- `BUSINESS_NAME`: Legal business name
- `BUSINESS_EIN`: Employer Identification Number
- `BUSINESS_ORG_TYPE`: Organization type (LLC, Corporation, etc.)
- `BUSINESS_INDUSTRY`: Industry classification
- `BUSINESS_ADDRESS`: Business address (JSON string)
- `BUSINESS_WEBSITE`: Company website URL
- `BUSINESS_PRODUCT_DESCRIPTION`: Products/services description
- `BUSINESS_BANK_ACCOUNT`: Bank account info (JSON string)
- `ASSOCIATED_PEOPLE`: Array of person IDs (JSON string)

### Person Requirements

- `PERSON_NAME`: Legal name (JSON string)
- `PERSON_ID_NUMBER`: ID number (JSON string)
- `PERSON_ADDRESS`: Home address (JSON string)
- `PERSON_DOB`: Date of birth (YYYY-MM-DD)
- `PERSON_EMAIL`: Email address
- `PERSON_PHONE`: Phone number (E.164)
- `PERSON_RELATIONSHIP`: Relationship to business
- `PERSON_PERCENT_OWNERSHIP`: Ownership % (25-100)
- `PERSON_TITLE`: Job title

### Document Requirements

- `BUSINESS_ADDRESS_VALIDATION`: Proof of business address
- `PERSON_ID_VERIFICATION`: Government-issued ID
- `BUSINESS_FORMATION_DOCUMENTS`: Articles of incorporation, etc.

## 🌍 Supported ID Types

The implementation supports various ID types by country:

- **US**: `us_ssn`, `us_ssn_last_4`
- **Canada**: `ca_sin`
- **Australia**: `au_drivers_license`, `au_passport`
- **Brazil**: `br_cpf`
- **Mexico**: `mx_curp`, `mx_rfc`
- **UK**: Various regional types
- And many more...

See Plaid documentation for the complete list.

## 🚨 Error Handling

### Validation Errors

Returns 400 status with detailed error messages:
```json
{
  "success": false,
  "errors": [
    "originator_client_id is required",
    "email_address must be a valid email address"
  ]
}
```

### API Errors

Returns 500 status with error details:
```json
{
  "success": false,
  "error": "Failed to create originator"
}
```

## 📚 Additional Resources

- [Plaid Transfer for Platforms Documentation](https://plaid.com/docs/transfer/platform/)
- [API Reference](./API.md#transfer-for-platforms)
- [Test Suite](./test-transfer-platform.js)

## 🔄 Workflow Example

1. **Create Originator**
   - Submit TOS acceptance
   - Receive originator_client_id

2. **Create Persons**
   - Add beneficial owners (25%+ ownership)
   - Add control persons (executives)

3. **Submit Requirements**
   - Business information
   - Person information
   - Bank account details

4. **Submit Documents**
   - Proof of address
   - ID verification
   - Formation documents

5. **Check Status**
   - Monitor diligence status
   - Address outstanding requirements

6. **Create Funding Account**
   - Link bank account
   - Ready for transfers

## 🛠️ Maintenance

### Database Indexes

The models include optimized indexes for:
- Originator lookups by client ID
- Person lookups by originator
- Requirement and document submissions
- Status filtering

### Rate Limiting

The implementation respects Plaid's rate limits through the existing rate limiting infrastructure.

### Logging

All API calls are logged for debugging and monitoring purposes.

## 📞 Support

For issues or questions:
1. Check the API documentation
2. Review the test suite for examples
3. Consult Plaid's official documentation
4. Contact the development team

---

**Version:** 1.0.0  
**Last Updated:** February 7, 2026  
**Maintained by:** AI Dashboard Team
