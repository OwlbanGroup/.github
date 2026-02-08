# OSCAR-BROOME Revenue Dashboard — API Documentation v2.0.0

Comprehensive API documentation for the OSCAR-BROOME Revenue Dashboard application.

## 📋 Table of Contents

- [Authentication](#authentication)
- [AI Services](#ai-services)
- [Financial Data](#financial-data)
- [Portfolio Management](#portfolio-management)
- [Financial Alerts](#financial-alerts)
- [Market News](#market-news)
- [NVIDIA Cloud Services](#nvidia-cloud-services)
- [System Endpoints](#system-endpoints)
- [Error Handling](#error-handling)
- [Rate Limiting](#rate-limiting)
- [API Versioning](#api-versioning)

## 🔐 Authentication

All protected endpoints require JWT authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

### Register User
```http
POST /api/auth/register
Content-Type: application/json

{
  "username": "string",
  "password": "string"
}
```

**Response:**
```json
{
  "success": true,
  "message": "User registered successfully",
  "user": {
    "id": "user_id",
    "username": "username"
  }
}
```

### Login User
```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "string",
  "password": "string"
}
```

**Response:**
```json
{
  "success": true,
  "token": "jwt_token_here",
  "user": {
    "id": "user_id",
    "username": "username",
    "role": "user"
  }
}
```

## 🤖 AI Services

### Text Generation (Hugging Face)
```http
POST /api/ai/text-generation
Authorization: Bearer <token>
Content-Type: application/json

{
  "prompt": "Write a story about AI"
}
```

**Response:**
```json
{
  "output": "Generated text here..."
}
```

### Image Generation (Stable Diffusion)
```http
POST /api/ai/image-generation
Authorization: Bearer <token>
Content-Type: application/json

{
  "prompt": "A futuristic city"
}
```

**Response:** Binary PNG image data

### Code Completion
```http
POST /api/ai/code-completion
Authorization: Bearer <token>
Content-Type: application/json

{
  "code": "def hello_world():"
}
```

**Response:**
```json
{
  "output": "    print('Hello, World!')"
}
```

### Sentiment Analysis
```http
POST /api/ai/sentiment-analysis
Authorization: Bearer <token>
Content-Type: application/json

{
  "text": "I love this product!"
}
```

**Response:**
```json
{
  "sentiment": [
    { "label": "POSITIVE", "score": 0.9998 }
  ]
}
```

### OpenAI Chat (GPT-4)
```http
POST /api/ai/openai-chat
Authorization: Bearer <token>
Content-Type: application/json

{
  "messages": [
    { "role": "user", "content": "Hello, how are you?" }
  ],
  "model": "gpt-4",
  "temperature": 0.7
}
```

**Response:**
```json
{
  "response": "Hello! I'm doing well, thank you for asking."
}
```

### OpenAI Image Generation (DALL-E 3)
```http
POST /api/ai/openai-image
Authorization: Bearer <token>
Content-Type: application/json

{
  "prompt": "A cat wearing a hat",
  "size": "1024x1024",
  "quality": "standard",
  "style": "vivid"
}
```

**Response:**
```json
{
  "imageUrl": "https://image.url",
  "revisedPrompt": "A cat wearing a stylish hat"
}
```

### Google Cloud Vertex AI
```http
POST /api/ai/google-vertex
Authorization: Bearer <token>
Content-Type: application/json

{
  "prompt": "Explain quantum computing"
}
```

**Response:**
```json
{
  "output": "Quantum computing is..."
}
```

### Azure OpenAI
```http
POST /api/ai/azure-openai-chat
Authorization: Bearer <token>
Content-Type: application/json

{
  "messages": [
    { "role": "user", "content": "Write a haiku about coding" }
  ],
  "temperature": 0.7
}
```

**Response:**
```json
{
  "response": "Code flows like water..."
}
```

### AWS SageMaker
```http
POST /api/ai/aws-sagemaker
Authorization: Bearer <token>
Content-Type: application/json

{
  "endpointName": "your-endpoint",
  "inputData": { "text": "Classify this text" }
}
```

**Response:**
```json
{
  "output": "Classification result"
}
```

### RAG Query
```http
POST /api/ai/rag-query
Authorization: Bearer <token>
Content-Type: application/json

{
  "query": "Tell me about JPMorgan"
}
```

**Response:**
```json
{
  "response": "JPMorgan Chase is a leading global financial services firm...",
  "sources": ["JPMorgan Chase is a leading global financial services firm with assets of $3.7 trillion."],
  "sourceCount": 1
}
```

### Fine-Tuning
```http
POST /api/ai/fine-tune
Authorization: Bearer <token>
Content-Type: application/json

{
  "trainingData": [{"input": "...", "output": "..."}],
  "modelType": "gpt-4"
}
```

**Response:**
```json
{
  "jobId": "ft-1234567890",
  "status": "training",
  "estimatedCompletion": "2 hours",
  "message": "Fine-tuning gpt-4 model with 1 examples"
}
```

## 💰 Financial Data

### Stock Quote
```http
GET /api/financial/stock/:symbol?source=auto
Authorization: Bearer <token>
```

**Response:**
```json
{
  "symbol": "AAPL",
  "price": {
    "current": 175.50,
    "open": 174.00,
    "high": 176.20,
    "low": 173.80,
    "previousClose": 174.50,
    "change": 1.00,
    "changePercent": 0.57
  },
  "volume": 45000000,
  "lastUpdated": "2026-02-08T00:00:00.000Z",
  "source": "alphaVantage"
}
```

### Financial Metrics
```http
GET /api/financial/metrics/:symbol
Authorization: Bearer <token>
```

**Response:**
```json
{
  "symbol": "AAPL",
  "metrics": {
    "revenue": 394328000000,
    "grossProfit": 170782000000,
    "netIncome": 99803000000,
    "totalAssets": 352583000000,
    "returnOnEquity": 160.09,
    "returnOnAssets": 28.31,
    "eps": 6.42,
    "freeCashFlow": 111443000000
  },
  "period": "annual",
  "source": "alphaVantage"
}
```

### Banking Transactions (Plaid)
```http
GET /api/financial/banking/transactions?accessToken=xxx&startDate=2024-01-01&endDate=2024-12-31
Authorization: Bearer <token>
```

### Plaid Link Token
```http
POST /api/financial/banking/link-token
Authorization: Bearer <token>
Content-Type: application/json

{
  "userId": "user_123"
}
```

### Plaid Token Exchange
```http
POST /api/financial/banking/exchange-token
Authorization: Bearer <token>
Content-Type: application/json

{
  "publicToken": "public-sandbox-xxx"
}
```

### Operations KPIs
```http
GET /api/operations
```

**Response:**
```json
{
  "labels": ["AAPL", "MSFT", "GOOGL", "AMZN"],
  "data": [85, 78, 92, 88],
  "operations": [...],
  "summary": {
    "totalSymbols": 4,
    "gainers": 3,
    "losers": 1,
    "totalVolume": 180000000,
    "totalMarketCap": 10000000000000
  }
}
```

### Banking Metrics
```http
GET /api/banking
```

**Response:**
```json
{
  "labels": ["JPM", "BAC", "WFC", "C"],
  "data": [128000, 95000, 82000, 75000],
  "bankingSector": [...],
  "sectorAverages": {...},
  "summary": {...}
}
```

### Revenue & Profits Analytics
```http
GET /api/profits
```

**Response:**
```json
{
  "metrics": {
    "totalRevenue": 1500000000000,
    "netProfit": 350000000000,
    "profitMargin": 23.3,
    "roi": 35.2,
    "revenueChange": 8.5,
    "profitChange": 12.3,
    "marginChange": 1.2,
    "roiChange": 2.8
  },
  "charts": {
    "labels": ["AAPL", "MSFT", "GOOGL", "AMZN", "META"],
    "revenue": [...],
    "profit": [...]
  },
  "breakdown": {
    "byRegion": [
      { "region": "North America", "revenue": 675000000000 }
    ],
    "byProduct": [
      { "product": "Cloud Services", "revenue": 525000000000 }
    ]
  },
  "companies": [...],
  "sectorTotals": {...},
  "sectorAverages": {...},
  "summary": {...}
}
```

### Financial Provider Status
```http
GET /api/financial/status
Authorization: Bearer <token>
```

## 📁 Portfolio Management (NEW in v2.0.0)

### List Portfolios
```http
GET /api/financial/portfolio
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "portfolios": [
    {
      "_id": "portfolio_id",
      "name": "Tech Growth",
      "description": "Technology sector growth portfolio",
      "holdings": [
        {
          "symbol": "AAPL",
          "shares": 100,
          "averageCost": 150.00,
          "currentPrice": 175.50,
          "marketValue": 17550.00,
          "unrealizedGainLoss": 2550.00,
          "weight": 35.5
        }
      ],
      "totalValue": 49450.00,
      "totalCost": 42000.00,
      "totalGainLoss": 7450.00,
      "totalGainLossPercent": 17.74,
      "cashPosition": 5000.00,
      "benchmark": { "symbol": "SPY", "name": "S&P 500 ETF" }
    }
  ],
  "count": 1
}
```

### Create Portfolio
```http
POST /api/financial/portfolio
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Tech Growth",
  "description": "Technology sector growth portfolio",
  "holdings": [
    { "symbol": "AAPL", "shares": 100, "averageCost": 150.00 },
    { "symbol": "MSFT", "shares": 50, "averageCost": 350.00 }
  ],
  "cashPosition": 5000.00,
  "benchmark": { "symbol": "SPY", "name": "S&P 500 ETF" }
}
```

**Response:**
```json
{
  "success": true,
  "portfolio": { ... }
}
```

### Update Portfolio
```http
PUT /api/financial/portfolio/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Updated Portfolio Name",
  "cashPosition": 10000.00
}
```

### Delete Portfolio
```http
DELETE /api/financial/portfolio/:id
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "message": "Portfolio deleted successfully"
}
```

## 🔔 Financial Alerts (NEW in v2.0.0)

### List Alerts
```http
GET /api/financial/alerts?active=true
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "alerts": [
    {
      "_id": "alert_id",
      "type": "price",
      "symbol": "AAPL",
      "condition": {
        "operator": "greater_than",
        "value": 200,
        "field": "price"
      },
      "message": "AAPL reached target price",
      "isActive": true,
      "createdAt": "2026-02-08T00:00:00.000Z"
    }
  ],
  "count": 1
}
```

### Create Alert
```http
POST /api/financial/alerts
Authorization: Bearer <token>
Content-Type: application/json

{
  "type": "price",
  "symbol": "AAPL",
  "condition": {
    "operator": "greater_than",
    "value": 200,
    "field": "price"
  },
  "message": "AAPL reached target price"
}
```

**Alert Types:** `price`, `volume`, `news`, `earnings`, `dividend`, `rating_change`, `portfolio`

**Operators:** `greater_than`, `less_than`, `equal_to`, `crosses_above`, `crosses_below`

### Delete Alert
```http
DELETE /api/financial/alerts/:id
Authorization: Bearer <token>
```

## 📰 Market News (NEW in v2.0.0)

### Get Market News
```http
GET /api/financial/news?symbols=AAPL,MSFT&category=technology&limit=20&offset=0
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "news": [
    {
      "title": "Tech Stocks Rally on AI Optimism",
      "summary": "Major tech companies see gains...",
      "source": "Reuters",
      "publishedAt": "2026-02-08T00:00:00.000Z",
      "symbols": ["AAPL", "MSFT"],
      "categories": ["technology"],
      "sentiment": { "score": 0.8, "label": "positive" },
      "importance": "high"
    }
  ],
  "pagination": {
    "total": 50,
    "limit": 20,
    "offset": 0,
    "hasMore": true
  }
}
```

## 🎮 NVIDIA Cloud Services

### List Available Models
```http
GET /api/nvidia/models
Authorization: Bearer <token>
```

### Run Inference
```http
POST /api/nvidia/inference
Authorization: Bearer <token>
Content-Type: application/json

{
  "model": "nvidia/llama-3.1-nemotron-70b-instruct",
  "input": "Explain quantum computing",
  "parameters": {
    "maxTokens": 100,
    "temperature": 0.7
  }
}
```

### List Cloud Instances
```http
GET /api/nvidia/instances
Authorization: Bearer <token>
```

### Deploy Model
```http
POST /api/nvidia/deploy
Authorization: Bearer <token>
Content-Type: application/json

{
  "modelId": "nvidia/llama-3.1-nemotron-70b-instruct",
  "instanceType": "dgx-a100",
  "name": "my-deployment"
}
```

### Organization Info
```http
GET /api/nvidia/org
Authorization: Bearer <token>
```

## 🔧 System Endpoints

### Health Check
```http
GET /health
GET /health?detailed=true
```

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2026-02-08T00:00:00.000Z",
  "uptime": 3600,
  "version": "2.0.0",
  "environment": "production",
  "services": {
    "mongodb": "connected",
    "redis": "connected"
  }
}
```

### API Status
```http
GET /api/public/status
```

### API Version Info
```http
GET /api/version
```

**Response:**
```json
{
  "version": "2.0.0",
  "apiVersions": ["1.0.0", "1.1.0", "2.0.0"],
  "defaultVersion": "2.0.0",
  "changelog": { ... }
}
```

### Prometheus Metrics
```http
GET /metrics
```

### GPU Metrics (Public)
```http
GET /api/gpu
GET /api/public/gpu
```

### Financial Provider Status (Public)
```http
GET /api/public/financial/status
```

## ❌ Error Handling

All errors follow a consistent format:

```json
{
  "success": false,
  "error": {
    "message": "Description of the error",
    "statusCode": 400,
    "timestamp": "2026-02-08T00:00:00.000Z"
  }
}
```

### Common Status Codes

| Code | Description |
|------|-------------|
| 200  | Success |
| 201  | Created |
| 400  | Bad Request / Validation Error |
| 401  | Unauthorized (missing token) |
| 403  | Forbidden (invalid token) |
| 404  | Not Found |
| 408  | Request Timeout |
| 409  | Conflict (duplicate) |
| 429  | Too Many Requests |
| 500  | Internal Server Error |
| 502  | External Service Error |
| 503  | Service Unavailable |

## 🚦 Rate Limiting

- **Window:** 15 minutes (configurable via `RATE_LIMIT_WINDOW_MS`)
- **Max Requests:** 100 per window (configurable via `RATE_LIMIT_MAX_REQUESTS`)
- **Headers:** Standard rate limit headers (`RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`)

## 📌 API Versioning

Set the API version via header or query parameter:

```
X-API-Version: 2.0.0
```

or

```
GET /api/endpoint?version=2.0.0
```

### Supported Versions

| Version | Status | Features |
|---------|--------|----------|
| 1.0.0   | Supported | Basic auth, financial data, AI integration, GPU metrics |
| 1.1.0   | Supported | WebSocket real-time, advanced analytics, multi-AI platforms |
| 2.0.0   | **Current** | Portfolio management, alerts, news, enhanced revenue analytics, CORS, compression |

### Request ID Tracking

Every response includes an `X-Request-ID` header for tracing. You can also send your own:

```
X-Request-ID: my-custom-request-id
```

---

**OSCAR-BROOME Revenue Dashboard v2.0.0** — Built with enterprise-grade security, multi-cloud AI integration, and comprehensive financial analytics.
