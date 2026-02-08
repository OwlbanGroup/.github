/**
 * Product Solutions Routes
 * Express router for products, solutions, and subscriptions API endpoints
 */

const express = require('express');
const router = express.Router();
const { ProductService, SolutionService, SubscriptionService } = require('./services');
const { logError } = require('../logger');

const productService = new ProductService();
const solutionService = new SolutionService();
const subscriptionService = new SubscriptionService();

// ============================================================
// Product Endpoints
// ============================================================

/**
 * GET /api/products
 * List all products with filtering and pagination
 */
router.get('/products', async (req, res) => {
  try {
    const result = await productService.getProducts(req.query);
    res.json(result);
  } catch (error) {
    logError(error, req, 'GET /api/products');
    res.status(500).json({ error: 'Failed to fetch products', details: error.message });
  }
});

/**
 * GET /api/products/categories
 * Get available product categories with counts
 */
router.get('/products/categories', async (req, res) => {
  try {
    const { Product } = require('./models');
    const categories = await Product.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    res.json({
      categories: categories.map(c => ({
        name: c._id,
        count: c.count
      }))
    });
  } catch (error) {
    logError(error, req, 'GET /api/products/categories');
    res.status(500).json({ error: 'Failed to fetch categories', details: error.message });
  }
});

/**
 * GET /api/products/:id
 * Get a single product by ID or slug
 */
router.get('/products/:id', async (req, res) => {
  try {
    const product = await productService.getProduct(req.params.id);
    res.json(product);
  } catch (error) {
    const status = error.message === 'Product not found' ? 404 : 500;
    logError(error, req, 'GET /api/products/:id');
    res.status(status).json({ error: error.message });
  }
});

/**
 * POST /api/products
 * Create a new product (requires authentication)
 */
router.post('/products', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const { name, description, category } = req.body;
    if (!name || !description || !category) {
      return res.status(400).json({ error: 'Name, description, and category are required' });
    }

    const product = await productService.createProduct(req.body, req.user.id || req.user.username);
    res.status(201).json(product);
  } catch (error) {
    const status = error.message.includes('already exists') ? 409 : 500;
    logError(error, req, 'POST /api/products');
    res.status(status).json({ error: error.message });
  }
});

/**
 * PUT /api/products/:id
 * Update a product (requires authentication)
 */
router.put('/products/:id', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const product = await productService.updateProduct(req.params.id, req.body);
    res.json(product);
  } catch (error) {
    const status = error.message === 'Product not found' ? 404 : 500;
    logError(error, req, 'PUT /api/products/:id');
    res.status(status).json({ error: error.message });
  }
});

/**
 * DELETE /api/products/:id
 * Delete (retire) a product (requires authentication)
 */
router.delete('/products/:id', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const product = await productService.deleteProduct(req.params.id);
    res.json({ message: 'Product retired successfully', product });
  } catch (error) {
    const status = error.message === 'Product not found' ? 404 : 500;
    logError(error, req, 'DELETE /api/products/:id');
    res.status(status).json({ error: error.message });
  }
});

// ============================================================
// Solution Endpoints
// ============================================================

/**
 * GET /api/solutions/recommend
 * Get recommended solutions (must be before :id route)
 */
router.get('/solutions/recommend', async (req, res) => {
  try {
    const { industry, useCase, budget, currentProducts } = req.query;

    const recommendations = await solutionService.getRecommendations({
      industry,
      useCase,
      budget: budget ? parseFloat(budget) : undefined,
      currentProducts: currentProducts ? currentProducts.split(',') : []
    });

    res.json({
      recommendations,
      total: recommendations.length,
      filters: { industry, useCase, budget }
    });
  } catch (error) {
    logError(error, req, 'GET /api/solutions/recommend');
    res.status(500).json({ error: 'Failed to get recommendations', details: error.message });
  }
});

/**
 * GET /api/solutions
 * List all solutions with filtering and pagination
 */
router.get('/solutions', async (req, res) => {
  try {
    const result = await solutionService.getSolutions(req.query);
    res.json(result);
  } catch (error) {
    logError(error, req, 'GET /api/solutions');
    res.status(500).json({ error: 'Failed to fetch solutions', details: error.message });
  }
});

/**
 * GET /api/solutions/:id
 * Get a single solution by ID or slug
 */
router.get('/solutions/:id', async (req, res) => {
  try {
    const solution = await solutionService.getSolution(req.params.id);
    res.json(solution);
  } catch (error) {
    const status = error.message === 'Solution not found' ? 404 : 500;
    logError(error, req, 'GET /api/solutions/:id');
    res.status(status).json({ error: error.message });
  }
});

/**
 * POST /api/solutions
 * Create a new solution (requires authentication)
 */
router.post('/solutions', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const { name, description, targetIndustry, pricing } = req.body;
    if (!name || !description || !targetIndustry || !pricing) {
      return res.status(400).json({ error: 'Name, description, targetIndustry, and pricing are required' });
    }

    const solution = await solutionService.createSolution(req.body, req.user.id || req.user.username);
    res.status(201).json(solution);
  } catch (error) {
    const status = error.message.includes('already exists') ? 409 : 500;
    logError(error, req, 'POST /api/solutions');
    res.status(status).json({ error: error.message });
  }
});

/**
 * PUT /api/solutions/:id
 * Update a solution (requires authentication)
 */
router.put('/solutions/:id', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const solution = await solutionService.updateSolution(req.params.id, req.body);
    res.json(solution);
  } catch (error) {
    const status = error.message === 'Solution not found' ? 404 : 500;
    logError(error, req, 'PUT /api/solutions/:id');
    res.status(status).json({ error: error.message });
  }
});

/**
 * DELETE /api/solutions/:id
 * Delete (retire) a solution (requires authentication)
 */
router.delete('/solutions/:id', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const solution = await solutionService.deleteSolution(req.params.id);
    res.json({ message: 'Solution retired successfully', solution });
  } catch (error) {
    const status = error.message === 'Solution not found' ? 404 : 500;
    logError(error, req, 'DELETE /api/solutions/:id');
    res.status(status).json({ error: error.message });
  }
});

// ============================================================
// Subscription Endpoints (all require authentication)
// ============================================================

/**
 * GET /api/subscriptions
 * Get current user's subscriptions
 */
router.get('/subscriptions', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const userId = req.user.id || req.user.username;
    const result = await subscriptionService.getUserSubscriptions(userId, req.query);
    res.json(result);
  } catch (error) {
    logError(error, req, 'GET /api/subscriptions');
    res.status(500).json({ error: 'Failed to fetch subscriptions', details: error.message });
  }
});

/**
 * GET /api/subscriptions/:id
 * Get a specific subscription
 */
router.get('/subscriptions/:id', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const userId = req.user.id || req.user.username;
    const subscription = await subscriptionService.getSubscription(req.params.id, userId);
    res.json(subscription);
  } catch (error) {
    const status = error.message === 'Subscription not found' ? 404 : 500;
    logError(error, req, 'GET /api/subscriptions/:id');
    res.status(status).json({ error: error.message });
  }
});

/**
 * GET /api/subscriptions/:id/usage
 * Get usage analytics for a subscription
 */
router.get('/subscriptions/:id/usage', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const userId = req.user.id || req.user.username;
    const analytics = await subscriptionService.getUsageAnalytics(req.params.id, userId);
    res.json(analytics);
  } catch (error) {
    const status = error.message === 'Subscription not found' ? 404 : 500;
    logError(error, req, 'GET /api/subscriptions/:id/usage');
    res.status(status).json({ error: error.message });
  }
});

/**
 * POST /api/subscriptions
 * Create a new subscription
 */
router.post('/subscriptions', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const { type, tier, billing } = req.body;
    if (!type || !tier) {
      return res.status(400).json({ error: 'Type and tier are required' });
    }

    if (type === 'product' && !req.body.product) {
      return res.status(400).json({ error: 'Product ID is required for product subscriptions' });
    }

    if (type === 'solution' && !req.body.solution) {
      return res.status(400).json({ error: 'Solution ID is required for solution subscriptions' });
    }

    if (!billing || billing.amount === undefined) {
      return res.status(400).json({ error: 'Billing information with amount is required' });
    }

    const userId = req.user.id || req.user.username;
    const subscription = await subscriptionService.createSubscription(req.body, userId);
    res.status(201).json(subscription);
  } catch (error) {
    let status = 500;
    if (error.message.includes('not found')) status = 404;
    if (error.message.includes('already exists')) status = 409;
    if (error.message.includes('not available')) status = 400;
    if (error.message.includes('Invalid')) status = 400;

    logError(error, req, 'POST /api/subscriptions');
    res.status(status).json({ error: error.message });
  }
});

/**
 * PUT /api/subscriptions/:id
 * Update a subscription
 */
router.put('/subscriptions/:id', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const userId = req.user.id || req.user.username;
    const subscription = await subscriptionService.updateSubscription(req.params.id, userId, req.body);
    res.json(subscription);
  } catch (error) {
    const status = error.message === 'Subscription not found' ? 404 : 500;
    logError(error, req, 'PUT /api/subscriptions/:id');
    res.status(status).json({ error: error.message });
  }
});

/**
 * DELETE /api/subscriptions/:id
 * Cancel a subscription
 */
router.delete('/subscriptions/:id', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const userId = req.user.id || req.user.username;
    const { reason } = req.body || {};
    const subscription = await subscriptionService.cancelSubscription(req.params.id, userId, reason);
    res.json({ message: 'Subscription cancelled successfully', subscription });
  } catch (error) {
    const status = error.message.includes('not found') ? 404 : 500;
    logError(error, req, 'DELETE /api/subscriptions/:id');
    res.status(status).json({ error: error.message });
  }
});

// ============================================================
// Public Endpoints (no authentication required)
// ============================================================

/**
 * GET /api/public/products
 * Public product catalog (limited info)
 */
router.get('/public/products', async (req, res) => {
  try {
    const result = await productService.getProducts({
      ...req.query,
      status: 'active'
    });

    // Strip sensitive fields for public access
    const publicProducts = result.products.map(p => ({
      name: p.name,
      slug: p.slug,
      shortDescription: p.shortDescription,
      category: p.category,
      pricing: p.pricing,
      features: p.features,
      tags: p.tags,
      targetIndustries: p.targetIndustries,
      sla: p.sla,
      metrics: {
        averageRating: p.metrics.averageRating,
        totalReviews: p.metrics.totalReviews
      }
    }));

    res.json({
      products: publicProducts,
      pagination: result.pagination
    });
  } catch (error) {
    logError(error, req, 'GET /api/public/products');
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

/**
 * GET /api/public/solutions
 * Public solutions catalog (limited info)
 */
router.get('/public/solutions', async (req, res) => {
  try {
    const result = await solutionService.getSolutions({
      ...req.query,
      status: 'active'
    });

    const publicSolutions = result.solutions.map(s => ({
      name: s.name,
      slug: s.slug,
      shortDescription: s.shortDescription,
      targetIndustry: s.targetIndustry,
      pricing: s.pricing,
      useCases: s.useCases,
      roiMetrics: s.roiMetrics,
      featured: s.featured,
      tags: s.tags,
      metrics: {
        averageRating: s.metrics.averageRating,
        totalReviews: s.metrics.totalReviews
      }
    }));

    res.json({
      solutions: publicSolutions,
      pagination: result.pagination
    });
  } catch (error) {
    logError(error, req, 'GET /api/public/solutions');
    res.status(500).json({ error: 'Failed to fetch solutions' });
  }
});

module.exports = router;
