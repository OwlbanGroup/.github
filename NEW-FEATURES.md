# New Features Documentation

## AI Chevron Portal - Credits, Billing, Support & Workflows

This document describes the new features added to the AI Dashboard application, transforming it into a comprehensive AI platform with credit management, billing, support, and workflow capabilities.

---

## 📋 Table of Contents

1. [Overview](#overview)
2. [Credits System](#credits-system)
3. [Usage & Billing](#usage--billing)
4. [Support Portal](#support-portal)
5. [Workflow Editor](#workflow-editor)
6. [API Endpoints](#api-endpoints)
7. [Setup Instructions](#setup-instructions)
8. [Frontend Interfaces](#frontend-interfaces)

---

## Overview

The AI Dashboard has been enhanced with four major feature areas:

- **IO Credits System**: Purchase and manage credits for AI service usage
- **Usage & Billing**: Track usage, generate invoices, and manage payments
- **Support Portal**: Create and manage support tickets
- **Workflow Editor**: Visual editor for creating AI-powered workflows

All AI endpoints now consume credits, and usage is tracked for billing purposes.

---

## Credits System

### Features

- **Credit Packages**: Multiple pre-defined packages available for purchase
- **Balance Tracking**: Real-time credit balance monitoring
- **Transaction History**: Complete history of credit purchases and usage
- **Automatic Deduction**: Credits are automatically deducted when using AI services

### Credit Packages (Default)

| Package | Credits | Price |
|---------|---------|-------|
| Starter Pack | 1,000 | $10.00 |
| Professional Pack | 5,000 | $45.00 |
| Business Pack | 15,000 | $120.00 |
| Enterprise Pack | 50,000 | $350.00 |
| Ultimate Pack | 100,000 | $600.00 |

### API Endpoints

#### Get Available Packages
```
GET /api/credits/packages
```

#### Get User Balance
```
GET /api/credits/balance
Authorization: Bearer <token>
```

Response:
```json
{
  "balance": 5000,
  "totalPurchased": 10000,
  "totalUsed": 5000,
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

#### Purchase Credits
```
POST /api/credits/purchase
Authorization: Bearer <token>
Content-Type: application/json

{
  "packageId": "package_id_here",
  "paymentMethod": "credit_card"
}
```

#### Get Transaction History
```
GET /api/credits/transactions?limit=50&offset=0&type=purchase
Authorization: Bearer <token>
```

---

## Usage & Billing

### Features

- **Usage Tracking**: Automatic tracking of all AI service usage
- **Invoice Generation**: Generate invoices for specific periods
- **Payment Processing**: Pay invoices through the system
- **Usage Analytics**: Breakdown of usage by service

### Service Credit Costs

| Service | Base Cost (Credits) |
|---------|-------------------|
| Text Generation | 5 |
| Image Generation | 20 |
| Code Completion | 3 |
| Sentiment Analysis | 2 |
| OpenAI Chat | 10 |
| OpenAI Image | 25 |
| Google Vertex AI | 15 |
| Azure OpenAI | 10 |
| AWS SageMaker | 15 |
| RAG Query | 12 |
| Fine-tuning | 50 |
| NVIDIA Inference | 20 |

### API Endpoints

#### Get Usage Records
```
GET /api/billing/usage?startDate=2024-01-01&endDate=2024-01-31&service=openai-chat
Authorization: Bearer <token>
```

#### Get Usage Summary
```
GET /api/billing/usage/summary?startDate=2024-01-01&endDate=2024-01-31
Authorization: Bearer <token>
```

Response:
```json
{
  "summary": [
    {
      "_id": "openai-chat",
      "totalCredits": 500,
      "count": 50
    }
  ],
  "total": {
    "credits": 1500,
    "services": 5
  }
}
```

#### Get Invoices
```
GET /api/billing/invoices?status=pending
Authorization: Bearer <token>
```

#### Generate Invoice
```
POST /api/billing/invoices/generate
Authorization: Bearer <token>
Content-Type: application/json

{
  "startDate": "2024-01-01",
  "endDate": "2024-01-31"
}
```

#### Pay Invoice
```
POST /api/billing/invoices/:id/pay
Authorization: Bearer <token>
Content-Type: application/json

{
  "paymentMethodId": "payment_method_id"
}
```

#### Get Billing Overview
```
GET /api/billing/overview
Authorization: Bearer <token>
```

---

## Support Portal

### Features

- **Ticket Management**: Create and track support tickets
- **Categories**: Organize tickets by category (billing, technical, account, etc.)
- **Priority Levels**: Set priority levels (low, medium, high, urgent)
- **Status Tracking**: Track ticket status through lifecycle
- **Messaging**: Add messages to tickets for ongoing communication

### Ticket Lifecycle

1. **Open**: Ticket created, awaiting response
2. **In Progress**: Staff member working on ticket
3. **Waiting for Customer**: Awaiting customer response
4. **Resolved**: Issue resolved
5. **Closed**: Ticket closed

### API Endpoints

#### Create Ticket
```
POST /api/support/tickets
Authorization: Bearer <token>
Content-Type: application/json

{
  "subject": "Cannot access API",
  "category": "technical",
  "priority": "high",
  "description": "Detailed description of the issue..."
}
```

Response:
```json
{
  "success": true,
  "message": "Support ticket created successfully",
  "ticket": {
    "_id": "ticket_id",
    "ticketNumber": "TKT-ABC123-XYZ",
    "subject": "Cannot access API",
    "status": "open"
  }
}
```

#### Get User Tickets
```
GET /api/support/tickets?status=open&category=technical
Authorization: Bearer <token>
```

#### Get Specific Ticket
```
GET /api/support/tickets/:id
Authorization: Bearer <token>
```

#### Add Message to Ticket
```
POST /api/support/tickets/:id/messages
Authorization: Bearer <token>
Content-Type: application/json

{
  "message": "Additional information..."
}
```

#### Update Ticket Status
```
PATCH /api/support/tickets/:id/status
Authorization: Bearer <token>
Content-Type: application/json

{
  "status": "resolved"
}
```

#### Close Ticket
```
POST /api/support/tickets/:id/close
Authorization: Bearer <token>
```

---

## Workflow Editor

### Features

- **Visual Editor**: Drag-and-drop interface for building workflows
- **Node Types**: Multiple node types for different operations
  - Input/Output nodes
  - AI Model nodes
  - API Call nodes
  - Transform nodes
  - Filter nodes
  - Condition nodes
  - Loop nodes
  - Merge nodes

- **Execution**: Run workflows manually or on schedule
- **Version Control**: Track workflow versions
- **Execution History**: View past executions and results

### API Endpoints

#### Create Workflow
```
POST /api/workflows
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "My AI Workflow",
  "description": "Process data with AI",
  "category": "ai",
  "nodes": [...],
  "edges": [...],
  "tags": ["ai", "automation"]
}
```

#### Get User Workflows
```
GET /api/workflows?status=active&category=ai
Authorization: Bearer <token>
```

#### Get Specific Workflow
```
GET /api/workflows/:id
Authorization: Bearer <token>
```

#### Update Workflow
```
PUT /api/workflows/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Updated Workflow Name",
  "nodes": [...]
}
```

#### Delete Workflow
```
DELETE /api/workflows/:id
Authorization: Bearer <token>
```

#### Execute Workflow
```
POST /api/workflows/:id/execute
Authorization: Bearer <token>
Content-Type: application/json

{
  "input": {
    "data": "Input data for workflow"
  },
  "variables": {
    "var1": "value1"
  }
}
```

Response:
```json
{
  "success": true,
  "message": "Workflow execution started",
  "executionId": "execution_id",
  "status": "running"
}
```

#### Get Execution Status
```
GET /api/workflows/:id/executions/:executionId
Authorization: Bearer <token>
```

#### Get Execution History
```
GET /api/workflows/:id/executions?limit=20
Authorization: Bearer <token>
```

---

## API Endpoints

### Complete Endpoint List

#### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user

#### Credits
- `GET /api/credits/packages` - Get credit packages
- `GET /api/credits/balance` - Get user balance
- `GET /api/credits/transactions` - Get transaction history
- `POST /api/credits/purchase` - Purchase credits
- `POST /api/credits/bonus` - Grant bonus credits (admin)

#### Billing
- `GET /api/billing/usage` - Get usage records
- `GET /api/billing/usage/summary` - Get usage summary
- `GET /api/billing/invoices` - Get invoices
- `GET /api/billing/invoices/:id` - Get specific invoice
- `POST /api/billing/invoices/generate` - Generate invoice
- `POST /api/billing/invoices/:id/pay` - Pay invoice
- `GET /api/billing/payment-methods` - Get payment methods
- `POST /api/billing/payment-methods` - Add payment method
- `DELETE /api/billing/payment-methods/:id` - Remove payment method
- `GET /api/billing/overview` - Get billing overview

#### Support
- `POST /api/support/tickets` - Create ticket
- `GET /api/support/tickets` - Get user tickets
- `GET /api/support/tickets/:id` - Get specific ticket
- `POST /api/support/tickets/:id/messages` - Add message
- `PATCH /api/support/tickets/:id/status` - Update status
- `POST /api/support/tickets/:id/close` - Close ticket

#### Workflows
- `POST /api/workflows` - Create workflow
- `GET /api/workflows` - Get user workflows
- `GET /api/workflows/:id` - Get specific workflow
- `PUT /api/workflows/:id` - Update workflow
- `DELETE /api/workflows/:id` - Delete workflow
- `POST /api/workflows/:id/duplicate` - Duplicate workflow
- `POST /api/workflows/:id/execute` - Execute workflow
- `GET /api/workflows/:id/executions` - Get execution history
- `GET /api/workflows/:id/executions/:executionId` - Get execution status

#### AI Services (Protected with Credits)
All AI endpoints now require authentication and automatically deduct credits:

- `POST /api/ai/text-generation` - 5 credits
- `POST /api/ai/image-generation` - 20 credits
- `POST /api/ai/code-completion` - 3 credits
- `POST /api/ai/sentiment-analysis` - 2 credits
- `POST /api/ai/openai-chat` - 10 credits
- `POST /api/ai/openai-image` - 25 credits
- `POST /api/ai/google-vertex` - 15 credits
- `POST /api/ai/azure-openai-chat` - 10 credits
- `POST /api/ai/aws-sagemaker` - 15 credits
- `POST /api/ai/rag-query` - 12 credits
- `POST /api/ai/fine-tune` - 50 credits

### Error Responses

#### Insufficient Credits
```json
{
  "error": "Insufficient credits",
  "required": 10,
  "available": 5,
  "message": "Please purchase more credits to continue using this service"
}
```

---

## Setup Instructions

### 1. Install Dependencies

All required dependencies are already in `package.json`. No additional installation needed.

### 2. Initialize Credit Packages

Run the setup script to create default credit packages:

```bash
node scripts/setup-credits.js
```

This will create 5 default credit packages in the database.

### 3. Environment Variables

Ensure these environment variables are set in your `.env` file:

```env
MONGODB_URI=mongodb://localhost:27017/dashboard
JWT_SECRET=your_jwt_secret
OPENAI_API_KEY=your_openai_key
HF_API_KEY=your_huggingface_key
```

### 4. Start the Server

```bash
npm start
```

Or for production:

```bash
./start-production.sh
```

### 5. Access the Portal

- Main Dashboard: `http://localhost:3000/`
- AI Chevron Portal: `http://localhost:3000/portal.html`
- Workflow Editor: `http://localhost:3000/workflow-editor.html`

---

## Frontend Interfaces

### 1. AI Chevron Portal (`/portal.html`)

Unified interface for managing:
- Dashboard with key metrics
- Credit purchasing and balance
- Usage and billing information
- Support tickets
- Workflow management
- Model access
- Documentation

### 2. Workflow Editor (`/workflow-editor.html`)

Visual drag-and-drop interface for:
- Creating workflows
- Connecting nodes
- Configuring node properties
- Testing workflows
- Viewing execution history

### 3. Main Dashboard (`/index.html`)

Enhanced with links to:
- AI Chevron Portal
- Workflow Editor

---

## Database Models

### Credit Models

- **CreditBalance**: Tracks user credit balance
- **CreditTransaction**: Records all credit transactions
- **CreditPackage**: Available credit packages for purchase

### Billing Models

- **Invoice**: Generated invoices
- **UsageRecord**: Individual usage records
- **PaymentMethod**: User payment methods

### Support Models

- **SupportTicket**: Support tickets
- **TicketMessage**: Messages within tickets

### Workflow Models

- **Workflow**: Workflow definitions
- **WorkflowExecution**: Execution records

---

## Credit Tracking Middleware

The `creditTracking` middleware automatically:

1. **Checks balance** before AI request
2. **Calculates credits** based on service and parameters
3. **Deducts credits** after successful request
4. **Records usage** for billing
5. **Returns credit info** in API response

Example response with credit info:
```json
{
  "output": "AI generated response",
  "_credits": {
    "used": 10,
    "remaining": 4990
  }
}
```

---

## Notes

- All prices are in USD
- Credits do not expire
- Refunds can be issued through admin endpoints
- Usage is billed monthly by default
- Workflows execute asynchronously
- Credit costs may vary based on parameters (tokens, image size, etc.)

---

## Support

For issues or questions:
1. Create a support ticket through the portal
2. Check the API documentation at `/API.md`
3. Review logs at `pm2 logs ai-dashboard`

---

**Last Updated**: 2024
**Version**: 1.0.0
