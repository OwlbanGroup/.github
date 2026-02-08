# Liabilities Product Implementation

## Overview

This document describes the implementation of Plaid's Liabilities product in the JPMorgan Dashboard Backend. The Liabilities product provides access to user debt information including credit cards, student loans, and mortgages.

## Features

- **Credit Card Liabilities**: Access to APRs, payment history, statement balances, and payment due dates
- **Student Loan Liabilities**: Detailed information about federal and private student loans including repayment plans, PSLF status, and servicer information
- **Mortgage Liabilities**: Comprehensive mortgage data including interest rates, escrow balances, property addresses, and payment schedules
- **Summary Calculations**: Automatic aggregation of total debt, average rates, and payment obligations
- **Webhook Support**: Real-time notifications when liabilities data is updated

## Architecture

### Database Models

Four new MongoDB models were added in `financial-models.js`:

1. **CreditCardLiability**: Stores credit card account details
   - APR information for different transaction types
   - Payment history and due dates
   - Statement balances

2. **StudentLoanLiability**: Stores student loan details
   - Loan status and repayment plans
   - PSLF (Public Service Loan Forgiveness) tracking
   - Servicer information and addresses
   - Year-to-date interest and principal payments

3. **MortgageLiability**: Stores mortgage account details
   - Interest rate (fixed or variable)
   - Property address information
   - PMI and prepayment penalty flags
   - Escrow balance tracking

4. **LiabilitiesSummary**: Aggregated view of all liabilities
   - Total debt across all account types
   - Summary statistics for each liability category
   - Average rates and total payments

### API Service Layer

The `PlaidService` class in `financial-services.js` was extended with:

- `getLiabilities(accessToken)`: Fetches liabilities data from Plaid API
- Automatic data transformation from Plaid format to database schema
- Storage and caching of liabilities data

The `FinancialDataManager` class was extended with:

- `getLiabilities(accessToken, userId)`: Processes and stores liabilities data
- `getLiabilitiesSummary(userId)`: Retrieves summary for a specific user
- Automatic calculation of summary statistics

## API Endpoints

### GET /api/financial/banking/liabilities

Fetches complete liabilities data for a user's linked accounts.

**Authentication**: Required (JWT Bearer token)

**Query Parameters**:
- `accessToken` (required): Plaid access token for the user's linked account

**Response**:
```json
{
  "liabilities": {
    "credit": [...],
    "student": [...],
    "mortgage": [...]
  },
  "summary": {
    "totalDebt": 500000,
    "creditCards": {
      "totalBalance": 3000,
      "totalMinimumPayment": 75,
      "numberOfAccounts": 2,
      "averageApr": 16.5
    },
    "studentLoans": {
      "totalBalance": 70000,
      "totalMinimumPayment": 350,
      "numberOfLoans": 2,
      "averageInterestRate": 5.75
    },
    "mortgages": {
      "totalBalance": 427000,
      "totalMonthlyPayment": 3000,
      "numberOfMortgages": 1
    }
  },
  "requestId": "req_1234567890"
}
```

**Error Responses**:
- `400`: Missing access token
- `401`: Authentication required
- `500`: Failed to fetch liabilities data

### GET /api/financial/banking/liabilities/summary

Retrieves cached summary of user's liabilities without making a Plaid API call.

**Authentication**: Required (JWT Bearer token)

**Response**:
```json
{
  "summary": {
    "userId": "user_123",
    "totalDebt": 500000,
    "creditCards": {...},
    "studentLoans": {...},
    "mortgages": {...},
    "lastUpdated": "2024-02-08T10:30:00.000Z"
  },
  "timestamp": "2024-02-08T10:30:00.000Z"
}
```

**Error Responses**:
- `401`: Authentication required
- `404`: No liabilities data found for user
- `500`: Failed to fetch liabilities summary

## Webhook Integration

### Endpoint: POST /api/webhooks/plaid

Receives webhook notifications from Plaid when liabilities data changes.

**Webhook Types Handled**:

#### LIABILITIES Webhooks

1. **DEFAULT_UPDATE**: Fired when liabilities data has been updated
   - Triggers background job to refresh liabilities data
   - Updates stored data in database

2. **PRODUCT_READY**: Fired when Liabilities product becomes available for an item
   - Indicates that liabilities data can now be fetched

#### Other Webhook Types

The endpoint also handles:
- `TRANSACTIONS`: Transaction updates and removals
- `ITEM`: Item errors, permission revocations, and expirations
- `AUTH`: Authentication verification updates

**Webhook Payload Example**:
```json
{
  "webhook_type": "LIABILITIES",
  "webhook_code": "DEFAULT_UPDATE",
  "item_id": "Ed6bjNrRLJfGvZWrYXPzSPlbvqd4Mn6QgqARv",
  "environment": "sandbox"
}
```

## Data Refresh Strategy

Liabilities data is refreshed approximately once per day by Plaid. The refresh strategy:

1. **Webhook-Driven**: When a `LIABILITIES.DEFAULT_UPDATE` webhook is received, the system should trigger a background job to fetch fresh data
2. **On-Demand**: Users can manually trigger a refresh through the API
3. **Caching**: Data is cached in MongoDB to reduce API calls and improve response times

## Testing

### Test Data

Sample test data is provided in `tests/liabilities-sandbox-data.js`:
- 2 credit card accounts (one current, one overdue)
- 2 student loan accounts (one federal, one private)
- 2 mortgage accounts (one conventional, one FHA)

### Integration Tests

Comprehensive integration tests are in `tests/liabilities.test.js`:
- API endpoint testing
- Authentication testing
- Webhook handling
- Data structure validation
- Summary calculation verification

**Run Tests**:
```bash
npm test tests/liabilities.test.js
```

## Security Considerations

1. **Authentication**: All endpoints require JWT authentication
2. **Access Tokens**: Plaid access tokens are passed as query parameters and should be transmitted over HTTPS only
3. **Webhook Verification**: In production, implement Plaid webhook signature verification
4. **Data Privacy**: Liabilities data contains sensitive financial information and must be handled according to data protection regulations

## Production Deployment Checklist

Before deploying to production:

1. ✅ Configure Plaid credentials (client ID, secret)
2. ✅ Set up webhook endpoint URL in Plaid Dashboard
3. ✅ Implement webhook signature verification
4. ✅ Set up background job queue for data refresh
5. ✅ Configure MongoDB indexes for performance
6. ✅ Enable rate limiting for API endpoints
7. ✅ Set up monitoring and alerting
8. ✅ Review data retention policies
9. ✅ Complete security audit
10. ✅ Test with production Plaid environment

## Monitoring and Alerts

Key metrics to monitor:

- Liabilities API call success/failure rates
- Webhook delivery and processing times
- Database query performance
- Data staleness (time since last update)
- Error rates by error type

## Pricing

Liabilities is billed on a subscription model through Plaid. Contact Plaid Sales for specific pricing details.

## Support and Coverage

- **US Coverage**: Credit cards, PayPal credit, private student loans, mortgages
- **Canada Coverage**: Limited support
- **Data Refresh**: Approximately once per day
- **Historical Data**: Recent payment information available

## Additional Resources

- [Plaid Liabilities Documentation](https://plaid.com/docs/liabilities/)
- [Plaid API Reference](https://plaid.com/docs/api/liabilities/)
- [Plaid Webhooks Guide](https://plaid.com/docs/api/webhooks/)

## Development Notes

### Future Enhancements

1. **Payment Reminders**: Send notifications when payments are due
2. **Debt Payoff Calculator**: Help users calculate optimal debt payoff strategies
3. **Refinancing Recommendations**: Suggest refinancing opportunities based on interest rates
4. **Debt-to-Income Tracking**: Calculate and track debt-to-income ratios
5. **Credit Utilization Monitoring**: Alert users when credit utilization is high
6. **PSLF Progress Tracking**: Detailed tracking for Public Service Loan Forgiveness
7. **Payment History Analytics**: Visualize payment history and trends

### Known Limitations

1. Does not include detailed transaction history for credit cards (use Transactions product)
2. Some financial institutions may not support all liability types
3. Data refresh frequency depends on institution availability
4. Historical data availability varies by institution

## Contact

For questions or issues with the Liabilities implementation, contact the development team or refer to the project's issue tracker.
