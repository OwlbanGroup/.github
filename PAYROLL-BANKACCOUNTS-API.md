# Payroll and Bank Accounts API Documentation

## Overview

This document provides comprehensive documentation for the newly activated Payroll and Bank Accounts management features in the OSCAR-BROOME-REVENUE dashboard.

## Table of Contents

- [Bank Accounts API](#bank-accounts-api)
- [Payroll API](#payroll-api)
- [Data Models](#data-models)
- [Examples](#examples)

---

## Bank Accounts API

### Create Bank Account

Create a new bank account for a user.

**Endpoint:** `POST /api/financial/banking/accounts`

**Authentication:** Required (JWT Token)

**Request Body:**
```json
{
  "accountName": "Primary Checking",
  "accountType": "checking",
  "accountNumber": "1234567890",
  "routingNumber": "021000021",
  "institution": {
    "name": "Chase Bank",
    "id": "ins_123",
    "logo": "https://example.com/logo.png"
  },
  "balance": {
    "current": 5000.00,
    "available": 4500.00,
    "currency": "USD"
  },
  "isPrimary": true,
  "plaidAccessToken": "access-sandbox-token",
  "plaidItemId": "item-id-123"
}
```

**Response:**
```json
{
  "success": true,
  "account": {
    "_id": "account_id",
    "userId": "user_id",
    "accountId": "acc_1234567890",
    "accountName": "Primary Checking",
    "accountType": "checking",
    "accountNumber": "1234567890",
    "routingNumber": "021000021",
    "institution": {
      "name": "Chase Bank",
      "id": "ins_123",
      "logo": "https://example.com/logo.png"
    },
    "balance": {
      "current": 5000.00,
      "available": 4500.00,
      "currency": "USD"
    },
    "status": "active",
    "isPrimary": true,
    "createdAt": "2026-02-07T10:00:00.000Z",
    "updatedAt": "2026-02-07T10:00:00.000Z"
  }
}
```

---

### Get All Bank Accounts

Retrieve all bank accounts for the authenticated user.

**Endpoint:** `GET /api/financial/banking/accounts`

**Authentication:** Required (JWT Token)

**Query Parameters:**
- `status` (optional): Filter by account status (active, inactive, closed, frozen)
- `accountType` (optional): Filter by account type (checking, savings, credit, investment, loan, other)

**Response:**
```json
{
  "success": true,
  "accounts": [
    {
      "_id": "account_id",
      "accountId": "acc_1234567890",
      "accountName": "Primary Checking",
      "accountType": "checking",
      "balance": {
        "current": 5000.00,
        "available": 4500.00,
        "currency": "USD"
      },
      "status": "active",
      "isPrimary": true
    }
  ],
  "count": 1
}
```

---

### Get Bank Account by ID

Retrieve a specific bank account by its ID.

**Endpoint:** `GET /api/financial/banking/accounts/:accountId`

**Authentication:** Required (JWT Token)

**Response:**
```json
{
  "success": true,
  "account": {
    "_id": "account_id",
    "accountId": "acc_1234567890",
    "accountName": "Primary Checking",
    "accountType": "checking",
    "accountNumber": "1234567890",
    "balance": {
      "current": 5000.00,
      "available": 4500.00,
      "currency": "USD"
    },
    "status": "active"
  }
}
```

---

### Update Bank Account

Update an existing bank account.

**Endpoint:** `PUT /api/financial/banking/accounts/:accountId`

**Authentication:** Required (JWT Token)

**Request Body:**
```json
{
  "accountName": "Updated Account Name",
  "balance": {
    "current": 6000.00,
    "available": 5500.00
  },
  "status": "active"
}
```

**Response:**
```json
{
  "success": true,
  "account": {
    "_id": "account_id",
    "accountId": "acc_1234567890",
    "accountName": "Updated Account Name",
    "balance": {
      "current": 6000.00,
      "available": 5500.00,
      "currency": "USD"
    },
    "updatedAt": "2026-02-07T11:00:00.000Z"
  }
}
```

---

### Delete (Close) Bank Account

Close a bank account (sets status to 'closed').

**Endpoint:** `DELETE /api/financial/banking/accounts/:accountId`

**Authentication:** Required (JWT Token)

**Response:**
```json
{
  "success": true,
  "message": "Bank account closed successfully",
  "account": {
    "_id": "account_id",
    "accountId": "acc_1234567890",
    "status": "closed",
    "updatedAt": "2026-02-07T12:00:00.000Z"
  }
}
```

---

### Sync Bank Account Balance

Sync bank account balance with Plaid.

**Endpoint:** `POST /api/financial/banking/accounts/:accountId/sync`

**Authentication:** Required (JWT Token)

**Request Body:**
```json
{
  "accessToken": "access-sandbox-token"
}
```

**Response:**
```json
{
  "success": true,
  "account": {
    "_id": "account_id",
    "accountId": "acc_1234567890",
    "balance": {
      "current": 5250.00,
      "available": 4750.00,
      "currency": "USD"
    },
    "lastSynced": "2026-02-07T13:00:00.000Z"
  },
  "message": "Account balance synced successfully"
}
```

---

## Payroll API

### Create Payroll Entry

Create a new payroll entry for an employee.

**Endpoint:** `POST /api/financial/payroll`

**Authentication:** Required (JWT Token)

**Request Body:**
```json
{
  "employeeId": "EMP001",
  "employeeName": {
    "firstName": "John",
    "lastName": "Doe",
    "middleName": "Michael"
  },
  "department": "Engineering",
  "position": "Senior Developer",
  "payPeriod": {
    "startDate": "2026-01-01",
    "endDate": "2026-01-15",
    "payDate": "2026-01-20",
    "type": "bi-weekly"
  },
  "earnings": {
    "regularHours": 80,
    "overtimeHours": 5,
    "hourlyRate": 50,
    "regularPay": 4000.00,
    "overtimePay": 375.00,
    "bonus": 500.00,
    "commission": 0,
    "other": 0
  },
  "deductions": {
    "federalTax": 875.00,
    "stateTax": 292.50,
    "socialSecurity": 302.25,
    "medicare": 70.69,
    "healthInsurance": 150.00,
    "retirement401k": 487.50,
    "other": 0
  },
  "paymentMethod": "direct_deposit",
  "bankAccount": "account_id_here",
  "notes": "Regular bi-weekly payroll"
}
```

**Response:**
```json
{
  "success": true,
  "payroll": {
    "_id": "payroll_id",
    "userId": "user_id",
    "employeeId": "EMP001",
    "employeeName": {
      "firstName": "John",
      "lastName": "Doe",
      "middleName": "Michael"
    },
    "department": "Engineering",
    "position": "Senior Developer",
    "payPeriod": {
      "startDate": "2026-01-01T00:00:00.000Z",
      "endDate": "2026-01-15T00:00:00.000Z",
      "payDate": "2026-01-20T00:00:00.000Z",
      "type": "bi-weekly"
    },
    "earnings": {
      "regularHours": 80,
      "overtimeHours": 5,
      "hourlyRate": 50,
      "regularPay": 4000.00,
      "overtimePay": 375.00,
      "bonus": 500.00,
      "commission": 0,
      "other": 0,
      "grossPay": 4875.00
    },
    "deductions": {
      "federalTax": 875.00,
      "stateTax": 292.50,
      "socialSecurity": 302.25,
      "medicare": 70.69,
      "healthInsurance": 150.00,
      "retirement401k": 487.50,
      "other": 0,
      "totalDeductions": 2177.94
    },
    "netPay": 2697.06,
    "paymentMethod": "direct_deposit",
    "status": "pending",
    "currency": "USD",
    "createdAt": "2026-02-07T10:00:00.000Z"
  }
}
```

---

### Get All Payroll Entries

Retrieve all payroll entries for the authenticated user.

**Endpoint:** `GET /api/financial/payroll`

**Authentication:** Required (JWT Token)

**Query Parameters:**
- `employeeId` (optional): Filter by employee ID
- `status` (optional): Filter by status (pending, processed, paid, cancelled, failed)
- `startDate` (optional): Filter by pay date start range
- `endDate` (optional): Filter by pay date end range

**Response:**
```json
{
  "success": true,
  "payrolls": [
    {
      "_id": "payroll_id",
      "employeeId": "EMP001",
      "employeeName": {
        "firstName": "John",
        "lastName": "Doe"
      },
      "department": "Engineering",
      "payPeriod": {
        "payDate": "2026-01-20T00:00:00.000Z",
        "type": "bi-weekly"
      },
      "earnings": {
        "grossPay": 4875.00
      },
      "deductions": {
        "totalDeductions": 2177.94
      },
      "netPay": 2697.06,
      "status": "pending"
    }
  ],
  "count": 1
}
```

---

### Get Payroll Entry by ID

Retrieve a specific payroll entry by its ID.

**Endpoint:** `GET /api/financial/payroll/:payrollId`

**Authentication:** Required (JWT Token)

**Response:**
```json
{
  "success": true,
  "payroll": {
    "_id": "payroll_id",
    "employeeId": "EMP001",
    "employeeName": {
      "firstName": "John",
      "lastName": "Doe",
      "middleName": "Michael"
    },
    "earnings": {
      "grossPay": 4875.00
    },
    "deductions": {
      "totalDeductions": 2177.94
    },
    "netPay": 2697.06,
    "status": "pending",
    "bankAccount": {
      "accountName": "Primary Checking",
      "accountNumber": "1234567890"
    }
  }
}
```

---

### Update Payroll Entry

Update an existing payroll entry.

**Endpoint:** `PUT /api/financial/payroll/:payrollId`

**Authentication:** Required (JWT Token)

**Request Body:**
```json
{
  "earnings": {
    "bonus": 1000.00
  },
  "notes": "Updated with performance bonus"
}
```

**Response:**
```json
{
  "success": true,
  "payroll": {
    "_id": "payroll_id",
    "earnings": {
      "regularPay": 4000.00,
      "overtimePay": 375.00,
      "bonus": 1000.00,
      "grossPay": 5375.00
    },
    "netPay": 3197.06,
    "updatedAt": "2026-02-07T11:00:00.000Z"
  }
}
```

---

### Process Payroll

Mark a payroll entry as processed.

**Endpoint:** `POST /api/financial/payroll/:payrollId/process`

**Authentication:** Required (JWT Token)

**Response:**
```json
{
  "success": true,
  "payroll": {
    "_id": "payroll_id",
    "status": "processed",
    "processedAt": "2026-02-07T12:00:00.000Z"
  },
  "message": "Payroll processed successfully"
}
```

---

### Mark Payroll as Paid

Mark a payroll entry as paid.

**Endpoint:** `POST /api/financial/payroll/:payrollId/paid`

**Authentication:** Required (JWT Token)

**Response:**
```json
{
  "success": true,
  "payroll": {
    "_id": "payroll_id",
    "status": "paid",
    "paidAt": "2026-02-07T13:00:00.000Z"
  },
  "message": "Payroll marked as paid successfully"
}
```

---

### Delete (Cancel) Payroll Entry

Cancel a payroll entry.

**Endpoint:** `DELETE /api/financial/payroll/:payrollId`

**Authentication:** Required (JWT Token)

**Response:**
```json
{
  "success": true,
  "message": "Payroll cancelled successfully",
  "payroll": {
    "_id": "payroll_id",
    "status": "cancelled",
    "updatedAt": "2026-02-07T14:00:00.000Z"
  }
}
```

---

### Get Payroll Summary

Get a summary report of payroll data.

**Endpoint:** `GET /api/financial/payroll/summary/report`

**Authentication:** Required (JWT Token)

**Query Parameters:**
- `startDate` (optional): Start date for the summary period
- `endDate` (optional): End date for the summary period

**Response:**
```json
{
  "success": true,
  "summary": {
    "totalPayrolls": 10,
    "totalGrossPay": 48750.00,
    "totalDeductions": 21779.40,
    "totalNetPay": 26970.60,
    "averageNetPay": 2697.06,
    "byDepartment": {
      "Engineering": {
        "count": 5,
        "totalNetPay": 13485.30
      },
      "Sales": {
        "count": 3,
        "totalNetPay": 8091.18
      },
      "Marketing": {
        "count": 2,
        "totalNetPay": 5394.12
      }
    },
    "byPaymentMethod": {
      "direct_deposit": {
        "count": 9,
        "totalNetPay": 24273.54
      },
      "check": {
        "count": 1,
        "totalNetPay": 2697.06
      }
    }
  }
}
```

---

## Data Models

### Bank Account Schema

```javascript
{
  userId: ObjectId,              // Reference to User
  accountId: String,             // Unique account identifier
  accountName: String,           // Account name
  accountType: String,           // checking, savings, credit, investment, loan, other
  accountNumber: String,         // Account number
  routingNumber: String,         // Routing number
  institution: {
    name: String,                // Institution name
    id: String,                  // Institution ID
    logo: String                 // Institution logo URL
  },
  balance: {
    current: Number,             // Current balance
    available: Number,           // Available balance
    limit: Number,               // Credit limit (for credit accounts)
    currency: String             // Currency code (default: USD)
  },
  status: String,                // active, inactive, closed, frozen
  isPrimary: Boolean,            // Is this the primary account
  plaidAccessToken: String,      // Plaid access token
  plaidItemId: String,           // Plaid item ID
  lastSynced: Date,              // Last sync timestamp
  metadata: Mixed,               // Additional metadata
  createdAt: Date,
  updatedAt: Date
}
```

### Payroll Schema

```javascript
{
  userId: ObjectId,              // Reference to User
  employeeId: String,            // Employee ID
  employeeName: {
    firstName: String,
    lastName: String,
    middleName: String
  },
  department: String,            // Department name
  position: String,              // Job position
  payPeriod: {
    startDate: Date,             // Pay period start
    endDate: Date,               // Pay period end
    payDate: Date,               // Payment date
    type: String                 // weekly, bi-weekly, semi-monthly, monthly
  },
  earnings: {
    regularHours: Number,
    overtimeHours: Number,
    hourlyRate: Number,
    regularPay: Number,
    overtimePay: Number,
    bonus: Number,
    commission: Number,
    other: Number,
    grossPay: Number             // Auto-calculated
  },
  deductions: {
    federalTax: Number,
    stateTax: Number,
    socialSecurity: Number,
    medicare: Number,
    healthInsurance: Number,
    retirement401k: Number,
    other: Number,
    totalDeductions: Number      // Auto-calculated
  },
  netPay: Number,                // Auto-calculated (grossPay - totalDeductions)
  paymentMethod: String,         // direct_deposit, check, cash, wire_transfer
  bankAccount: ObjectId,         // Reference to BankAccount
  status: String,                // pending, processed, paid, cancelled, failed
  currency: String,              // Currency code (default: USD)
  notes: String,
  metadata: Mixed,
  createdAt: Date,
  updatedAt: Date,
  processedAt: Date,
  paidAt: Date
}
```

---

## Examples

### Example 1: Create a Bank Account and Link to Payroll

```javascript
// Step 1: Create a bank account
const createAccountResponse = await fetch('/api/financial/banking/accounts', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer YOUR_JWT_TOKEN',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    accountName: "Employee Payroll Account",
    accountType: "checking",
    accountNumber: "9876543210",
    routingNumber: "021000021",
    institution: {
      name: "Bank of America",
      id: "ins_456"
    },
    balance: {
      current: 0,
      available: 0,
      currency: "USD"
    },
    isPrimary: false
  })
});

const { account } = await createAccountResponse.json();

// Step 2: Create a payroll entry linked to the bank account
const createPayrollResponse = await fetch('/api/financial/payroll', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer YOUR_JWT_TOKEN',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    employeeId: "EMP002",
    employeeName: {
      firstName: "Jane",
      lastName: "Smith"
    },
    department: "Sales",
    position: "Sales Manager",
    payPeriod: {
      startDate: "2026-02-01",
      endDate: "2026-02-15",
      payDate: "2026-02-20",
      type: "bi-weekly"
    },
    earnings: {
      regularHours: 80,
      hourlyRate: 60,
      regularPay: 4800.00,
      overtimePay: 0,
      bonus: 1000.00,
      commission: 500.00,
      other: 0
    },
    deductions: {
      federalTax: 1260.00,
      stateTax: 378.00,
      socialSecurity: 390.60,
      medicare: 91.35,
      healthInsurance: 200.00,
      retirement401k: 630.00,
      other: 0
    },
    paymentMethod: "direct_deposit",
    bankAccount: account._id
  })
});

const { payroll } = await createPayrollResponse.json();
console.log('Payroll created:', payroll);
```

### Example 2: Process and Pay Payroll

```javascript
// Step 1: Process the payroll
const processResponse = await fetch(`/api/financial/payroll/${payrollId}/process`, {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer YOUR_JWT_TOKEN'
  }
});

const { payroll: processedPayroll } = await processResponse.json();
console.log('Payroll processed:', processedPayroll);

// Step 2: Mark as paid
const paidResponse = await fetch(`/api/financial/payroll/${payrollId}/paid`, {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer YOUR_JWT_TOKEN'
  }
});

const { payroll: paidPayroll } = await paidResponse.json();
console.log('Payroll paid:', paidPayroll);
```

### Example 3: Get Payroll Summary for a Quarter

```javascript
const summaryResponse = await fetch('/api/financial/payroll/summary/report?startDate=2026-01-01&endDate=2026-03-31', {
  method: 'GET',
  headers: {
    'Authorization': 'Bearer YOUR_JWT_TOKEN'
  }
});

const { summary } = await summaryResponse.json();
console.log('Q1 2026 Payroll Summary:', summary);
```

---

## Error Handling

All endpoints return consistent error responses:

```json
{
  "error": "Error message",
  "details": "Detailed error information"
}
```

Common HTTP status codes:
- `200`: Success
- `201`: Created
- `400`: Bad Request (missing required fields)
- `401`: Unauthorized (invalid or missing JWT token)
- `404`: Not Found
- `500`: Internal Server Error

---

## Notes

1. **Authentication**: All endpoints require a valid JWT token in the Authorization header.
2. **Auto-calculations**: Gross pay, total deductions, and net pay are automatically calculated when creating or updating payroll entries.
3. **Bank Account Sync**: Use the sync endpoint to update account balances from Plaid.
4. **Payroll Status Flow**: pending → processed → paid
5. **Currency**: Default currency is USD, but can be customized per account/payroll.

---

## Support

For issues or questions, please refer to the main API documentation or contact the development team.
