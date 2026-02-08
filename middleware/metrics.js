/**
 * Request Metrics Middleware
 * Tracks HTTP request duration, counts, and active connections via Prometheus
 */

const promClient = require('prom-client');

// Create a dedicated registry for application metrics
const register = new promClient.Registry();

// Collect default Node.js metrics (event loop, GC, memory, etc.)
promClient.collectDefaultMetrics({ register });

// HTTP request duration histogram
const httpRequestDuration = new promClient.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [register],
});

// HTTP request counter
const httpRequestTotal = new promClient.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

// HTTP error counter
const httpErrorTotal = new promClient.Counter({
  name: 'http_errors_total',
  help: 'Total number of HTTP errors (4xx and 5xx)',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

// Active connections gauge
const activeConnections = new promClient.Gauge({
  name: 'http_active_connections',
  help: 'Number of active HTTP connections',
  registers: [register],
});

// Response size summary
const httpResponseSize = new promClient.Summary({
  name: 'http_response_size_bytes',
  help: 'Size of HTTP responses in bytes',
  labelNames: ['method', 'route'],
  percentiles: [0.5, 0.9, 0.99],
  registers: [register],
});

/**
 * Normalize route paths to avoid high-cardinality labels.
 * e.g., /api/financial/stock/AAPL -> /api/financial/stock/:symbol
 */
function normalizeRoute(req) {
  if (req.route && req.route.path) {
    return req.baseUrl + req.route.path;
  }
  // Fallback: collapse path parameters
  const path = req.originalUrl.split('?')[0];
  return path
    .replace(/\/[0-9a-f]{24}/g, '/:id')       // MongoDB ObjectIDs
    .replace(/\/\d+/g, '/:id')                  // Numeric IDs
    .replace(/\/[A-Z]{1,5}(?=\/|$)/g, '/:symbol'); // Stock symbols
}

/**
 * Middleware that records request metrics.
 */
function metricsMiddleware(req, res, next) {
  // Skip metrics endpoint itself to avoid recursion
  if (req.path === '/metrics') return next();

  activeConnections.inc();
  const end = httpRequestDuration.startTimer();

  res.on('finish', () => {
    activeConnections.dec();

    const route = normalizeRoute(req);
    const labels = {
      method: req.method,
      route,
      status_code: res.statusCode,
    };

    end(labels);
    httpRequestTotal.inc(labels);

    if (res.statusCode >= 400) {
      httpErrorTotal.inc(labels);
    }

    const contentLength = res.getHeader('content-length');
    if (contentLength) {
      httpResponseSize.observe(
        { method: req.method, route },
        parseInt(contentLength, 10)
      );
    }
  });

  next();
}

/**
 * Handler for the /metrics endpoint.
 */
async function metricsHandler(req, res) {
  try {
    res.set('Content-Type', register.contentType);
    const metrics = await register.metrics();
    res.end(metrics);
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve metrics' });
  }
}

module.exports = {
  metricsMiddleware,
  metricsHandler,
  register,
  httpRequestDuration,
  httpRequestTotal,
  httpErrorTotal,
  activeConnections,
};
