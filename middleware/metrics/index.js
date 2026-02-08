const promClient = require('prom-client');

/**
 * Metrics middleware using Prometheus client
 */
class MetricsMiddleware {
  constructor(options = {}) {
    this.options = {
      enabled: options.enabled !== false,
      collectDefaultMetrics: options.collectDefaultMetrics !== false,
      metricsPath: options.metricsPath || '/metrics',
      timeout: options.timeout || 10000,
      prefix: options.prefix || 'app_',
      ...options
    };

    // Initialize metrics
    this.httpRequestDuration = null;
    this.httpRequestTotal = null;
    this.httpRequestSize = null;
    this.httpResponseSize = null;
    this.activeConnections = null;

    if (this.options.enabled) {
      this._initializeMetrics();
    }
  }

  /**
   * Initialize Prometheus metrics
   */
  _initializeMetrics() {
    // Clear all metrics
    promClient.register.clear();

    // Collect default metrics (CPU, memory, etc.)
    if (this.options.collectDefaultMetrics) {
      promClient.collectDefaultMetrics({
        prefix: this.options.prefix,
        timeout: this.options.timeout
      });
    }

    // HTTP request duration histogram
    this.httpRequestDuration = new promClient.Histogram({
      name: `${this.options.prefix}http_request_duration_seconds`,
      help: 'Duration of HTTP requests in seconds',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 5, 10]
    });

    // HTTP request total counter
    this.httpRequestTotal = new promClient.Counter({
      name: `${this.options.prefix}http_requests_total`,
      help: 'Total number of HTTP requests',
      labelNames: ['method', 'route', 'status_code']
    });

    // HTTP request size histogram
    this.httpRequestSize = new promClient.Histogram({
      name: `${this.options.prefix}http_request_size_bytes`,
      help: 'Size of HTTP requests in bytes',
      labelNames: ['method', 'route'],
      buckets: [100, 1000, 10000, 100000, 1000000]
    });

    // HTTP response size histogram
    this.httpResponseSize = new promClient.Histogram({
      name: `${this.options.prefix}http_response_size_bytes`,
      help: 'Size of HTTP responses in bytes',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [100, 1000, 10000, 100000, 1000000]
    });

    // Active connections gauge
    this.activeConnections = new promClient.Gauge({
      name: `${this.options.prefix}active_connections`,
      help: 'Number of active connections'
    });
  }

  /**
   * Get metrics collection middleware
   */
  collectMetrics() {
    if (!this.options.enabled) {
      return (req, res, next) => next();
    }

    return (req, res, next) => {
      // Skip metrics endpoint itself
      if (req.path === this.options.metricsPath) {
        return next();
      }

      const start = Date.now();

      // Increment active connections
      this.activeConnections.inc();

      // Capture request size
      const requestSize = parseInt(req.headers['content-length'] || '0', 10);
      const route = this._getRoute(req);

      this.httpRequestSize.observe(
        { method: req.method, route },
        requestSize
      );

      // Capture response
      const originalEnd = res.end;
      res.end = (...args) => {
        const duration = (Date.now() - start) / 1000;
        const statusCode = res.statusCode.toString();
        const responseSize = parseInt(res.get('content-length') || '0', 10);

        // Record metrics
        this.httpRequestDuration.observe(
          { method: req.method, route, status_code: statusCode },
          duration
        );

        this.httpRequestTotal.inc({
          method: req.method,
          route,
          status_code: statusCode
        });

        this.httpResponseSize.observe(
          { method: req.method, route, status_code: statusCode },
          responseSize
        );

        // Decrement active connections
        this.activeConnections.dec();

        // Call original end
        originalEnd.apply(res, args);
      };

      next();
    };
  }

  /**
   * Get route pattern from request
   */
  _getRoute(req) {
    // Try to get route from Express
    if (req.route && req.route.path) {
      return req.route.path;
    }

    // Fallback to base path
    const path = req.path || req.url;

    // Normalize path by removing IDs and UUIDs
    return path
      .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id')
      .replace(/\/\d+/g, '/:id')
      .replace(/\/[0-9a-f]{24}/gi, '/:id');
  }

  /**
   * Get metrics endpoint handler
   */
  getMetricsHandler() {
    if (!this.options.enabled) {
      return (req, res) => {
        res.status(404).json({ error: 'Metrics disabled' });
      };
    }

    return async (req, res) => {
      try {
        res.set('Content-Type', promClient.register.contentType);
        const metrics = await promClient.register.metrics();
        res.end(metrics);
      } catch (error) {
        res.status(500).json({ error: 'Failed to collect metrics' });
      }
    };
  }

  /**
   * Apply metrics middleware to app
   */
  applyAll(app) {
    if (!this.options.enabled) {
      return;
    }

    app.use(this.collectMetrics());
    app.get(this.options.metricsPath, this.getMetricsHandler());
  }
}

module.exports = MetricsMiddleware;
