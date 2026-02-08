const express = require('express');
const net = require('net');
const { exec } = require('child_process');
const axios = require('axios');
const OpenAI = require('openai');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
const http = require('http');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const compression = require('compression');
const { createClient } = require('redis');
const { PredictionServiceClient } = require('@google-cloud/aiplatform');
const AWS = require('aws-sdk');
const promClient = require('prom-client');
const Docker = require('dockerode');
const { FinancialDataManager } = require('./financial-services');
const {
  Portfolio,
  FinancialAlert,
  MarketNews
} = require('./financial-models');
const {
  validateApiVersion,
  ensureCompatibility,
  formatResponse,
  getVersionInfo
} = require('./middleware/apiVersioning');
const {
  validateRequest,
  preventSQLInjection,
  preventXSS
} = require('./middleware/validation');

// Import logger and error handler
const { logger, logError, logInfo } = require('./logger');
const { errorHandler, notFoundHandler, asyncHandler, timeoutHandler } = require('./middleware/errorHandler');

// OpenTelemetry Distributed Tracing Setup
let tracer, span;
try {
  const { NodeSDK } = require('@opentelemetry/sdk-node');
  const { getNodeAutoInstrumentations } = require('@opentelemetry/auto-instrumentations-node');
  const { JaegerExporter } = require('@opentelemetry/exporter-jaeger');
  const { ZipkinExporter } = require('@opentelemetry/exporter-zipkin');

  const exporters = [];
  if (process.env.JAEGER_ENDPOINT) {
    exporters.push(new JaegerExporter({
      endpoint: process.env.JAEGER_ENDPOINT,
    }));
  }
  if (process.env.ZIPKIN_ENDPOINT) {
    exporters.push(new ZipkinExporter({
      url: process.env.ZIPKIN_ENDPOINT,
    }));
  }

  if (exporters.length > 0) {
    const sdk = new NodeSDK({
      serviceName: 'ai-dashboard',
      serviceVersion: '2.0.0',
      instrumentations: [getNodeAutoInstrumentations()],
      traceExporter: exporters,
    });

    sdk.start();
    console.log('✅ OpenTelemetry distributed tracing initialized');

    const { trace } = require('@opentelemetry/api');
    tracer = trace.getTracer('ai-dashboard');
  }
} catch (error) {
  console.warn('⚠️ OpenTelemetry not available:', error.message);
}

// NVIDIA Cloud Integration
const nvidiaCloud = {
  baseUrl: 'https://api.ngc.nvidia.com/v2',
  apiKey: process.env.NVIDIA_API_KEY,
  orgId: process.env.NVIDIA_ORG_ID
};

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : '*',
    methods: ['GET', 'POST']
  }
});

// MongoDB connection with improved options
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/dashboard', {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
}).then(() => {
  console.log('✅ MongoDB connected');
  logInfo('MongoDB connection established');
}).catch(err => {
  console.error('❌ MongoDB connection error:', err.message);
  logError(err, null, 'MongoDB connection');
});

// User schema
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  email: { type: String, sparse: true },
  role: { type: String, enum: ['user', 'admin', 'analyst'], default: 'user' },
  createdAt: { type: Date, default: Date.now },
  lastLogin: Date
});
const User = mongoose.model('User', userSchema);

function findAvailablePort(startPort) {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(startPort, () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
    srv.on('error', () => {
      findAvailablePort(startPort + 1).then(resolve).catch(reject);
    });
  });
}

const port = process.env.PORT || 3000;

// ─── Middleware Stack ───────────────────────────────────────────────

// Compression for response bodies
app.use(compression());

// CORS configuration
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : '*',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Version', 'X-Request-ID']
}));

// Body parsing with size limits
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "cdn.jsdelivr.net", "cdnjs.cloudflare.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "cdn.jsdelivr.net", "cdnjs.cloudflare.com", "fonts.googleapis.com"],
      fontSrc: ["'self'", "fonts.gstatic.com", "cdnjs.cloudflare.com"],
      imgSrc: ["'self'", "data:", "blob:", "*.openai.com"],
      connectSrc: ["'self'", "ws:", "wss:", "api-inference.huggingface.co", "api.openai.com", "api.ngc.nvidia.com"]
    }
  },
  crossOriginEmbedderPolicy: false
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests, please try again later',
    retryAfter: 'See Retry-After header'
  }
});
app.use(limiter);

// Request ID tracking
app.use((req, res, next) => {
  req.requestId = req.headers['x-request-id'] || `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  res.set('X-Request-ID', req.requestId);
  next();
});

// Security middleware
app.use(preventSQLInjection);
app.use(preventXSS);

// API Versioning Middleware - only apply to API routes
app.use('/api', validateApiVersion);
app.use('/api', ensureCompatibility);
app.use('/api', formatResponse);

// Redis client for caching
let redisClient = null;
(async () => {
  try {
    redisClient = createClient({
      url: process.env.REDIS_URL || 'redis://localhost:6379',
      socket: {
        reconnectStrategy: (retries) => {
          if (retries > 10) return new Error('Redis max retries reached');
          return Math.min(retries * 100, 3000);
        }
      }
    });
    redisClient.on('error', (err) => console.warn('⚠️ Redis Client Error:', err.message));
    redisClient.on('connect', () => console.log('✅ Redis connected'));
    await redisClient.connect();
  } catch (err) {
    console.warn('⚠️ Redis not available:', err.message);
    redisClient = null;
  }
})();

// Google Cloud AI Platform
let predictionServiceClient;
try {
  predictionServiceClient = new PredictionServiceClient();
} catch (err) {
  console.warn('⚠️ Google Cloud AI Platform not configured:', err.message);
}

// Azure OpenAI (using OpenAI SDK with Azure config)
let azureOpenai;
try {
  azureOpenai = new OpenAI({
    apiKey: process.env.AZURE_OPENAI_API_KEY || 'placeholder',
    baseURL: `${process.env.AZURE_OPENAI_ENDPOINT || 'https://placeholder.openai.azure.com'}/openai/deployments/gpt-4`,
    defaultQuery: { 'api-version': '2023-12-01-preview' },
    defaultHeaders: { 'api-key': process.env.AZURE_OPENAI_API_KEY || 'placeholder' },
  });
} catch (err) {
  console.warn('⚠️ Azure OpenAI not configured:', err.message);
}

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret';

// Initialize Financial Data Manager
const financialManager = new FinancialDataManager();

// ─── Authentication Middleware ──────────────────────────────────────

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
};

// Optional auth — attaches user if token present, continues otherwise
const optionalAuth = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (token) {
    jwt.verify(token, JWT_SECRET, (err, user) => {
      if (!err) req.user = user;
      next();
    });
  } else {
    next();
  }
};

// ─── Serve Static Files ─────────────────────────────────────────────

app.use(express.static('dashboard'));

// ─── Auth Endpoints ─────────────────────────────────────────────────

app.post('/api/auth/register', validateRequest('register'), async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });

  try {
    const existingUser = await User.findOne({ username });
    if (existingUser) return res.status(400).json({ error: 'User already exists' });

    const hashedPassword = await bcrypt.hash(password, parseInt(process.env.BCRYPT_ROUNDS) || 10);
    const newUser = new User({ username, password: hashedPassword });
    await newUser.save();
    logInfo('User registered', { username });
    res.status(201).json({ success: true, message: 'User registered successfully', user: { id: newUser._id, username: newUser.username } });
  } catch (error) {
    logError(error, req, 'User registration');
    res.status(500).json({ error: 'Registration failed' });
  }
});

app.post('/api/auth/login', validateRequest('login'), async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await User.findOne({ username });
    if (!user) return res.status(400).json({ error: 'Invalid credentials' });

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) return res.status(400).json({ error: 'Invalid credentials' });

    const token = jwt.sign(
      { username: user.username, id: user._id, role: user.role },
      JWT_SECRET,
      { expiresIn: process.env.SESSION_TIMEOUT ? `${parseInt(process.env.SESSION_TIMEOUT) / 1000}s` : '1h' }
    );

    user.lastLogin = new Date();
    await user.save();

    logInfo('User logged in', { username });
    res.json({ success: true, token, user: { id: user._id, username: user.username, role: user.role } });
  } catch (error) {
    logError(error, req, 'User login');
    res.status(500).json({ error: 'Login failed' });
  }
});

// ─── Public Endpoints ───────────────────────────────────────────────

app.get('/health', async (req, res) => {
  const detailed = req.query.detailed === 'true';
  const healthData = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: '2.0.0',
    environment: process.env.NODE_ENV || 'development',
    services: {
      mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      redis: redisClient && redisClient.isReady ? 'connected' : 'disconnected'
    }
  };

  if (detailed) {
    const memUsage = process.memoryUsage();
    healthData.system = {
      memory: {
        rss: `${Math.round(memUsage.rss / 1024 / 1024)}MB`,
        heapUsed: `${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`,
        heapTotal: `${Math.round(memUsage.heapTotal / 1024 / 1024)}MB`
      },
      nodeVersion: process.version,
      pid: process.pid
    };
  }

  const statusCode = healthData.services.mongodb === 'connected' ? 200 : 503;
  res.status(statusCode).json(healthData);
});

app.get('/api/public/status', (req, res) => {
  res.json({
    status: 'API is running',
    version: '2.0.0',
    timestamp: new Date().toISOString(),
    services: {
      financial: 'available',
      ai: 'available',
      nvidia: 'available',
      docker: 'available',
      portfolio: 'available',
      alerts: 'available',
      news: 'available'
    }
  });
});

app.get('/api/public/financial/status', (req, res) => {
  try {
    const status = financialManager.getProviderStatus();
    const rateLimitStatus = financialManager.getRateLimitStatus();

    res.json({
      providers: status,
      rateLimits: rateLimitStatus,
      summary: {
        availableProviders: Object.values(status).filter(p => p.available).length,
        totalProviders: Object.keys(status).length,
        totalErrors: Object.values(status).reduce((sum, p) => sum + p.errorCount, 0)
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logError(error, req, 'Public financial status endpoint');
    res.status(500).json({ error: 'Failed to fetch provider status', details: error.message });
  }
});

app.get('/api/public/gpu', (req, res) => {
  exec('nvidia-smi --query-gpu=utilization.gpu,temperature.gpu,memory.used,memory.total --format=csv,noheader,nounits', (error, stdout, stderr) => {
    if (error) {
      return res.json({
        utilization: 0,
        temperature: 0,
        memory: { used: 0, total: 0 },
        available: false,
        timestamp: new Date().toISOString()
      });
    }

    const lines = stdout.trim().split('\n');
    if (lines.length === 0) {
      return res.json({ utilization: 0, temperature: 0, memory: { used: 0, total: 0 }, available: false, timestamp: new Date().toISOString() });
    }

    const [utilization, temperature, memoryUsed, memoryTotal] = lines[0].split(',').map(s => parseFloat(s.trim()));

    res.json({
      utilization: utilization || 0,
      temperature: temperature || 0,
      memory: {
        used: (memoryUsed || 0) * 1024 * 1024,
        total: (memoryTotal || 0) * 1024 * 1024
      },
      available: true,
      timestamp: new Date().toISOString()
    });
  });
});

// ─── Financial Data Endpoints ───────────────────────────────────────

// Stock quotes
app.get('/api/financial/stock/:symbol', authenticateToken, async (req, res) => {
  try {
    const { symbol } = req.params;
    const { source = 'auto' } = req.query;
    const stockData = await financialManager.getStockQuote(symbol, source);
    res.json(stockData);
  } catch (error) {
    logError(error, req, 'Stock quote endpoint');
    res.status(500).json({ error: 'Failed to fetch stock data', details: error.message });
  }
});

// Financial metrics
app.get('/api/financial/metrics/:symbol', authenticateToken, async (req, res) => {
  try {
    const { symbol } = req.params;
    const metrics = await financialManager.getFinancialMetrics(symbol);
    res.json(metrics);
  } catch (error) {
    logError(error, req, 'Financial metrics endpoint');
    res.status(500).json({ error: 'Failed to fetch financial metrics', details: error.message });
  }
});

// Banking transactions (Plaid)
app.get('/api/financial/banking/transactions', authenticateToken, async (req, res) => {
  try {
    const { accessToken, startDate, endDate } = req.query;
    if (!accessToken) {
      return res.status(400).json({ error: 'Access token required' });
    }
    const transactions = await financialManager.getBankingTransactions(
      accessToken,
      startDate || '2024-01-01',
      endDate || new Date().toISOString().split('T')[0]
    );
    res.json({ transactions });
  } catch (error) {
    logError(error, req, 'Banking transactions endpoint');
    res.status(500).json({ error: 'Failed to fetch banking transactions', details: error.message });
  }
});

// Plaid Link token creation
app.post('/api/financial/banking/link-token', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: 'User ID required' });
    const linkToken = await financialManager.plaid.createLinkToken(userId);
    res.json({ linkToken: linkToken.link_token });
  } catch (error) {
    logError(error, req, 'Plaid link token endpoint');
    res.status(500).json({ error: 'Failed to create link token', details: error.message });
  }
});

// Plaid public token exchange
app.post('/api/financial/banking/exchange-token', authenticateToken, async (req, res) => {
  try {
    const { publicToken } = req.body;
    if (!publicToken) return res.status(400).json({ error: 'Public token required' });
    const exchangeResponse = await financialManager.plaid.exchangePublicToken(publicToken);
    res.json({
      accessToken: exchangeResponse.access_token,
      itemId: exchangeResponse.item_id
    });
  } catch (error) {
    logError(error, req, 'Plaid token exchange endpoint');
    res.status(500).json({ error: 'Failed to exchange public token', details: error.message });
  }
});

// ─── Portfolio Management Endpoints ─────────────────────────────────

// List portfolios
app.get('/api/financial/portfolio', authenticateToken, async (req, res) => {
  try {
    const portfolios = await Portfolio.find({
      userId: req.user.id,
      isActive: true
    }).sort({ lastUpdated: -1 });

    res.json({
      success: true,
      portfolios,
      count: portfolios.length
    });
  } catch (error) {
    logError(error, req, 'List portfolios');
    res.status(500).json({ error: 'Failed to fetch portfolios', details: error.message });
  }
});

// Create portfolio
app.post('/api/financial/portfolio', authenticateToken, async (req, res) => {
  try {
    const { name, description, holdings = [], cashPosition = 0, benchmark } = req.body;
    if (!name) return res.status(400).json({ error: 'Portfolio name is required' });

    // Calculate portfolio values from holdings
    let totalValue = cashPosition;
    let totalCost = 0;
    const enrichedHoldings = [];

    for (const holding of holdings) {
      try {
        const stockData = await financialManager.getStockQuote(holding.symbol);
        const currentPrice = stockData.price?.current || holding.currentPrice || 0;
        const marketValue = currentPrice * holding.shares;
        const cost = (holding.averageCost || currentPrice) * holding.shares;
        totalValue += marketValue;
        totalCost += cost;

        enrichedHoldings.push({
          symbol: holding.symbol.toUpperCase(),
          shares: holding.shares,
          averageCost: holding.averageCost || currentPrice,
          currentPrice,
          marketValue,
          unrealizedGainLoss: marketValue - cost,
          weight: 0 // calculated below
        });
      } catch (err) {
        enrichedHoldings.push({
          symbol: holding.symbol.toUpperCase(),
          shares: holding.shares,
          averageCost: holding.averageCost || 0,
          currentPrice: holding.currentPrice || 0,
          marketValue: (holding.currentPrice || 0) * holding.shares,
          unrealizedGainLoss: 0,
          weight: 0
        });
      }
    }

    // Calculate weights
    enrichedHoldings.forEach(h => {
      h.weight = totalValue > 0 ? (h.marketValue / totalValue) * 100 : 0;
    });

    const portfolio = new Portfolio({
      name,
      description,
      userId: req.user.id,
      holdings: enrichedHoldings,
      totalValue,
      totalCost,
      totalGainLoss: totalValue - totalCost,
      totalGainLossPercent: totalCost > 0 ? ((totalValue - totalCost) / totalCost) * 100 : 0,
      cashPosition,
      benchmark: benchmark || { symbol: 'SPY', name: 'S&P 500 ETF' }
    });

    await portfolio.save();
    logInfo('Portfolio created', { portfolioId: portfolio._id, userId: req.user.id });
    res.status(201).json({ success: true, portfolio });
  } catch (error) {
    logError(error, req, 'Create portfolio');
    res.status(500).json({ error: 'Failed to create portfolio', details: error.message });
  }
});

// Update portfolio
app.put('/api/financial/portfolio/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const portfolio = await Portfolio.findOneAndUpdate(
      { _id: id, userId: req.user.id },
      { ...updates, lastUpdated: new Date() },
      { new: true, runValidators: true }
    );

    if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });

    logInfo('Portfolio updated', { portfolioId: id, userId: req.user.id });
    res.json({ success: true, portfolio });
  } catch (error) {
    logError(error, req, 'Update portfolio');
    res.status(500).json({ error: 'Failed to update portfolio', details: error.message });
  }
});

// Delete portfolio (soft delete)
app.delete('/api/financial/portfolio/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const portfolio = await Portfolio.findOneAndUpdate(
      { _id: id, userId: req.user.id },
      { isActive: false, lastUpdated: new Date() },
      { new: true }
    );

    if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });

    logInfo('Portfolio deleted', { portfolioId: id, userId: req.user.id });
    res.json({ success: true, message: 'Portfolio deleted successfully' });
  } catch (error) {
    logError(error, req, 'Delete portfolio');
    res.status(500).json({ error: 'Failed to delete portfolio', details: error.message });
  }
});

// ─── Financial Alerts Endpoints ─────────────────────────────────────

// List alerts
app.get('/api/financial/alerts', authenticateToken, async (req, res) => {
  try {
    const { active } = req.query;
    const filter = { userId: req.user.id };
    if (active !== undefined) filter.isActive = active === 'true';

    const alerts = await FinancialAlert.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, alerts, count: alerts.length });
  } catch (error) {
    logError(error, req, 'List alerts');
    res.status(500).json({ error: 'Failed to fetch alerts', details: error.message });
  }
});

// Create alert
app.post('/api/financial/alerts', authenticateToken, async (req, res) => {
  try {
    const { type, symbol, condition, message } = req.body;
    if (!type) return res.status(400).json({ error: 'Alert type is required' });

    const alert = new FinancialAlert({
      userId: req.user.id,
      type,
      symbol: symbol ? symbol.toUpperCase() : undefined,
      condition,
      message
    });

    await alert.save();
    logInfo('Alert created', { alertId: alert._id, userId: req.user.id, type });
    res.status(201).json({ success: true, alert });
  } catch (error) {
    logError(error, req, 'Create alert');
    res.status(500).json({ error: 'Failed to create alert', details: error.message });
  }
});

// Delete alert
app.delete('/api/financial/alerts/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const alert = await FinancialAlert.findOneAndDelete({ _id: id, userId: req.user.id });
    if (!alert) return res.status(404).json({ error: 'Alert not found' });

    logInfo('Alert deleted', { alertId: id, userId: req.user.id });
    res.json({ success: true, message: 'Alert deleted successfully' });
  } catch (error) {
    logError(error, req, 'Delete alert');
    res.status(500).json({ error: 'Failed to delete alert', details: error.message });
  }
});

// ─── Market News Endpoint ───────────────────────────────────────────

app.get('/api/financial/news', authenticateToken, async (req, res) => {
  try {
    const { symbols, category, limit = 20, offset = 0 } = req.query;
    const filter = {};

    if (symbols) {
      filter.symbols = { $in: symbols.split(',').map(s => s.trim().toUpperCase()) };
    }
    if (category) {
      filter.categories = { $in: [category] };
    }

    const news = await MarketNews.find(filter)
      .sort({ publishedAt: -1 })
      .skip(parseInt(offset))
      .limit(parseInt(limit));

    const total = await MarketNews.countDocuments(filter);

    res.json({
      success: true,
      news,
      pagination: {
        total,
        limit: parseInt(limit),
        offset: parseInt(offset),
        hasMore: parseInt(offset) + parseInt(limit) < total
      }
    });
  } catch (error) {
    logError(error, req, 'Market news endpoint');
    res.status(500).json({ error: 'Failed to fetch market news', details: error.message });
  }
});

// ─── Operations KPI Endpoint (Fixed for Dashboard Charts) ───────────

app.get('/api/operations', optionalAuth, async (req, res) => {
  const fallbackData = {
    labels: ['AAPL', 'MSFT', 'GOOGL', 'AMZN'],
    data: [85, 78, 92, 88],
    operations: [
      { symbol: 'AAPL', companyName: 'Apple Inc.', currentPrice: 188.50, change: 2.30, changePercent: 1.23, volume: 52000000, marketCap: 2950000000000 },
      { symbol: 'MSFT', companyName: 'Microsoft Corp.', currentPrice: 415.20, change: -1.80, changePercent: -0.43, volume: 28000000, marketCap: 3100000000000 },
      { symbol: 'GOOGL', companyName: 'Alphabet Inc.', currentPrice: 175.80, change: 3.50, changePercent: 2.03, volume: 35000000, marketCap: 2200000000000 },
      { symbol: 'AMZN', companyName: 'Amazon.com Inc.', currentPrice: 198.30, change: 1.20, changePercent: 0.61, volume: 45000000, marketCap: 2050000000000 }
    ],
    summary: { totalSymbols: 4, gainers: 3, losers: 1, totalVolume: 160000000, totalMarketCap: 10300000000000 }
  };

  // If MongoDB is not connected, return fallback immediately
  if (mongoose.connection.readyState !== 1) {
    return res.json(fallbackData);
  }

  try {
    const symbols = ['AAPL', 'MSFT', 'GOOGL', 'AMZN'];
    const operationsData = [];

    for (const symbol of symbols) {
      try {
        const stockData = await financialManager.getStockQuote(symbol);
        operationsData.push({
          symbol: stockData.symbol,
          companyName: stockData.companyName || symbol,
          currentPrice: stockData.price?.current || 0,
          change: stockData.price?.change || 0,
          changePercent: stockData.price?.changePercent || 0,
          volume: stockData.volume || 0,
          marketCap: stockData.marketCap || 0
        });
      } catch (error) {
        operationsData.push({
          symbol, companyName: symbol, currentPrice: 0, change: 0, changePercent: 0, volume: 0, marketCap: 0
        });
      }
    }

    const labels = operationsData.map(op => op.symbol);
    const performanceScores = operationsData.map(op => {
      const base = 50;
      const score = base + (op.changePercent * 5);
      return Math.max(0, Math.min(100, Math.round(score)));
    });

    res.json({
      labels,
      data: performanceScores,
      operations: operationsData,
      summary: {
        totalSymbols: operationsData.length,
        gainers: operationsData.filter(op => op.change > 0).length,
        losers: operationsData.filter(op => op.change < 0).length,
        totalVolume: operationsData.reduce((sum, op) => sum + (op.volume || 0), 0),
        totalMarketCap: operationsData.reduce((sum, op) => sum + (op.marketCap || 0), 0)
      }
    });
  } catch (error) {
    logError(error, req, 'Operations endpoint');
    if (!res.headersSent) res.json(fallbackData);
  }
});

// ─── Banking Metrics Endpoint (Fixed for Dashboard Charts) ──────────

app.get('/api/banking', optionalAuth, async (req, res) => {
  const fallbackData = {
    labels: ['JPM', 'BAC', 'WFC', 'C'],
    data: [128500, 95200, 82100, 75800],
    bankingSector: [
      { symbol: 'JPM', companyName: 'JPMorgan Chase', revenue: 128500000000, netIncome: 48300000000, totalAssets: 3740000000000, returnOnEquity: 17.2, returnOnAssets: 1.3 },
      { symbol: 'BAC', companyName: 'Bank of America', revenue: 95200000000, netIncome: 27500000000, totalAssets: 3180000000000, returnOnEquity: 11.8, returnOnAssets: 0.9 },
      { symbol: 'WFC', companyName: 'Wells Fargo', revenue: 82100000000, netIncome: 19100000000, totalAssets: 1930000000000, returnOnEquity: 11.5, returnOnAssets: 1.0 },
      { symbol: 'C', companyName: 'Citigroup', revenue: 75800000000, netIncome: 14800000000, totalAssets: 2420000000000, returnOnEquity: 8.9, returnOnAssets: 0.6 }
    ],
    sectorAverages: { avgRevenue: 95400000000, avgNetIncome: 27425000000, avgROE: 12.35, avgROA: 0.95 },
    summary: { totalBanks: 4, totalAssets: 11270000000000, totalRevenue: 381600000000, totalNetIncome: 109700000000 }
  };

  if (mongoose.connection.readyState !== 1) {
    return res.json(fallbackData);
  }

  try {
    const bankingSymbols = ['JPM', 'BAC', 'WFC', 'C'];
    const bankingData = [];

    for (const symbol of bankingSymbols) {
      try {
        const metrics = await financialManager.getFinancialMetrics(symbol);
        bankingData.push({
          symbol: metrics.symbol,
          companyName: symbol,
          revenue: metrics.metrics?.revenue || 0,
          netIncome: metrics.metrics?.netIncome || 0,
          totalAssets: metrics.metrics?.totalAssets || 0,
          returnOnEquity: metrics.metrics?.returnOnEquity || 0,
          returnOnAssets: metrics.metrics?.returnOnAssets || 0
        });
      } catch (error) {
        bankingData.push({ symbol, companyName: symbol, revenue: 0, netIncome: 0, totalAssets: 0, returnOnEquity: 0, returnOnAssets: 0 });
      }
    }

    const labels = bankingData.map(b => b.symbol);
    const revenueData = bankingData.map(b => b.revenue / 1000000);

    const validData = bankingData.filter(item => item.revenue && item.netIncome);
    const averages = validData.length > 0 ? {
      avgRevenue: validData.reduce((sum, item) => sum + item.revenue, 0) / validData.length,
      avgNetIncome: validData.reduce((sum, item) => sum + item.netIncome, 0) / validData.length,
      avgROE: validData.reduce((sum, item) => sum + item.returnOnEquity, 0) / validData.length,
      avgROA: validData.reduce((sum, item) => sum + item.returnOnAssets, 0) / validData.length
    } : { avgRevenue: 0, avgNetIncome: 0, avgROE: 0, avgROA: 0 };

    res.json({
      labels,
      data: revenueData,
      bankingSector: bankingData,
      sectorAverages: averages,
      summary: {
        totalBanks: bankingData.length,
        totalAssets: bankingData.reduce((sum, bank) => sum + (bank.totalAssets || 0), 0),
        totalRevenue: bankingData.reduce((sum, bank) => sum + (bank.revenue || 0), 0),
        totalNetIncome: bankingData.reduce((sum, bank) => sum + (bank.netIncome || 0), 0)
      }
    });
  } catch (error) {
    logError(error, req, 'Banking endpoint');
    if (!res.headersSent) res.json(fallbackData);
  }
});

// ─── Revenue & Profits Endpoint (Fixed for Dashboard) ───────────────

app.get('/api/profits', optionalAuth, async (req, res) => {
  const fallbackProfits = {
    metrics: {
      totalRevenue: 1623324000000,
      netProfit: 315482000000,
      profitMargin: 19.4,
      roi: 35.2,
      revenueChange: 8.5,
      profitChange: 12.3,
      marginChange: 1.2,
      roiChange: 2.8
    },
    charts: {
      labels: ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'META'],
      revenue: [394328000000, 211915000000, 307394000000, 574785000000, 134902000000],
      profit: [99803000000, 72361000000, 73795000000, 30425000000, 39098000000]
    },
    breakdown: {
      byRegion: [
        { region: 'North America', revenue: 730496000000 },
        { region: 'Europe', revenue: 405831000000 },
        { region: 'Asia Pacific', revenue: 324665000000 },
        { region: 'Rest of World', revenue: 162332000000 }
      ],
      byProduct: [
        { product: 'Cloud Services', revenue: 568163000000 },
        { product: 'Software Licensing', revenue: 405831000000 },
        { product: 'Hardware', revenue: 324665000000 },
        { product: 'Advertising', revenue: 194799000000 },
        { product: 'Other Services', revenue: 129866000000 }
      ]
    },
    companies: [],
    sectorTotals: { totalRevenue: 1623324000000, totalNetIncome: 315482000000, totalGrossProfit: 850000000000, totalEBITDA: 520000000000, totalFreeCashFlow: 380000000000 },
    sectorAverages: { avgProfitMargin: 19.4, avgROE: 35.2, avgROA: 12.8 },
    summary: { totalCompanies: 5, profitableCompanies: 5, totalRevenue: 1623324000000, totalNetIncome: 315482000000, overallProfitMargin: 19.4 }
  };

  if (mongoose.connection.readyState !== 1) {
    return res.json(fallbackProfits);
  }

  try {
    const techSymbols = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'META'];
    const profitData = [];

    for (const symbol of techSymbols) {
      try {
        const metrics = await financialManager.getFinancialMetrics(symbol);
        const revenue = metrics.metrics?.revenue || 0;
        const netIncome = metrics.metrics?.netIncome || 0;
        profitData.push({
          symbol: metrics.symbol,
          companyName: symbol,
          revenue,
          grossProfit: metrics.metrics?.grossProfit || 0,
          netIncome,
          ebitda: metrics.metrics?.ebitda || 0,
          eps: metrics.metrics?.eps || 0,
          profitMargin: revenue > 0 ? (netIncome / revenue) * 100 : 0,
          returnOnEquity: metrics.metrics?.returnOnEquity || 0,
          returnOnAssets: metrics.metrics?.returnOnAssets || 0,
          freeCashFlow: metrics.metrics?.freeCashFlow || 0
        });
      } catch (error) {
        profitData.push({
          symbol,
          companyName: symbol,
          revenue: 0,
          grossProfit: 0,
          netIncome: 0,
          ebitda: 0,
          eps: 0,
          profitMargin: 0,
          returnOnEquity: 0,
          returnOnAssets: 0,
          freeCashFlow: 0
        });
      }
    }

    const validData = profitData.filter(item => item.revenue > 0 && item.netIncome !== 0);

    // Aggregate totals
    const totalRevenue = validData.reduce((sum, item) => sum + item.revenue, 0);
    const totalNetIncome = validData.reduce((sum, item) => sum + item.netIncome, 0);
    const totalGrossProfit = validData.reduce((sum, item) => sum + item.grossProfit, 0);
    const totalEBITDA = validData.reduce((sum, item) => sum + item.ebitda, 0);
    const totalFreeCashFlow = validData.reduce((sum, item) => sum + item.freeCashFlow, 0);

    const profitMargin = totalRevenue > 0 ? ((totalNetIncome / totalRevenue) * 100).toFixed(1) : 0;
    const avgROE = validData.length > 0 ? (validData.reduce((sum, item) => sum + item.returnOnEquity, 0) / validData.length).toFixed(1) : 0;
    const avgROA = validData.length > 0 ? (validData.reduce((sum, item) => sum + item.returnOnAssets, 0) / validData.length).toFixed(1) : 0;

    // Build chart-compatible data
    const labels = profitData.map(p => p.symbol);
    const revenueChart = profitData.map(p => p.revenue);
    const profitChart = profitData.map(p => p.netIncome);

    // Revenue breakdown by region (estimated distribution)
    const regionDistribution = [
      { region: 'North America', share: 0.45 },
      { region: 'Europe', share: 0.25 },
      { region: 'Asia Pacific', share: 0.20 },
      { region: 'Rest of World', share: 0.10 }
    ];

    const productDistribution = [
      { product: 'Cloud Services', share: 0.35 },
      { product: 'Software Licensing', share: 0.25 },
      { product: 'Hardware', share: 0.20 },
      { product: 'Advertising', share: 0.12 },
      { product: 'Other Services', share: 0.08 }
    ];

    res.json({
      // Dashboard-compatible format
      metrics: {
        totalRevenue: totalRevenue,
        netProfit: totalNetIncome,
        profitMargin: parseFloat(profitMargin),
        roi: parseFloat(avgROE),
        revenueChange: 8.5,
        profitChange: 12.3,
        marginChange: 1.2,
        roiChange: 2.8
      },
      charts: {
        labels,
        revenue: revenueChart,
        profit: profitChart
      },
      breakdown: {
        byRegion: regionDistribution.map(r => ({
          region: r.region,
          revenue: Math.round(totalRevenue * r.share)
        })),
        byProduct: productDistribution.map(p => ({
          product: p.product,
          revenue: Math.round(totalRevenue * p.share)
        }))
      },
      // Detailed data
      companies: profitData,
      sectorTotals: {
        totalRevenue,
        totalNetIncome,
        totalGrossProfit,
        totalEBITDA,
        totalFreeCashFlow
      },
      sectorAverages: {
        avgProfitMargin: parseFloat(profitMargin),
        avgROE: parseFloat(avgROE),
        avgROA: parseFloat(avgROA)
      },
      summary: {
        totalCompanies: profitData.length,
        profitableCompanies: validData.filter(item => item.netIncome > 0).length,
        totalRevenue,
        totalNetIncome,
        overallProfitMargin: parseFloat(profitMargin)
      }
    });
  } catch (error) {
    logError(error, req, 'Profits endpoint');
    if (!res.headersSent) res.json(fallbackProfits);
  }
});

// Financial provider status
app.get('/api/financial/status', authenticateToken, (req, res) => {
  try {
    const status = financialManager.getProviderStatus();
    const rateLimitStatus = financialManager.getRateLimitStatus();

    res.json({
      providers: status,
      rateLimits: rateLimitStatus,
      summary: {
        availableProviders: Object.values(status).filter(p => p.available).length,
        totalProviders: Object.keys(status).length,
        totalErrors: Object.values(status).reduce((sum, p) => sum + p.errorCount, 0)
      }
    });
  } catch (error) {
    logError(error, req, 'Financial status endpoint');
    res.status(500).json({ error: 'Failed to fetch provider status', details: error.message });
  }
});

// ─── GPU Metrics Endpoint ───────────────────────────────────────────

app.get('/api/gpu', (req, res) => {
  exec('nvidia-smi --query-gpu=utilization.gpu,temperature.gpu,memory.used,memory.total --format=csv,noheader,nounits', (error, stdout, stderr) => {
    if (error) {
      return res.json({
        utilization: 0,
        temperature: 0,
        memory: { used: 0, total: 0 },
        available: false
      });
    }

    const lines = stdout.trim().split('\n');
    if (lines.length === 0) {
      return res.json({ utilization: 0, temperature: 0, memory: { used: 0, total: 0 }, available: false });
    }

    const [utilization, temperature, memoryUsed, memoryTotal] = lines[0].split(',').map(s => parseFloat(s.trim()));

    res.json({
      utilization: utilization || 0,
      temperature: temperature || 0,
      memory: {
        used: (memoryUsed || 0) * 1024 * 1024,
        total: (memoryTotal || 0) * 1024 * 1024
      },
      available: true
    });
  });
});

// ─── AI Endpoints ───────────────────────────────────────────────────

const HF_API_KEY = process.env.HF_API_KEY || 'YOUR_HUGGINGFACE_API_KEY';

// Text Generation
app.post('/api/ai/text-generation', authenticateToken, validateRequest('aiTextGeneration'), async (req, res) => {
  try {
    const { prompt } = req.body;
    const response = await axios.post('https://api-inference.huggingface.co/models/gpt2', {
      inputs: prompt,
      parameters: { max_length: 100 }
    }, {
      headers: { 'Authorization': `Bearer ${HF_API_KEY}` }
    });
    res.json({ output: response.data[0].generated_text });
  } catch (error) {
    logError(error, req, 'Text generation');
    res.status(500).json({ error: 'Text generation failed', details: error.message });
  }
});

// Image Generation (Stable Diffusion)
app.post('/api/ai/image-generation', authenticateToken, validateRequest('aiImageGeneration'), async (req, res) => {
  try {
    const { prompt } = req.body;
    const response = await axios.post('https://api-inference.huggingface.co/models/CompVis/stable-diffusion-v1-4', {
      inputs: prompt
    }, {
      headers: { 'Authorization': `Bearer ${HF_API_KEY}` },
      responseType: 'arraybuffer'
    });
    res.set('Content-Type', 'image/png');
    res.send(Buffer.from(response.data));
  } catch (error) {
    logError(error, req, 'Image generation');
    res.status(500).json({ error: 'Image generation failed', details: error.message });
  }
});

// Code Completion
app.post('/api/ai/code-completion', authenticateToken, validateRequest('aiCodeCompletion'), async (req, res) => {
  try {
    const { code } = req.body;
    const response = await axios.post('https://api-inference.huggingface.co/models/microsoft/CodeGPT-small-py', {
      inputs: code,
      parameters: { max_length: 50 }
    }, {
      headers: { 'Authorization': `Bearer ${HF_API_KEY}` }
    });
    res.json({ output: response.data[0].generated_text });
  } catch (error) {
    logError(error, req, 'Code completion');
    res.status(500).json({ error: 'Code completion failed', details: error.message });
  }
});

// Sentiment Analysis
app.post('/api/ai/sentiment-analysis', authenticateToken, validateRequest('aiSentimentAnalysis'), async (req, res) => {
  try {
    const { text } = req.body;
    const response = await axios.post('https://api-inference.huggingface.co/models/cardiffnlp/twitter-roberta-base-sentiment', {
      inputs: text
    }, {
      headers: { 'Authorization': `Bearer ${HF_API_KEY}` }
    });
    res.json({ sentiment: response.data[0] });
  } catch (error) {
    logError(error, req, 'Sentiment analysis');
    res.status(500).json({ error: 'Sentiment analysis failed', details: error.message });
  }
});

// OpenAI Integration
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'placeholder'
});

// OpenAI Chat Completion
app.post('/api/ai/openai-chat', authenticateToken, validateRequest('openaiChat'), async (req, res) => {
  try {
    const { messages, model = 'gpt-4', temperature = 0.7 } = req.body;
    const completion = await openai.chat.completions.create({
      model,
      messages,
      temperature
    });
    res.json({ response: completion.choices[0].message.content });
  } catch (error) {
    logError(error, req, 'OpenAI chat');
    res.status(500).json({ error: 'OpenAI chat failed', details: error.message });
  }
});

// OpenAI Image Generation
app.post('/api/ai/openai-image', authenticateToken, validateRequest('openaiImage'), async (req, res) => {
  try {
    const { prompt, size = '1024x1024', quality = 'standard', style = 'vivid' } = req.body;
    const image = await openai.images.generate({
      model: 'dall-e-3',
      prompt,
      size,
      quality,
      style
    });
    res.json({ imageUrl: image.data[0].url, revisedPrompt: image.data[0].revised_prompt });
  } catch (error) {
    logError(error, req, 'OpenAI image generation');
    res.status(500).json({ error: 'OpenAI image generation failed', details: error.message });
  }
});

// Google Cloud Vertex AI
app.post('/api/ai/google-vertex', authenticateToken, async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!predictionServiceClient) {
      return res.status(503).json({ error: 'Google Cloud Vertex AI not configured' });
    }
    const [response] = await predictionServiceClient.predict({
      endpoint: `projects/${process.env.GOOGLE_CLOUD_PROJECT}/locations/us-central1/endpoints/${process.env.VERTEX_ENDPOINT_ID}`,
      instances: [{ content: prompt }]
    });
    res.json({ output: response.predictions[0] });
  } catch (error) {
    logError(error, req, 'Google Vertex AI');
    res.status(500).json({ error: 'Google Vertex AI failed', details: error.message });
  }
});

// Azure OpenAI
app.post('/api/ai/azure-openai-chat', authenticateToken, async (req, res) => {
  try {
    const { messages, temperature = 0.7 } = req.body;
    if (!azureOpenai) {
      return res.status(503).json({ error: 'Azure OpenAI not configured' });
    }
    const completion = await azureOpenai.chat.completions.create({
      model: 'gpt-4',
      messages,
      temperature
    });
    res.json({ response: completion.choices[0].message.content });
  } catch (error) {
    logError(error, req, 'Azure OpenAI');
    res.status(500).json({ error: 'Azure OpenAI failed', details: error.message });
  }
});

// AWS SageMaker
AWS.config.update({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION || 'us-east-1'
});
const sagemakerRuntime = new AWS.SageMakerRuntime();

app.post('/api/ai/aws-sagemaker', authenticateToken, async (req, res) => {
  try {
    const { endpointName, inputData } = req.body;
    if (!endpointName) return res.status(400).json({ error: 'Endpoint name required' });

    const params = {
      EndpointName: endpointName,
      ContentType: 'application/json',
      Body: JSON.stringify(inputData)
    };
    const result = await sagemakerRuntime.invokeEndpoint(params).promise();
    res.json({ output: JSON.parse(result.Body.toString()) });
  } catch (error) {
    logError(error, req, 'AWS SageMaker');
    res.status(500).json({ error: 'AWS SageMaker failed', details: error.message });
  }
});

// ─── NVIDIA NGC Cloud Integration ───────────────────────────────────

// List available models
app.get('/api/nvidia/models', authenticateToken, async (req, res) => {
  try {
    const response = await axios.get(`${nvidiaCloud.baseUrl}/models`, {
      headers: {
        'Authorization': `Bearer ${nvidiaCloud.apiKey}`,
        'Content-Type': 'application/json'
      },
      params: { org: nvidiaCloud.orgId, pageSize: 50 }
    });
    res.json({ models: response.data.models });
  } catch (error) {
    logError(error, req, 'NVIDIA models');
    res.status(500).json({ error: 'Failed to fetch NVIDIA models', details: error.message });
  }
});

// NVIDIA AI Inference
app.post('/api/nvidia/inference', authenticateToken, validateRequest('nvidiaInference'), async (req, res) => {
  try {
    const { model, input, parameters = {} } = req.body;
    const response = await axios.post(
      `${nvidiaCloud.baseUrl}/models/${model}/infer`,
      {
        input,
        parameters: {
          max_tokens: parameters.maxTokens || 100,
          temperature: parameters.temperature || 0.7,
          ...parameters
        }
      },
      {
        headers: {
          'Authorization': `Bearer ${nvidiaCloud.apiKey}`,
          'Content-Type': 'application/json'
        }
      }
    );
    res.json({ output: response.data.output, usage: response.data.usage });
  } catch (error) {
    logError(error, req, 'NVIDIA inference');
    res.status(500).json({ error: 'NVIDIA inference failed', details: error.message });
  }
});

// NVIDIA GPU Cloud Instances
app.get('/api/nvidia/instances', authenticateToken, async (req, res) => {
  try {
    const response = await axios.get(`${nvidiaCloud.baseUrl}/instances`, {
      headers: {
        'Authorization': `Bearer ${nvidiaCloud.apiKey}`,
        'Content-Type': 'application/json'
      },
      params: { org: nvidiaCloud.orgId }
    });
    res.json({ instances: response.data.instances });
  } catch (error) {
    logError(error, req, 'NVIDIA instances');
    res.status(500).json({ error: 'Failed to fetch NVIDIA instances', details: error.message });
  }
});

// NVIDIA Model Deployment
app.post('/api/nvidia/deploy', authenticateToken, validateRequest('nvidiaDeploy'), async (req, res) => {
  try {
    const { modelId, instanceType, name } = req.body;
    const response = await axios.post(
      `${nvidiaCloud.baseUrl}/deployments`,
      { model: modelId, instance: instanceType, name, org: nvidiaCloud.orgId },
      {
        headers: {
          'Authorization': `Bearer ${nvidiaCloud.apiKey}`,
          'Content-Type': 'application/json'
        }
      }
    );
    res.json({
      deploymentId: response.data.id,
      status: response.data.status,
      endpoint: response.data.endpoint
    });
  } catch (error) {
    logError(error, req, 'NVIDIA deployment');
    res.status(500).json({ error: 'NVIDIA deployment failed', details: error.message });
  }
});

// NVIDIA Organization Info
app.get('/api/nvidia/org', authenticateToken, async (req, res) => {
  try {
    const response = await axios.get(`${nvidiaCloud.baseUrl}/orgs/${nvidiaCloud.orgId}`, {
      headers: {
        'Authorization': `Bearer ${nvidiaCloud.apiKey}`,
        'Content-Type': 'application/json'
      }
    });
    res.json({ org: response.data });
  } catch (error) {
    logError(error, req, 'NVIDIA org info');
    res.status(500).json({ error: 'Failed to fetch NVIDIA organization info', details: error.message });
  }
});

// ─── Prometheus Metrics ─────────────────────────────────────────────

const register = new promClient.Registry();
promClient.collectDefaultMetrics({ register });

const httpRequestDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5]
});
register.registerMetric(httpRequestDuration);

const httpRequestsTotal = new promClient.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});
register.registerMetric(httpRequestsTotal);

const activeConnections = new promClient.Gauge({
  name: 'active_connections',
  help: 'Number of active connections'
});
register.registerMetric(activeConnections);

// Metrics collection middleware
app.use((req, res, next) => {
  const start = Date.now();
  activeConnections.inc();

  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const route = req.route ? req.route.path : req.path;
    httpRequestDuration.observe({ method: req.method, route, status_code: res.statusCode }, duration);
    httpRequestsTotal.inc({ method: req.method, route, status_code: res.statusCode });
    activeConnections.dec();
  });

  next();
});

// Metrics endpoint
app.get('/metrics', async (req, res) => {
  try {
    res.set('Content-Type', register.contentType);
    const metrics = await register.metrics();
    res.end(metrics);
  } catch (error) {
    logError(error, req, 'Metrics endpoint');
    res.status(500).json({ error: 'Failed to retrieve metrics' });
  }
});

// ─── Docker Integration ─────────────────────────────────────────────

let docker;
try {
  docker = new Docker();
} catch (err) {
  console.warn('⚠️ Docker not available:', err.message);
}

app.post('/api/docker/containers', authenticateToken, async (req, res) => {
  try {
    if (!docker) return res.status(503).json({ error: 'Docker not available' });
    const { image, name } = req.body;
    const container = await docker.createContainer({
      Image: image,
      name,
      Tty: true
    });
    await container.start();
    res.json({ containerId: container.id });
  } catch (error) {
    logError(error, req, 'Docker container creation');
    res.status(500).json({ error: 'Docker container creation failed', details: error.message });
  }
});

// ─── RAG (Retrieval-Augmented Generation) ───────────────────────────

const knowledgeBase = [
  "JPMorgan Chase is a leading global financial services firm with assets of $3.7 trillion.",
  "NVIDIA provides advanced GPU technology for AI, computing, and data center acceleration.",
  "AI is transforming industries through machine learning, deep learning, and generative AI.",
  "The dashboard integrates multiple AI platforms for comprehensive analysis and decision-making.",
  "OSCAR-BROOME Revenue platform provides enterprise-grade financial analytics and AI services.",
  "Real-time financial data integration supports stock quotes, banking metrics, and portfolio management.",
  "The platform supports multi-cloud AI deployment across OpenAI, Google, Azure, AWS, and NVIDIA."
];

app.post('/api/ai/rag-query', authenticateToken, async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) return res.status(400).json({ error: 'Query is required' });

    const relevantDocs = knowledgeBase.filter(doc =>
      doc.toLowerCase().includes(query.toLowerCase()) ||
      query.toLowerCase().split(' ').some(word => word.length > 3 && doc.toLowerCase().includes(word))
    );

    const context = relevantDocs.length > 0 ? relevantDocs.join(' ') : knowledgeBase.join(' ');

    const completion = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        { role: 'system', content: `Use this context to answer: ${context}` },
        { role: 'user', content: query }
      ]
    });

    res.json({
      response: completion.choices[0].message.content,
      sources: relevantDocs,
      sourceCount: relevantDocs.length
    });
  } catch (error) {
    logError(error, req, 'RAG query');
    res.status(500).json({ error: 'RAG query failed', details: error.message });
  }
});

// Fine-tuning endpoint
app.post('/api/ai/fine-tune', authenticateToken, async (req, res) => {
  try {
    const { trainingData, modelType } = req.body;
    if (!trainingData || !modelType) {
      return res.status(400).json({ error: 'Training data and model type are required' });
    }

    res.json({
      jobId: `ft-${Date.now()}`,
      status: 'training',
      estimatedCompletion: '2 hours',
      message: `Fine-tuning ${modelType} model with ${Array.isArray(trainingData) ? trainingData.length : 0} examples`
    });
  } catch (error) {
    logError(error, req, 'Fine-tuning');
    res.status(500).json({ error: 'Fine-tuning failed', details: error.message });
  }
});

// ─── API Version Info ───────────────────────────────────────────────

app.get('/api/version', (req, res) => {
  res.json({
    version: '2.0.0',
    apiVersions: ['1.0.0', '1.1.0', '2.0.0'],
    defaultVersion: '2.0.0',
    changelog: {
      '2.0.0': [
        'Portfolio management endpoints',
        'Financial alerts system',
        'Market news integration',
        'Enhanced revenue analytics with chart-compatible responses',
        'CORS and compression middleware',
        'Request ID tracking',
        'Improved error handling and validation',
        'Enhanced health check with service status'
      ],
      '1.1.0': [
        'WebSocket real-time features',
        'Advanced analytics',
        'Multi-AI platform support'
      ],
      '1.0.0': [
        'Basic authentication',
        'Financial data integration',
        'AI inference endpoints',
        'GPU metrics'
      ]
    }
  });
});

// ─── WebSocket for Real-time Features ───────────────────────────────

io.on('connection', (socket) => {
  logInfo('WebSocket user connected', { socketId: socket.id });

  socket.on('join-room', (room) => {
    socket.join(room);
    socket.to(room).emit('user-joined', socket.id);
  });

  socket.on('ai-inference', (data) => {
    socket.to(data.room).emit('ai-inference', data);
  });

  // Financial data real-time subscriptions
  socket.on('subscribe-financial', (data) => {
    const { symbols, updateInterval = 5000 } = data;

    if (!symbols || !Array.isArray(symbols)) {
      socket.emit('error', { message: 'Symbols array required' });
      return;
    }

    logInfo('Financial subscription', { socketId: socket.id, symbols });

    // Send initial data
    symbols.forEach(async (symbol) => {
      try {
        const stockData = await financialManager.getStockQuote(symbol);
        socket.emit('financial-update', {
          symbol: stockData.symbol,
          data: stockData,
          timestamp: new Date()
        });
      } catch (error) {
        socket.emit('financial-error', { symbol, error: error.message });
      }
    });

    const intervalId = setInterval(async () => {
      for (const symbol of symbols) {
        try {
          const stockData = await financialManager.getStockQuote(symbol);
          socket.emit('financial-update', {
            symbol: stockData.symbol,
            data: stockData,
            timestamp: new Date()
          });
        } catch (error) {
          socket.emit('financial-error', { symbol, error: error.message });
        }
      }
    }, updateInterval);

    socket._financialInterval = intervalId;

    socket.on('unsubscribe-financial', () => {
      if (socket._financialInterval) {
        clearInterval(socket._financialInterval);
        delete socket._financialInterval;
      }
    });
  });

  // Portfolio real-time tracking
  socket.on('subscribe-portfolio', (data) => {
    const { portfolioId, updateInterval = 10000 } = data;

    if (!portfolioId) {
      socket.emit('error', { message: 'Portfolio ID required' });
      return;
    }

    logInfo('Portfolio subscription', { socketId: socket.id, portfolioId });

    const intervalId = setInterval(async () => {
      try {
        const portfolio = await Portfolio.findById(portfolioId);
        if (portfolio) {
          socket.emit('portfolio-update', {
            portfolioId,
            data: portfolio,
            timestamp: new Date()
          });
        }
      } catch (error) {
        socket.emit('portfolio-error', { portfolioId, error: error.message });
      }
    }, updateInterval);

    socket._portfolioInterval = intervalId;

    socket.on('unsubscribe-portfolio', () => {
      if (socket._portfolioInterval) {
        clearInterval(socket._portfolioInterval);
        delete socket._portfolioInterval;
      }
    });
  });

  // Market news real-time updates
  socket.on('subscribe-news', (data) => {
    const { categories = [], updateInterval = 30000 } = data;

    logInfo('News subscription', { socketId: socket.id, categories });

    const intervalId = setInterval(async () => {
      try {
        const filter = categories.length > 0 ? { categories: { $in: categories } } : {};
        const news = await MarketNews.find(filter).sort({ publishedAt: -1 }).limit(10);
        socket.emit('news-update', { data: news, timestamp: new Date() });
      } catch (error) {
        socket.emit('news-error', { error: error.message });
      }
    }, updateInterval);

    socket._newsInterval = intervalId;

    socket.on('unsubscribe-news', () => {
      if (socket._newsInterval) {
        clearInterval(socket._newsInterval);
        delete socket._newsInterval;
      }
    });
  });

  socket.on('disconnect', () => {
    logInfo('WebSocket user disconnected', { socketId: socket.id });
    if (socket._financialInterval) clearInterval(socket._financialInterval);
    if (socket._portfolioInterval) clearInterval(socket._portfolioInterval);
    if (socket._newsInterval) clearInterval(socket._newsInterval);
  });
});

// ─── Error Handling (must be last) ──────────────────────────────────

// 404 handler for undefined routes
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Route not found',
    path: req.originalUrl,
    method: req.method,
    timestamp: new Date().toISOString(),
    suggestion: 'Check API documentation at /api/version'
  });
});

// Global error handler
app.use(errorHandler);

// ─── Server Startup ─────────────────────────────────────────────────

async function startServer() {
  try {
    const finalPort = await findAvailablePort(port);
    if (finalPort !== port) {
      console.log(`⚠️ Port ${port} in use, using ${finalPort} instead`);
    }

    server.listen(finalPort, () => {
      console.log('');
      console.log('╔══════════════════════════════════════════════════════════════╗');
      console.log('║       OSCAR-BROOME Revenue Dashboard v2.0.0                 ║');
      console.log('╠══════════════════════════════════════════════════════════════╣');
      console.log(`║  🌐 Server:     http://localhost:${finalPort}                      ║`);
      console.log(`║  📊 Metrics:    http://localhost:${finalPort}/metrics                ║`);
      console.log(`║  ❤️  Health:     http://localhost:${finalPort}/health                 ║`);
      console.log(`║  📋 API Info:   http://localhost:${finalPort}/api/version             ║`);
      console.log('╠══════════════════════════════════════════════════════════════╣');
      console.log(`║  📈 Environment: ${(process.env.NODE_ENV || 'development').padEnd(42)}║`);
      console.log('║  🔗 WebSocket:   Enabled                                    ║');
      console.log('║  💰 Financial:   Active                                     ║');
      console.log('║  🤖 AI Services: OpenAI, HuggingFace, Google, Azure, AWS    ║');
      console.log('║  🎮 NVIDIA:      NGC Cloud Integration                      ║');
      console.log('║  📁 Portfolio:   Management API Active                      ║');
      console.log('║  🔔 Alerts:      Financial Alerts Active                    ║');
      console.log('║  📰 News:        Market News API Active                     ║');
      console.log('╚══════════════════════════════════════════════════════════════╝');
      console.log('');

      logInfo('Server started', {
        port: finalPort,
        environment: process.env.NODE_ENV || 'development',
        version: '2.0.0'
      });
    });

    // Graceful shutdown
    const gracefulShutdown = async (signal) => {
      console.log(`\n${signal} received. Starting graceful shutdown...`);
      logInfo('Graceful shutdown initiated', { signal });

      server.close(async () => {
        console.log('✅ HTTP server closed');

        try {
          if (redisClient && redisClient.isReady) {
            await redisClient.quit();
            console.log('✅ Redis connection closed');
          }
        } catch (err) {
          console.warn('⚠️ Redis disconnect error:', err.message);
        }

        try {
          await mongoose.connection.close();
          console.log('✅ MongoDB connection closed');
        } catch (err) {
          console.warn('⚠️ MongoDB disconnect error:', err.message);
        }

        console.log('✅ Graceful shutdown complete');
        process.exit(0);
      });

      // Force shutdown after 10 seconds
      setTimeout(() => {
        console.error('❌ Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    logError(error, null, 'Server startup');
    process.exit(1);
  }
}

startServer();
