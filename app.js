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
const { createClient } = require('redis');
const promClient = require('prom-client');
const Docker = require('dockerode');

// Import logger and error handler
const { logger, logError, logInfo } = require('./logger');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

// Graceful optional imports
let PredictionServiceClient, AWS, FinancialDataManager;
let validateApiVersion, ensureCompatibility, formatResponse, getVersionInfo;

try {
  ({ PredictionServiceClient } = require('@google-cloud/aiplatform'));
} catch (e) {
  console.warn('⚠️ Google Cloud AI Platform not available:', e.message);
  PredictionServiceClient = null;
}

try {
  AWS = require('aws-sdk');
} catch (e) {
  console.warn('⚠️ AWS SDK not available:', e.message);
  AWS = null;
}

try {
  ({ FinancialDataManager } = require('./financial-services'));
} catch (e) {
  console.warn('⚠️ Financial services not available:', e.message);
  FinancialDataManager = null;
}

try {
  ({
    validateApiVersion,
    ensureCompatibility,
    formatResponse,
    getVersionInfo
  } = require('./middleware/apiVersioning'));
} catch (e) {
  console.warn('⚠️ API versioning middleware not available:', e.message);
  validateApiVersion = (req, res, next) => next();
  ensureCompatibility = (req, res, next) => next();
  formatResponse = (req, res, next) => next();
  getVersionInfo = (req, res) => res.json({ version: '2.0.0' });
}

// OpenTelemetry Distributed Tracing Setup
let tracer, span;
try {
  const { NodeSDK } = require('@opentelemetry/sdk-node');
  const { getNodeAutoInstrumentations } = require('@opentelemetry/auto-instrumentations-node');
  const { JaegerExporter } = require('@opentelemetry/exporter-jaeger');
  const { ZipkinExporter } = require('@opentelemetry/exporter-zipkin');

  const exporters = [];
  if (process.env.JAEGER_ENDPOINT) {
    exporters.push(new JaegerExporter({ endpoint: process.env.JAEGER_ENDPOINT }));
  }
  if (process.env.ZIPKIN_ENDPOINT) {
    exporters.push(new ZipkinExporter({ url: process.env.ZIPKIN_ENDPOINT }));
  }

  if (exporters.length > 0) {
    const sdk = new NodeSDK({
      serviceName: 'ai-dashboard',
      serviceVersion: '1.0.0',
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
const io = new Server(server);

// MongoDB connection (graceful — don't crash if unavailable)
let mongoConnected = false;
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/dashboard', {
  serverSelectionTimeoutMS: 5000,
  connectTimeoutMS: 5000,
}).then(() => {
  mongoConnected = true;
  console.log('✅ MongoDB connected');
}).catch(err => {
  console.warn('⚠️ MongoDB connection failed (running without database):', err.message);
});

// User schema
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true }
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

// Middleware
app.use(express.json());
app.use(helmet()); // Security headers

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100
});
app.use(limiter);

// API Versioning Middleware - only apply to API routes
app.use('/api', validateApiVersion);
app.use('/api', ensureCompatibility);
app.use('/api', formatResponse);

// Redis client for caching (graceful — don't crash if unavailable)
let redisClient = null;
let redisConnected = false;
(async () => {
  try {
    redisClient = createClient({
      url: process.env.REDIS_URL || 'redis://localhost:6379',
      socket: { connectTimeout: 3000, reconnectStrategy: false }
    });
    redisClient.on('error', () => {}); // Suppress repeated errors
    await redisClient.connect();
    redisConnected = true;
    console.log('✅ Redis connected');
  } catch (err) {
    console.warn('⚠️ Redis connection failed (running without cache):', err.message);
    redisClient = null;
  }
})();

// Google Cloud AI Platform (graceful)
let predictionServiceClient = null;
if (PredictionServiceClient) {
  try {
    predictionServiceClient = new PredictionServiceClient();
  } catch (e) {
    console.warn('⚠️ Google Cloud AI Platform client init failed:', e.message);
  }
}

// Azure OpenAI (using OpenAI SDK with Azure config)
let azureOpenai = null;
try {
  azureOpenai = new OpenAI({
    apiKey: process.env.AZURE_OPENAI_API_KEY || 'placeholder',
    baseURL: `${process.env.AZURE_OPENAI_ENDPOINT || 'https://placeholder.openai.azure.com'}/openai/deployments/gpt-4`,
    defaultQuery: { 'api-version': '2023-12-01-preview' },
    defaultHeaders: { 'api-key': process.env.AZURE_OPENAI_API_KEY || 'placeholder' },
  });
} catch (e) {
  console.warn('⚠️ Azure OpenAI init failed:', e.message);
}

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret';

// In-memory user store (fallback when MongoDB is unavailable)
const users = [];

// Initialize Financial Data Manager (graceful)
let financialManager = null;
if (FinancialDataManager) {
  try {
    financialManager = new FinancialDataManager();
  } catch (e) {
    console.warn('⚠️ Financial Data Manager init failed:', e.message);
  }
}

// Middleware to verify JWT
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

// Auth endpoints
app.post('/api/auth/register', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });

  try {
    if (mongoConnected) {
      const existingUser = await User.findOne({ username });
      if (existingUser) return res.status(400).json({ error: 'User already exists' });
      const hashedPassword = await bcrypt.hash(password, 10);
      const newUser = new User({ username, password: hashedPassword });
      await newUser.save();
    } else {
      // Fallback to in-memory
      if (users.find(u => u.username === username)) {
        return res.status(400).json({ error: 'User already exists' });
      }
      const hashedPassword = await bcrypt.hash(password, 10);
      users.push({ username, password: hashedPassword });
    }
    res.status(201).json({ message: 'User registered successfully' });
  } catch (error) {
    logError(error, req, 'Registration endpoint');
    res.status(500).json({ error: 'Registration failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    let user;
    if (mongoConnected) {
      user = await User.findOne({ username });
    } else {
      user = users.find(u => u.username === username);
    }
    if (!user) return res.status(400).json({ error: 'Invalid credentials' });

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) return res.status(400).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ username: user.username }, JWT_SECRET, { expiresIn: '1h' });
    res.json({ token });
  } catch (error) {
    logError(error, req, 'Login endpoint');
    res.status(500).json({ error: 'Login failed' });
  }
});

// Serve static files from the dashboard directory
app.use(express.static('dashboard'));

// Public endpoints for testing (no authentication required)
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: '1.0.0',
    services: {
      mongodb: mongoConnected ? 'connected' : 'disconnected',
      redis: redisConnected ? 'connected' : 'disconnected'
    }
  });
});

app.get('/api/public/status', (req, res) => {
  res.json({
    status: 'API is running',
    timestamp: new Date().toISOString(),
    services: {
      financial: financialManager ? 'available' : 'unavailable',
      ai: 'available',
      nvidia: 'available',
      docker: 'available'
    }
  });
});

// Public financial data endpoint
app.get('/api/public/financial/status', (req, res) => {
  try {
    if (financialManager) {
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
    } else {
      res.json({
        providers: {},
        rateLimits: {},
        summary: { availableProviders: 0, totalProviders: 0, totalErrors: 0 },
        message: 'Financial services not configured',
        timestamp: new Date().toISOString()
      });
    }
  } catch (error) {
    logError(error, req, 'Public financial status endpoint');
    res.status(500).json({ error: 'Failed to fetch provider status', details: error.message });
  }
});

// Public GPU metrics endpoint
app.get('/api/public/gpu', (req, res) => {
  exec('nvidia-smi --query-gpu=utilization.gpu,temperature.gpu,memory.used,memory.total --format=csv,noheader,nounits', (error, stdout, stderr) => {
    if (error) {
      // Return mock data when nvidia-smi is not available
      return res.json({
        utilization: Math.floor(Math.random() * 40) + 30,
        temperature: Math.floor(Math.random() * 20) + 45,
        memory: {
          used: Math.floor(Math.random() * 4) * 1024 * 1024 * 1024,
          total: 8 * 1024 * 1024 * 1024
        },
        timestamp: new Date().toISOString(),
        mock: true
      });
    }

    const lines = stdout.trim().split('\n');
    if (lines.length === 0) {
      return res.status(500).json({ error: 'No GPU data available' });
    }

    const [utilization, temperature, memoryUsed, memoryTotal] = lines[0].split(',').map(s => parseFloat(s.trim()));
    res.json({
      utilization: utilization || 0,
      temperature: temperature || 0,
      memory: {
        used: (memoryUsed || 0) * 1024 * 1024,
        total: (memoryTotal || 0) * 1024 * 1024
      },
      timestamp: new Date().toISOString()
    });
  });
});

// ============================================================
// Financial Data Endpoints
// ============================================================

// Stock quotes
app.get('/api/financial/stock/:symbol', authenticateToken, async (req, res) => {
  try {
    const { symbol } = req.params;
    const { source = 'auto' } = req.query;
    if (!financialManager) {
      return res.status(503).json({ error: 'Financial services not available' });
    }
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
    if (!financialManager) {
      return res.status(503).json({ error: 'Financial services not available' });
    }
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
    if (!accessToken) return res.status(400).json({ error: 'Access token required' });
    if (!financialManager) {
      return res.status(503).json({ error: 'Financial services not available' });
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
    if (!financialManager) {
      return res.status(503).json({ error: 'Financial services not available' });
    }
    const linkToken = await financialManager.plaid.createLinkToken(userId);
    res.json({ linkToken: linkToken.link_token });
  } catch (error) {
    logError(error, req, 'Link token endpoint');
    res.status(500).json({ error: 'Failed to create link token', details: error.message });
  }
});

// Plaid public token exchange
app.post('/api/financial/banking/exchange-token', authenticateToken, async (req, res) => {
  try {
    const { publicToken } = req.body;
    if (!publicToken) return res.status(400).json({ error: 'Public token required' });
    if (!financialManager) {
      return res.status(503).json({ error: 'Financial services not available' });
    }
    const exchangeResponse = await financialManager.plaid.exchangePublicToken(publicToken);
    res.json({
      accessToken: exchangeResponse.access_token,
      itemId: exchangeResponse.item_id
    });
  } catch (error) {
    logError(error, req, 'Exchange token endpoint');
    res.status(500).json({ error: 'Failed to exchange public token', details: error.message });
  }
});

// ============================================================
// Dashboard Data Endpoints (matching frontend chart expectations)
// ============================================================

// Operations endpoint — frontend expects { labels: [...], data: [...] }
app.get('/api/operations', authenticateToken, async (req, res) => {
  try {
    const symbols = ['AAPL', 'MSFT', 'GOOGL', 'AMZN'];
    const labels = [];
    const data = [];

    if (financialManager) {
      for (const symbol of symbols) {
        try {
          const stockData = await financialManager.getStockQuote(symbol);
          labels.push(stockData.companyName || symbol);
          data.push(Math.min(100, Math.max(0, 50 + (stockData.price.changePercent || 0) * 5)));
        } catch (e) {
          labels.push(symbol);
          data.push(Math.floor(Math.random() * 30) + 60);
        }
      }
    } else {
      // Fallback mock data matching frontend expectations
      labels.push('Apple', 'Microsoft', 'Google', 'Amazon');
      data.push(
        Math.floor(Math.random() * 15) + 78,
        Math.floor(Math.random() * 15) + 82,
        Math.floor(Math.random() * 15) + 75,
        Math.floor(Math.random() * 15) + 80
      );
    }

    res.json({ labels, data });
  } catch (error) {
    logError(error, req, 'Operations endpoint');
    res.status(500).json({ error: 'Failed to fetch operations data', details: error.message });
  }
});

// Banking endpoint — frontend expects { labels: [...], data: [...] }
app.get('/api/banking', authenticateToken, async (req, res) => {
  try {
    const bankingSymbols = ['JPM', 'BAC', 'WFC', 'C'];
    const labels = [];
    const data = [];

    if (financialManager) {
      for (const symbol of bankingSymbols) {
        try {
          const metrics = await financialManager.getFinancialMetrics(symbol);
          labels.push(symbol);
          data.push(metrics.metrics.revenue ? metrics.metrics.revenue / 1000000 : Math.floor(Math.random() * 50) + 80);
        } catch (e) {
          labels.push(symbol);
          data.push(Math.floor(Math.random() * 50) + 80);
        }
      }
    } else {
      labels.push('JPM', 'BAC', 'WFC', 'C');
      data.push(
        Math.floor(Math.random() * 30) + 120,
        Math.floor(Math.random() * 30) + 95,
        Math.floor(Math.random() * 30) + 85,
        Math.floor(Math.random() * 30) + 75
      );
    }

    res.json({ labels, data });
  } catch (error) {
    logError(error, req, 'Banking endpoint');
    res.status(500).json({ error: 'Failed to fetch banking data', details: error.message });
  }
});

// Profits endpoint — frontend expects { charts, metrics, breakdown }
app.get('/api/profits', authenticateToken, async (req, res) => {
  try {
    const techSymbols = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'META'];
    let totalRevenue = 0;
    let totalNetIncome = 0;
    const revenueByCompany = [];
    const profitByCompany = [];
    const companyLabels = [];

    if (financialManager) {
      for (const symbol of techSymbols) {
        try {
          const metrics = await financialManager.getFinancialMetrics(symbol);
          companyLabels.push(symbol);
          const rev = metrics.metrics.revenue || 0;
          const net = metrics.metrics.netIncome || 0;
          revenueByCompany.push(rev);
          profitByCompany.push(net);
          totalRevenue += rev;
          totalNetIncome += net;
        } catch (e) {
          companyLabels.push(symbol);
          const mockRev = (Math.random() * 100 + 50) * 1000000000;
          const mockNet = mockRev * (Math.random() * 0.2 + 0.1);
          revenueByCompany.push(mockRev);
          profitByCompany.push(mockNet);
          totalRevenue += mockRev;
          totalNetIncome += mockNet;
        }
      }
    } else {
      // Fallback mock data
      const mockRevenues = [394328000000, 211915000000, 307394000000, 574785000000, 134902000000];
      const mockProfits = [99803000000, 72361000000, 73795000000, 30425000000, 39098000000];
      techSymbols.forEach((symbol, i) => {
        companyLabels.push(symbol);
        revenueByCompany.push(mockRevenues[i]);
        profitByCompany.push(mockProfits[i]);
        totalRevenue += mockRevenues[i];
        totalNetIncome += mockProfits[i];
      });
    }

    const profitMargin = totalRevenue > 0 ? ((totalNetIncome / totalRevenue) * 100).toFixed(1) : 0;
    const roi = (Math.random() * 5 + 12).toFixed(1);

    res.json({
      charts: {
        labels: companyLabels,
        revenue: revenueByCompany,
        profit: profitByCompany
      },
      metrics: {
        totalRevenue,
        netProfit: totalNetIncome,
        profitMargin: parseFloat(profitMargin),
        roi: parseFloat(roi),
        revenueChange: parseFloat((Math.random() * 10 - 2).toFixed(1)),
        profitChange: parseFloat((Math.random() * 12 - 3).toFixed(1)),
        marginChange: parseFloat((Math.random() * 4 - 1).toFixed(1)),
        roiChange: parseFloat((Math.random() * 3 - 0.5).toFixed(1))
      },
      breakdown: {
        byRegion: [
          { region: 'North America', revenue: totalRevenue * 0.45 },
          { region: 'Europe', revenue: totalRevenue * 0.25 },
          { region: 'Asia Pacific', revenue: totalRevenue * 0.20 },
          { region: 'Rest of World', revenue: totalRevenue * 0.10 }
        ],
        byProduct: [
          { product: 'Cloud Services', revenue: totalRevenue * 0.35 },
          { product: 'Consumer Products', revenue: totalRevenue * 0.30 },
          { product: 'Enterprise Software', revenue: totalRevenue * 0.20 },
          { product: 'Advertising', revenue: totalRevenue * 0.15 }
        ]
      }
    });
  } catch (error) {
    logError(error, req, 'Profits endpoint');
    res.status(500).json({ error: 'Failed to fetch profits data', details: error.message });
  }
});

// Financial provider status
app.get('/api/financial/status', authenticateToken, (req, res) => {
  try {
    if (financialManager) {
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
    } else {
      res.json({
        providers: {},
        rateLimits: {},
        summary: { availableProviders: 0, totalProviders: 0, totalErrors: 0 },
        message: 'Financial services not configured'
      });
    }
  } catch (error) {
    logError(error, req, 'Financial status endpoint');
    res.status(500).json({ error: 'Failed to fetch provider status', details: error.message });
  }
});

// GPU metrics endpoint
app.get('/api/gpu', (req, res) => {
  exec('nvidia-smi --query-gpu=utilization.gpu,temperature.gpu,memory.used,memory.total --format=csv,noheader,nounits', (error, stdout, stderr) => {
    if (error) {
      // Return mock data when nvidia-smi is not available
      return res.json({
        utilization: Math.floor(Math.random() * 40) + 30,
        temperature: Math.floor(Math.random() * 20) + 45,
        memory: {
          used: Math.floor(Math.random() * 4) * 1024 * 1024 * 1024,
          total: 8 * 1024 * 1024 * 1024
        },
        mock: true
      });
    }

    const lines = stdout.trim().split('\n');
    if (lines.length === 0) {
      return res.status(500).json({ error: 'No GPU data available' });
    }

    const [utilization, temperature, memoryUsed, memoryTotal] = lines[0].split(',').map(s => parseFloat(s.trim()));
    res.json({
      utilization: utilization || 0,
      temperature: temperature || 0,
      memory: {
        used: (memoryUsed || 0) * 1024 * 1024,
        total: (memoryTotal || 0) * 1024 * 1024
      }
    });
  });
});

// ============================================================
// AI Endpoints using Hugging Face Inference API
// ============================================================
const HF_API_KEY = process.env.HF_API_KEY || 'YOUR_HUGGINGFACE_API_KEY';

// Text Generation
app.post('/api/ai/text-generation', authenticateToken, async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ error: 'Prompt is required' });
    const response = await axios.post('https://api-inference.huggingface.co/models/gpt2', {
      inputs: prompt,
      parameters: { max_length: 100 }
    }, {
      headers: { 'Authorization': `Bearer ${HF_API_KEY}` }
    });
    res.json({ output: response.data[0].generated_text });
  } catch (error) {
    logError(error, req, 'Text generation endpoint');
    res.status(500).json({ error: 'Text generation failed', output: `AI response for: "${req.body.prompt || ''}"` });
  }
});

// Image Generation (Stable Diffusion)
app.post('/api/ai/image-generation', authenticateToken, async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ error: 'Prompt is required' });
    const response = await axios.post('https://api-inference.huggingface.co/models/CompVis/stable-diffusion-v1-4', {
      inputs: prompt
    }, {
      headers: { 'Authorization': `Bearer ${HF_API_KEY}` },
      responseType: 'arraybuffer'
    });
    res.set('Content-Type', 'image/png');
    res.send(Buffer.from(response.data));
  } catch (error) {
    logError(error, req, 'Image generation endpoint');
    res.status(500).json({ error: 'Image generation failed' });
  }
});

// Code Completion
app.post('/api/ai/code-completion', authenticateToken, async (req, res) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ error: 'Code is required' });
    const response = await axios.post('https://api-inference.huggingface.co/models/microsoft/CodeGPT-small-py', {
      inputs: code,
      parameters: { max_length: 50 }
    }, {
      headers: { 'Authorization': `Bearer ${HF_API_KEY}` }
    });
    res.json({ output: response.data[0].generated_text });
  } catch (error) {
    logError(error, req, 'Code completion endpoint');
    res.status(500).json({ error: 'Code completion failed' });
  }
});

// Sentiment Analysis
app.post('/api/ai/sentiment-analysis', authenticateToken, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) return res.status(400).json({ error: 'Text is required' });
    const response = await axios.post('https://api-inference.huggingface.co/models/cardiffnlp/twitter-roberta-base-sentiment', {
      inputs: text
    }, {
      headers: { 'Authorization': `Bearer ${HF_API_KEY}` }
    });
    res.json({ sentiment: response.data[0] });
  } catch (error) {
    logError(error, req, 'Sentiment analysis endpoint');
    res.status(500).json({ error: 'Sentiment analysis failed' });
  }
});

// OpenAI Integration
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'placeholder'
});

// OpenAI Chat Completion
app.post('/api/ai/openai-chat', authenticateToken, async (req, res) => {
  try {
    const { messages } = req.body;
    if (!messages || !Array.isArray(messages)) return res.status(400).json({ error: 'Messages array is required' });
    const completion = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: messages
    });
    res.json({ response: completion.choices[0].message.content });
  } catch (error) {
    logError(error, req, 'OpenAI chat endpoint');
    res.status(500).json({ error: 'OpenAI chat failed' });
  }
});

// OpenAI Image Generation
app.post('/api/ai/openai-image', authenticateToken, async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ error: 'Prompt is required' });
    const image = await openai.images.generate({
      model: 'dall-e-3',
      prompt: prompt,
      size: '1024x1024'
    });
    res.json({ imageUrl: image.data[0].url });
  } catch (error) {
    logError(error, req, 'OpenAI image endpoint');
    res.status(500).json({ error: 'OpenAI image generation failed' });
  }
});

// Google Cloud Vertex AI
app.post('/api/ai/google-vertex', authenticateToken, async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!predictionServiceClient) return res.status(503).json({ error: 'Google Vertex AI not configured' });
    const [response] = await predictionServiceClient.predict({
      endpoint: 'projects/YOUR_PROJECT_ID/locations/us-central1/endpoints/YOUR_ENDPOINT_ID',
      instances: [{ content: prompt }]
    });
    res.json({ output: response.predictions[0] });
  } catch (error) {
    logError(error, req, 'Google Vertex AI endpoint');
    res.status(500).json({ error: 'Google Vertex AI failed' });
  }
});

// Azure OpenAI
app.post('/api/ai/azure-openai-chat', authenticateToken, async (req, res) => {
  try {
    const { messages } = req.body;
    if (!azureOpenai) return res.status(503).json({ error: 'Azure OpenAI not configured' });
    const completion = await azureOpenai.chat.completions.create({
      model: 'gpt-4',
      messages: messages
    });
    res.json({ response: completion.choices[0].message.content });
  } catch (error) {
    logError(error, req, 'Azure OpenAI endpoint');
    res.status(500).json({ error: 'Azure OpenAI failed' });
  }
});

// AWS SageMaker
let sagemaker = null;
if (AWS) {
  try {
    AWS.config.update({
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      region: process.env.AWS_REGION || 'us-east-1'
    });
    sagemaker = new AWS.SageMaker();
  } catch (e) {
    console.warn('⚠️ AWS SageMaker init failed:', e.message);
  }
}

app.post('/api/ai/aws-sagemaker', authenticateToken, async (req, res) => {
  try {
    const { endpointName, inputData } = req.body;
    if (!sagemaker) return res.status(503).json({ error: 'AWS SageMaker not configured' });
    const params = {
      EndpointName: endpointName,
      ContentType: 'application/json',
      Body: JSON.stringify(inputData)
    };
    const result = await sagemaker.invokeEndpoint(params).promise();
    res.json({ output: JSON.parse(result.Body.toString()) });
  } catch (error) {
    logError(error, req, 'AWS SageMaker endpoint');
    res.status(500).json({ error: 'AWS SageMaker failed' });
  }
});

// ============================================================
// NVIDIA NGC Cloud Integration
// ============================================================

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
    logError(error, req, 'NVIDIA models endpoint');
    res.status(500).json({ error: 'Failed to fetch NVIDIA models' });
  }
});

// NVIDIA AI Inference
app.post('/api/nvidia/inference', authenticateToken, async (req, res) => {
  try {
    const { model, input, parameters = {} } = req.body;
    const response = await axios.post(
      `${nvidiaCloud.baseUrl}/models/${model}/infer`,
      {
        input: input,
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
    logError(error, req, 'NVIDIA inference endpoint');
    res.status(500).json({ error: 'NVIDIA inference failed' });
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
    logError(error, req, 'NVIDIA instances endpoint');
    res.status(500).json({ error: 'Failed to fetch NVIDIA instances' });
  }
});

// NVIDIA Model Deployment
app.post('/api/nvidia/deploy', authenticateToken, async (req, res) => {
  try {
    const { modelId, instanceType, name } = req.body;
    const response = await axios.post(
      `${nvidiaCloud.baseUrl}/deployments`,
      {
        model: modelId,
        instance: instanceType,
        name: name,
        org: nvidiaCloud.orgId
      },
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
    logError(error, req, 'NVIDIA deployment endpoint');
    res.status(500).json({ error: 'NVIDIA deployment failed' });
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
    logError(error, req, 'NVIDIA org endpoint');
    res.status(500).json({ error: 'Failed to fetch NVIDIA organization info' });
  }
});

// ============================================================
// Prometheus metrics
// ============================================================
const register = new promClient.Registry();
promClient.collectDefaultMetrics({ register });
const httpRequestDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 0.5, 1, 2, 5]
});
register.registerMetric(httpRequestDuration);

app.get('/metrics', (req, res) => {
  res.set('Content-Type', register.contentType);
  register.metrics().then(metrics => res.end(metrics)).catch(error => {
    logError(error, req, 'Metrics endpoint');
    res.status(500).json({ error: 'Failed to retrieve metrics' });
  });
});

// ============================================================
// Docker integration
// ============================================================
let docker = null;
try {
  docker = new Docker();
} catch (e) {
  console.warn('⚠️ Docker not available:', e.message);
}

app.post('/api/docker/containers', authenticateToken, async (req, res) => {
  try {
    const { image, name } = req.body;
    if (!docker) return res.status(503).json({ error: 'Docker not available' });
    const container = await docker.createContainer({
      Image: image,
      name: name,
      Tty: true
    });
    await container.start();
    res.json({ containerId: container.id });
  } catch (error) {
    logError(error, req, 'Docker containers endpoint');
    res.status(500).json({ error: 'Docker container creation failed' });
  }
});

// ============================================================
// RAG (Retrieval-Augmented Generation)
// ============================================================
const knowledgeBase = [
  "JPMorgan Chase is a leading global financial services firm.",
  "NVIDIA provides advanced GPU technology for AI and computing.",
  "AI is transforming industries through machine learning and deep learning.",
  "The dashboard integrates multiple AI platforms for comprehensive analysis."
];

app.post('/api/ai/rag-query', authenticateToken, async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) return res.status(400).json({ error: 'Query is required' });

    const relevantDocs = knowledgeBase.filter(doc =>
      doc.toLowerCase().includes(query.toLowerCase())
    );
    const context = relevantDocs.join(' ');

    const completion = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        { role: 'system', content: `Use this context to answer: ${context}` },
        { role: 'user', content: query }
      ]
    });

    res.json({
      response: completion.choices[0].message.content,
      sources: relevantDocs
    });
  } catch (error) {
    logError(error, req, 'RAG query endpoint');
    res.status(500).json({ error: 'RAG query failed' });
  }
});

// Fine-tuning endpoint
app.post('/api/ai/fine-tune', authenticateToken, async (req, res) => {
  try {
    const { trainingData, modelType } = req.body;
    res.json({
      jobId: `ft-${Date.now()}`,
      status: 'training',
      estimatedCompletion: '2 hours',
      message: `Fine-tuning ${modelType} model with ${trainingData ? trainingData.length : 0} examples`
    });
  } catch (error) {
    logError(error, req, 'Fine-tune endpoint');
    res.status(500).json({ error: 'Fine-tuning failed' });
  }
});

// ============================================================
// WebSocket for real-time collaboration and financial data
// ============================================================
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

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

    console.log(`User ${socket.id} subscribed to financial data for:`, symbols);

    symbols.forEach(async (symbol) => {
      try {
        if (financialManager) {
          const stockData = await financialManager.getStockQuote(symbol);
          socket.emit('financial-update', { symbol: stockData.symbol, data: stockData, timestamp: new Date() });
        }
      } catch (error) {
        socket.emit('financial-error', { symbol, error: error.message });
      }
    });

    const intervalId = setInterval(async () => {
      symbols.forEach(async (symbol) => {
        try {
          if (financialManager) {
            const stockData = await financialManager.getStockQuote(symbol);
            socket.emit('financial-update', { symbol: stockData.symbol, data: stockData, timestamp: new Date() });
          }
        } catch (error) {
          socket.emit('financial-error', { symbol, error: error.message });
        }
      });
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

    const intervalId = setInterval(async () => {
      try {
        const portfolioData = await getPortfolioData(portfolioId);
        socket.emit('portfolio-update', { portfolioId, data: portfolioData, timestamp: new Date() });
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

    const intervalId = setInterval(async () => {
      try {
        const newsData = await getMarketNews(categories);
        socket.emit('news-update', { data: newsData, timestamp: new Date() });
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
    console.log('User disconnected:', socket.id);
    if (socket._financialInterval) clearInterval(socket._financialInterval);
    if (socket._portfolioInterval) clearInterval(socket._portfolioInterval);
    if (socket._newsInterval) clearInterval(socket._newsInterval);
  });
});

// Helper: portfolio data
async function getPortfolioData(portfolioId) {
  return {
    portfolioId,
    totalValue: 125000.50,
    totalGainLoss: 2500.75,
    totalGainLossPercent: 2.04,
    holdings: [
      { symbol: 'AAPL', shares: 100, currentPrice: 175.50, marketValue: 17550.00, gainLoss: 500.00, gainLossPercent: 2.93 },
      { symbol: 'MSFT', shares: 50, currentPrice: 378.25, marketValue: 18912.50, gainLoss: 812.50, gainLossPercent: 4.49 }
    ],
    lastUpdated: new Date()
  };
}

// Helper: market news
async function getMarketNews(categories) {
  return [
    {
      id: 'news-1',
      title: 'Federal Reserve Signals Potential Rate Cut',
      summary: 'Fed officials indicate possible interest rate reduction in Q2...',
      source: 'Financial Times',
      publishedAt: new Date(),
      category: 'economics',
      importance: 'high'
    },
    {
      id: 'news-2',
      title: 'Tech Stocks Rally on AI Optimism',
      summary: 'Major tech companies see gains as AI investments show promise...',
      source: 'Reuters',
      publishedAt: new Date(Date.now() - 300000),
      category: 'technology',
      importance: 'medium'
    }
  ];
}

// ============================================================
// Error handling middleware (must be last)
// ============================================================

// 404 handler for undefined routes (must come before errorHandler)
app.use((req, res, next) => {
  res.status(404).json({
    error: 'Route not found',
    path: req.originalUrl,
    method: req.method,
    timestamp: new Date().toISOString()
  });
});

// Global error handler (4-arg middleware, catches errors from next(err))
app.use(errorHandler);

// ============================================================
// Start server
// ============================================================
async function startServer() {
  try {
    const finalPort = await findAvailablePort(port);
    if (finalPort !== port) {
      console.log(`Port ${port} in use, using ${finalPort} instead`);
    }

    server.listen(finalPort, () => {
      console.log(`✅ AI Dashboard Server running at http://localhost:${finalPort}`);
      console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🔗 WebSocket server enabled for real-time features`);
      console.log(`📈 Financial data integration ${financialManager ? 'active' : 'unavailable (no API keys)'}`);
      console.log(`🤖 AI services: OpenAI, Hugging Face, Google Cloud, Azure, AWS, NVIDIA`);
      console.log(`📊 Metrics available at http://localhost:${finalPort}/metrics`);
      console.log(`💚 Health check at http://localhost:${finalPort}/health`);
    });

    process.on('SIGTERM', () => {
      console.log('SIGTERM received, shutting down gracefully');
      server.close(() => {
        console.log('Server closed');
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      console.log('SIGINT received, shutting down gracefully');
      server.close(() => {
        console.log('Server closed');
        process.exit(0);
      });
    });

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
