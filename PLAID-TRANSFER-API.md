# Plaid Transfer API Integration

This document describes the Plaid Transfer API endpoints implemented in the application for reading transfers, transfer events, and sweeps.

## Table of Contents

- [Authentication](#authentication)
- [Base URL](#base-url)
- [Endpoints](#endpoints)
  - [Get Transfer](#get-transfer)
  - [List Transfers](#list-transfers)
  - [List Transfer Events](#list-transfer-events)
  - [Sync Transfer Events](#sync-transfer-events)
  - [Get Sweep](#get-sweep)
  - [List Sweeps](#list-sweeps)
- [Webhooks](#webhooks)
- [Error Handling](#error-handling)

## Authentication

All endpoints require JWT authentication. Include your JWT token in the `Authorization` header:

```
Authorization: Bearer <your-jwt-token>
```

## Base URL

All endpoints are prefixed with `/api/financial`

## Endpoints

### Get Transfer

Retrieve information about a specific transfer.

**Endpoint:** `GET /api/financial/transfer/:transferId`

**Parameters:**
- `transferId` (path parameter) - Plaid's unique identifier for a transfer
- `authorizationId` (query parameter, optional) - Plaid's unique identifier for a transfer authorization

**Example Request:**
```bash
curl -X GET "http://localhost:3000/api/financial/transfer/460cbe92-2dcc-8eae-5ad6-b37d0ec90fd9" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response:**
```json
{
  "transfer": {
    "id": "460cbe92-2dcc-8eae-5ad6-b37d0ec90fd9",
    "authorization_id": "c9f90aa1-2949-c799-e2b6-ea05c89bb586",
    "account_id": "3gE5gnRzNyfXpBK5wEEKcymJ5albGVUqg77gr",
    "funding_account_id": "8945fedc-e703-463d-86b1-dc0607b55460",
    "type": "credit",
    "amount": "12.34",
    "description": "Payment description",
    "status": "pending",
    "network": "ach",
    "ach_class": "ppd",
    "created": "2020-08-06T17:27:15Z",
    "user": {
      "legal_name": "Anne Charleston",
      "email_address": "acharleston@email.com",
      "phone_number": "510-555-0128"
    }
  },
  "request_id": "saKrIBuEB9qJZno"
}
```

### List Transfers

Retrieve a paginated list of transfers with optional filters.

**Endpoint:** `GET /api/financial/transfers`

**Query Parameters:**
- `startDate` - Start datetime in RFC 3339 format (e.g., `2019-12-06T22:35:49Z`)
- `endDate` - End datetime in RFC 3339 format
- `count` - Maximum number of transfers (default: 25, max: 25)
- `offset` - Number of transfers to skip (default: 0)
- `originatorClientId` - Filter by originator client ID
- `fundingAccountId` - Filter by funding account ID

**Example Request:**
```bash
curl -X GET "http://localhost:3000/api/financial/transfers?startDate=2019-12-06T22:35:49Z&endDate=2019-12-12T22:35:49Z&count=10" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response:**
```json
{
  "transfers": [
    {
      "id": "460cbe92-2dcc-8eae-5ad6-b37d0ec90fd9",
      "authorization_id": "c9f90aa1-2949-c799-e2b6-ea05c89bb586",
      "account_id": "3gE5gnRzNyfXpBK5wEEKcymJ5albGVUqg77gr",
      "type": "credit",
      "amount": "12.34",
      "status": "pending",
      "network": "ach",
      "created": "2019-12-09T17:27:15Z"
    }
  ],
  "request_id": "saKrIBuEB9qJZno"
}
```

### List Transfer Events

Retrieve transfer events based on filter criteria.

**Endpoint:** `GET /api/financial/transfer/events`

**Query Parameters:**
- `startDate` - Start datetime in RFC 3339 format
- `endDate` - End datetime in RFC 3339 format
- `transferId` - Filter by transfer ID
- `accountId` - Filter by account ID
- `transferType` - Filter by transfer type (`debit` or `credit`)
- `eventTypes` - JSON array of event types to filter by (e.g., `["pending","posted"]`)
- `sweepId` - Filter by sweep ID
- `count` - Maximum number of events (default: 25, max: 25)
- `offset` - Number of events to skip (default: 0)
- `originatorClientId` - Filter by originator client ID
- `fundingAccountId` - Filter by funding account ID

**Event Types:**
- `pending` - Transfer created and pending
- `cancelled` - Transfer cancelled
- `failed` - Transfer failed
- `posted` - Transfer submitted to payment network
- `settled` - Transfer completed by payment network
- `funds_available` - Funds released from hold (ACH debits only)
- `returned` - Transfer returned
- `swept` - Transfer swept to/from sweep account
- `swept_settled` - Credits available or debits deducted
- `return_swept` - Funds returned to sweep account
- Sweep events: `sweep.pending`, `sweep.posted`, `sweep.settled`, `sweep.returned`, `sweep.failed`, `sweep.funds_available`
- Refund events: `refund.pending`, `refund.cancelled`, `refund.failed`, `refund.posted`, `refund.settled`, `refund.returned`, `refund.swept`, `refund.return_swept`

**Example Request:**
```bash
curl -X GET "http://localhost:3000/api/financial/transfer/events?transferId=460cbe92-2dcc-8eae-5ad6-b37d0ec90fd9&eventTypes=[%22pending%22,%22posted%22]" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response:**
```json
{
  "transfer_events": [
    {
      "event_id": 1,
      "timestamp": "2019-12-09T17:27:15Z",
      "event_type": "posted",
      "account_id": "3gE5gnRzNyfXpBK5wEEKcymJ5albGVUqg77gr",
      "transfer_id": "460cbe92-2dcc-8eae-5ad6-b37d0ec90fd9",
      "transfer_type": "credit",
      "transfer_amount": "12.34",
      "failure_reason": null
    }
  ],
  "has_more": false,
  "request_id": "mdqfuVxeoza6mhu"
}
```

### Sync Transfer Events

Request up to the next 500 transfer events after a specific event ID. Use this endpoint to guarantee you have seen all transfer events.

**Endpoint:** `POST /api/financial/transfer/events/sync`

**Request Body:**
```json
{
  "afterId": 0,
  "count": 100
}
```

**Parameters:**
- `afterId` (required) - The latest (largest) event_id fetched, or 0 for initial sync
- `count` - Maximum number of events to return (default: 100, max: 500)

**Example Request:**
```bash
curl -X POST "http://localhost:3000/api/financial/transfer/events/sync" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "afterId": 0,
    "count": 100
  }'
```

**Response:**
```json
{
  "transfer_events": [
    {
      "event_id": 1,
      "timestamp": "2019-12-09T17:27:15Z",
      "event_type": "pending",
      "account_id": "3gE5gnRzNyfXpBK5wEEKcymJ5albGVUqg77gr",
      "transfer_id": "460cbe92-2dcc-8eae-5ad6-b37d0ec90fd9",
      "transfer_type": "credit",
      "transfer_amount": "12.34"
    }
  ],
  "has_more": true,
  "request_id": "mdqfuVxeoza6mhu"
}
```

### Get Sweep

Retrieve information about a specific sweep.

**Endpoint:** `GET /api/financial/sweep/:sweepId`

**Parameters:**
- `sweepId` (path parameter) - Plaid's unique identifier for the sweep (UUID or 8-character hex)

**Example Request:**
```bash
curl -X GET "http://localhost:3000/api/financial/sweep/8c2fda9a-aa2f-4735-a00f-f4e0d2d2faee" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response:**
```json
{
  "sweep": {
    "id": "8c2fda9a-aa2f-4735-a00f-f4e0d2d2faee",
    "funding_account_id": "8945fedc-e703-463d-86b1-dc0607b55460",
    "ledger_id": "563db5f8-4c95-4e17-8c3e-cb988fb9cf1a",
    "created": "2020-08-06T17:27:15Z",
    "amount": "12.34",
    "iso_currency_code": "USD",
    "settled": "2020-08-07",
    "status": "settled",
    "trigger": "manual",
    "network_trace_id": "123456789012345"
  },
  "request_id": "saKrIBuEB9qJZno"
}
```

### List Sweeps

Retrieve a list of sweeps matching the given filters.

**Endpoint:** `GET /api/financial/sweeps`

**Query Parameters:**
- `startDate` - Start datetime in RFC 3339 format
- `endDate` - End datetime in RFC 3339 format
- `count` - Maximum number of sweeps (default: 25, max: 25)
- `offset` - Number of sweeps to skip (default: 0)
- `amount` - Filter by amount
- `status` - Filter by status (`pending`, `posted`, `settled`, `funds_available`, `returned`, `failed`)
- `originatorClientId` - Filter by originator client ID
- `fundingAccountId` - Filter by funding account ID
- `transferId` - Filter by transfer ID
- `trigger` - Filter by trigger type (`manual`, `incoming`, `balance_threshold`, `automatic_aggregate`)

**Example Request:**
```bash
curl -X GET "http://localhost:3000/api/financial/sweeps?status=settled&count=10" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response:**
```json
{
  "sweeps": [
    {
      "id": "d5394a4d-0b04-4a02-9f4a-7ca5c0f52f9d",
      "funding_account_id": "8945fedc-e703-463d-86b1-dc0607b55460",
      "ledger_id": "563db5f8-4c95-4e17-8c3e-cb988fb9cf1a",
      "created": "2019-12-09T17:27:15Z",
      "amount": "-12.34",
      "iso_currency_code": "USD",
      "settled": "2019-12-10",
      "status": "settled"
    }
  ],
  "request_id": "saKrIBuEB9qJZno"
}
```

## Webhooks

The application includes a webhook endpoint to receive notifications from Plaid when new transfer events are available.

**Endpoint:** `POST /api/webhooks/plaid/transfer`

**Webhook Types:**
- `TRANSFER_EVENTS_UPDATE` - Fired when new transfer events are available

When this webhook is received, your application should call the `/transfer/event/sync` endpoint to fetch the new events.

**Example Webhook Payload:**
```json
{
  "webhook_type": "TRANSFER",
  "webhook_code": "TRANSFER_EVENTS_UPDATE",
  "environment": "sandbox"
}
```

**Note:** Multiple transfer events within a single minute may trigger only one webhook instance.

## Error Handling

All endpoints return consistent error responses:

```json
{
  "error": "Error description",
  "message": "Detailed error message",
  "plaidError": "PLAID_ERROR_CODE"
}
```

Common HTTP status codes:
- `400` - Bad Request (invalid parameters)
- `401` - Unauthorized (missing or invalid JWT token)
- `404` - Not Found (transfer/sweep not found)
- `500` - Internal Server Error (Plaid API error or server error)

## Transfer Statuses

Understanding transfer status flow:

1. **pending** - Transfer created
2. **posted** - Submitted to payment network
3. **settled** - Completed by payment network (terminal state for credits)
4. **funds_available** - Funds available in ledger (terminal state for debits)
5. **cancelled** - Cancelled by client (terminal state)
6. **failed** - Transfer failed (terminal state)
7. **returned** - Transfer returned (terminal state)

## Sweep Statuses

Understanding sweep status flow:

1. **pending** - Sweep created
2. **posted** - Sweep posted
3. **settled** - Sweep settled (terminal state for credits)
4. **funds_available** - Funds available in ledger (terminal state for deposits)
5. **returned** - Sweep returned (terminal state)
6. **failed** - Sweep failed (terminal state)

## Additional Notes

- All datetime values are in RFC 3339 format (e.g., `2019-12-06T22:35:49Z`)
- Event IDs are sequential unsigned 64-bit integers
- The sync endpoint should be used to poll for new events regularly
- Webhook notifications indicate when new events are available, triggering a sync call
- Transfer and sweep IDs are UUIDs
- Maximum page size is 25 for list endpoints
- Use the offset parameter for pagination through results
