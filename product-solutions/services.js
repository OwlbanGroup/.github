/**
 * Product Solutions Services
 * Business logic for products, solutions, and subscriptions
 */

const { Product, Solution, ProductSubscription } = require('./models');
const { logInfo, logError } = require('../logger');
const crypto = require('crypto');

class ProductService {
  /**
   * Create a new product
   */
  async createProduct(data, userId) {
    try {
      const slug = data.slug || data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

      const existing = await Product.findOne({ slug });
      if (existing) {
        throw new Error('A product with this name already exists');
      }

      const product = new Product({
        ...data,
        slug,
        createdBy: userId
      });

      await product.save();
      logInfo('Product created', { productId: product._id, name: product.name });
      return product;
    } catch (error) {
      logError(error, null, 'ProductService.createProduct');
      throw error;
    }
  }

  /**
   * Get all products with filtering and pagination
   */
  async getProducts(filters = {}) {
    try {
      const {
        category,
        status = 'active',
        industry,
        search,
        tags,
        page = 1,
        limit = 20,
        sortBy = 'createdAt',
        sortOrder = 'desc'
      } = filters;

      const query = {};

      if (status) query.status = status;
      if (category) query.category = category;
      if (industry) query.targetIndustries = { $in: Array.isArray(industry) ? industry : [industry] };
      if (tags) query.tags = { $in: Array.isArray(tags) ? tags : [tags] };
      if (search) {
        query.$or = [
          { name: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { tags: { $regex: search, $options: 'i' } }
        ];
      }

      const skip = (page - 1) * limit;
      const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

      const [products, total] = await Promise.all([
        Product.find(query).sort(sort).skip(skip).limit(limit).lean(),
        Product.countDocuments(query)
      ]);

      return {
        products,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logError(error, null, 'ProductService.getProducts');
      throw error;
    }
  }

  /**
   * Get a single product by ID or slug
   */
  async getProduct(identifier) {
    try {
      let product;
      if (identifier.match(/^[0-9a-fA-F]{24}$/)) {
        product = await Product.findById(identifier).lean();
      } else {
        product = await Product.findOne({ slug: identifier }).lean();
      }

      if (!product) {
        throw new Error('Product not found');
      }

      return product;
    } catch (error) {
      logError(error, null, 'ProductService.getProduct');
      throw error;
    }
  }

  /**
   * Update a product
   */
  async updateProduct(identifier, data) {
    try {
      const query = identifier.match(/^[0-9a-fA-F]{24}$/)
        ? { _id: identifier }
        : { slug: identifier };

      const product = await Product.findOneAndUpdate(
        query,
        { ...data, updatedAt: new Date() },
        { new: true, runValidators: true }
      );

      if (!product) {
        throw new Error('Product not found');
      }

      logInfo('Product updated', { productId: product._id, name: product.name });
      return product;
    } catch (error) {
      logError(error, null, 'ProductService.updateProduct');
      throw error;
    }
  }

  /**
   * Delete a product (soft delete by setting status to retired)
   */
  async deleteProduct(identifier) {
    try {
      const query = identifier.match(/^[0-9a-fA-F]{24}$/)
        ? { _id: identifier }
        : { slug: identifier };

      const product = await Product.findOneAndUpdate(
        query,
        { status: 'retired', updatedAt: new Date() },
        { new: true }
      );

      if (!product) {
        throw new Error('Product not found');
      }

      logInfo('Product retired', { productId: product._id, name: product.name });
      return product;
    } catch (error) {
      logError(error, null, 'ProductService.deleteProduct');
      throw error;
    }
  }

  /**
   * Get products by category
   */
  async getProductsByCategory(category) {
    try {
      return await Product.find({ category, status: 'active' }).sort({ 'metrics.activeSubscriptions': -1 }).lean();
    } catch (error) {
      logError(error, null, 'ProductService.getProductsByCategory');
      throw error;
    }
  }
}

class SolutionService {
  /**
   * Create a new solution
   */
  async createSolution(data, userId) {
    try {
      const slug = data.slug || data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

      const existing = await Solution.findOne({ slug });
      if (existing) {
        throw new Error('A solution with this name already exists');
      }

      // Validate that all referenced products exist
      if (data.products && data.products.length > 0) {
        const productIds = data.products.map(p => p.product);
        const existingProducts = await Product.find({ _id: { $in: productIds } });
        if (existingProducts.length !== productIds.length) {
          throw new Error('One or more referenced products do not exist');
        }
      }

      const solution = new Solution({
        ...data,
        slug,
        createdBy: userId
      });

      await solution.save();
      logInfo('Solution created', { solutionId: solution._id, name: solution.name });
      return solution;
    } catch (error) {
      logError(error, null, 'SolutionService.createSolution');
      throw error;
    }
  }

  /**
   * Get all solutions with filtering and pagination
   */
  async getSolutions(filters = {}) {
    try {
      const {
        targetIndustry,
        status = 'active',
        featured,
        search,
        tags,
        page = 1,
        limit = 20,
        sortBy = 'createdAt',
        sortOrder = 'desc'
      } = filters;

      const query = {};

      if (status) query.status = status;
      if (targetIndustry) query.targetIndustry = targetIndustry;
      if (featured !== undefined) query.featured = featured;
      if (tags) query.tags = { $in: Array.isArray(tags) ? tags : [tags] };
      if (search) {
        query.$or = [
          { name: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { tags: { $regex: search, $options: 'i' } }
        ];
      }

      const skip = (page - 1) * limit;
      const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

      const [solutions, total] = await Promise.all([
        Solution.find(query)
          .populate('products.product', 'name slug category status')
          .sort(sort)
          .skip(skip)
          .limit(limit)
          .lean(),
        Solution.countDocuments(query)
      ]);

      return {
        solutions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logError(error, null, 'SolutionService.getSolutions');
      throw error;
    }
  }

  /**
   * Get a single solution by ID or slug
   */
  async getSolution(identifier) {
    try {
      let solution;
      if (identifier.match(/^[0-9a-fA-F]{24}$/)) {
        solution = await Solution.findById(identifier)
          .populate('products.product')
          .lean();
      } else {
        solution = await Solution.findOne({ slug: identifier })
          .populate('products.product')
          .lean();
      }

      if (!solution) {
        throw new Error('Solution not found');
      }

      return solution;
    } catch (error) {
      logError(error, null, 'SolutionService.getSolution');
      throw error;
    }
  }

  /**
   * Update a solution
   */
  async updateSolution(identifier, data) {
    try {
      const query = identifier.match(/^[0-9a-fA-F]{24}$/)
        ? { _id: identifier }
        : { slug: identifier };

      const solution = await Solution.findOneAndUpdate(
        query,
        { ...data, updatedAt: new Date() },
        { new: true, runValidators: true }
      ).populate('products.product', 'name slug category status');

      if (!solution) {
        throw new Error('Solution not found');
      }

      logInfo('Solution updated', { solutionId: solution._id, name: solution.name });
      return solution;
    } catch (error) {
      logError(error, null, 'SolutionService.updateSolution');
      throw error;
    }
  }

  /**
   * Delete a solution (soft delete)
   */
  async deleteSolution(identifier) {
    try {
      const query = identifier.match(/^[0-9a-fA-F]{24}$/)
        ? { _id: identifier }
        : { slug: identifier };

      const solution = await Solution.findOneAndUpdate(
        query,
        { status: 'retired', updatedAt: new Date() },
        { new: true }
      );

      if (!solution) {
        throw new Error('Solution not found');
      }

      logInfo('Solution retired', { solutionId: solution._id, name: solution.name });
      return solution;
    } catch (error) {
      logError(error, null, 'SolutionService.deleteSolution');
      throw error;
    }
  }

  /**
   * Get recommended solutions based on industry and use case
   */
  async getRecommendations(params = {}) {
    try {
      const { industry, useCase, budget, currentProducts = [] } = params;

      const query = { status: 'active' };

      if (industry) {
        query.$or = [
          { targetIndustry: industry },
          { targetIndustry: 'cross-industry' }
        ];
      }

      let solutions = await Solution.find(query)
        .populate('products.product', 'name slug category status pricing')
        .sort({ featured: -1, 'metrics.averageRating': -1 })
        .lean();

      // Filter by budget if provided
      if (budget) {
        solutions = solutions.filter(s => s.pricing.basePrice <= budget);
      }

      // Filter by use case keyword match
      if (useCase) {
        const useCaseLower = useCase.toLowerCase();
        solutions = solutions.sort((a, b) => {
          const aMatch = a.useCases.some(uc =>
            uc.title.toLowerCase().includes(useCaseLower) ||
            uc.description?.toLowerCase().includes(useCaseLower)
          );
          const bMatch = b.useCases.some(uc =>
            uc.title.toLowerCase().includes(useCaseLower) ||
            uc.description?.toLowerCase().includes(useCaseLower)
          );
          return bMatch - aMatch;
        });
      }

      // Exclude solutions that only contain products the user already has
      if (currentProducts.length > 0) {
        solutions = solutions.filter(s => {
          const solutionProductIds = s.products.map(p =>
            p.product?._id?.toString() || p.product?.toString()
          );
          const hasNewProducts = solutionProductIds.some(id => !currentProducts.includes(id));
          return hasNewProducts;
        });
      }

      // Score and rank solutions
      const scored = solutions.map(solution => {
        let score = 0;

        // Featured bonus
        if (solution.featured) score += 20;

        // Rating score
        score += (solution.metrics.averageRating || 0) * 10;

        // Deployment count score (popularity)
        score += Math.min(solution.metrics.activeDeployments || 0, 50);

        // ROI score
        if (solution.roiMetrics.estimatedSavings > 0) {
          score += 15;
        }
        if (solution.roiMetrics.efficiencyGain > 0) {
          score += solution.roiMetrics.efficiencyGain / 5;
        }

        return { ...solution, recommendationScore: Math.round(score) };
      });

      // Sort by score descending
      scored.sort((a, b) => b.recommendationScore - a.recommendationScore);

      return scored.slice(0, 10);
    } catch (error) {
      logError(error, null, 'SolutionService.getRecommendations');
      throw error;
    }
  }
}

class SubscriptionService {
  /**
   * Create a new subscription
   */
  async createSubscription(data, userId) {
    try {
      // Validate the product or solution exists
      if (data.type === 'product') {
        const product = await Product.findById(data.product);
        if (!product) throw new Error('Product not found');
        if (product.status !== 'active') throw new Error('Product is not available for subscription');

        // Check for existing active subscription
        const existing = await ProductSubscription.findOne({
          userId,
          product: data.product,
          status: { $in: ['active', 'trial'] }
        });
        if (existing) throw new Error('Active subscription already exists for this product');
      } else if (data.type === 'solution') {
        const solution = await Solution.findById(data.solution);
        if (!solution) throw new Error('Solution not found');
        if (solution.status !== 'active') throw new Error('Solution is not available for subscription');

        const existing = await ProductSubscription.findOne({
          userId,
          solution: data.solution,
          status: { $in: ['active', 'trial'] }
        });
        if (existing) throw new Error('Active subscription already exists for this solution');
      } else {
        throw new Error('Invalid subscription type');
      }

      // Generate API key for the subscription
      const apiKey = `ps_${crypto.randomBytes(24).toString('hex')}`;

      const subscription = new ProductSubscription({
        ...data,
        userId,
        configuration: {
          ...data.configuration,
          apiKey
        },
        billing: {
          ...data.billing,
          nextBillingDate: this._calculateNextBillingDate(data.billing?.period || 'monthly')
        }
      });

      await subscription.save();

      // Update product/solution metrics
      if (data.type === 'product') {
        await Product.findByIdAndUpdate(data.product, {
          $inc: { 'metrics.totalSubscriptions': 1, 'metrics.activeSubscriptions': 1 }
        });
      } else {
        await Solution.findByIdAndUpdate(data.solution, {
          $inc: { 'metrics.totalDeployments': 1, 'metrics.activeDeployments': 1 }
        });
      }

      logInfo('Subscription created', { subscriptionId: subscription._id, userId, type: data.type });
      return subscription;
    } catch (error) {
      logError(error, null, 'SubscriptionService.createSubscription');
      throw error;
    }
  }

  /**
   * Get subscriptions for a user
   */
  async getUserSubscriptions(userId, filters = {}) {
    try {
      const { status, type, page = 1, limit = 20 } = filters;

      const query = { userId };
      if (status) query.status = status;
      if (type) query.type = type;

      const skip = (page - 1) * limit;

      const [subscriptions, total] = await Promise.all([
        ProductSubscription.find(query)
          .populate('product', 'name slug category pricing')
          .populate('solution', 'name slug targetIndustry pricing')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        ProductSubscription.countDocuments(query)
      ]);

      return {
        subscriptions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      logError(error, null, 'SubscriptionService.getUserSubscriptions');
      throw error;
    }
  }

  /**
   * Get a single subscription
   */
  async getSubscription(subscriptionId, userId) {
    try {
      const subscription = await ProductSubscription.findOne({
        _id: subscriptionId,
        userId
      })
        .populate('product')
        .populate('solution')
        .lean();

      if (!subscription) {
        throw new Error('Subscription not found');
      }

      return subscription;
    } catch (error) {
      logError(error, null, 'SubscriptionService.getSubscription');
      throw error;
    }
  }

  /**
   * Update a subscription (change tier, billing, etc.)
   */
  async updateSubscription(subscriptionId, userId, data) {
    try {
      const allowedUpdates = ['tier', 'billing', 'configuration', 'status'];
      const updateData = {};

      for (const key of allowedUpdates) {
        if (data[key] !== undefined) {
          updateData[key] = data[key];
        }
      }

      updateData.updatedAt = new Date();

      const subscription = await ProductSubscription.findOneAndUpdate(
        { _id: subscriptionId, userId },
        updateData,
        { new: true, runValidators: true }
      )
        .populate('product', 'name slug category')
        .populate('solution', 'name slug targetIndustry');

      if (!subscription) {
        throw new Error('Subscription not found');
      }

      logInfo('Subscription updated', { subscriptionId, userId });
      return subscription;
    } catch (error) {
      logError(error, null, 'SubscriptionService.updateSubscription');
      throw error;
    }
  }

  /**
   * Cancel a subscription
   */
  async cancelSubscription(subscriptionId, userId, reason) {
    try {
      const subscription = await ProductSubscription.findOneAndUpdate(
        { _id: subscriptionId, userId, status: { $in: ['active', 'trial'] } },
        {
          status: 'cancelled',
          cancelledAt: new Date(),
          cancellationReason: reason,
          updatedAt: new Date()
        },
        { new: true }
      );

      if (!subscription) {
        throw new Error('Subscription not found or already cancelled');
      }

      // Update product/solution metrics
      if (subscription.type === 'product' && subscription.product) {
        await Product.findByIdAndUpdate(subscription.product, {
          $inc: { 'metrics.activeSubscriptions': -1 }
        });
      } else if (subscription.type === 'solution' && subscription.solution) {
        await Solution.findByIdAndUpdate(subscription.solution, {
          $inc: { 'metrics.activeDeployments': -1 }
        });
      }

      logInfo('Subscription cancelled', { subscriptionId, userId, reason });
      return subscription;
    } catch (error) {
      logError(error, null, 'SubscriptionService.cancelSubscription');
      throw error;
    }
  }

  /**
   * Record API usage for a subscription
   */
  async recordUsage(subscriptionId, usageData) {
    try {
      const subscription = await ProductSubscription.findByIdAndUpdate(
        subscriptionId,
        {
          $inc: {
            'usage.apiCalls': usageData.apiCalls || 0,
            'usage.dataProcessed': usageData.dataProcessed || 0
          },
          $set: { 'usage.lastUsed': new Date() },
          $push: {
            'usage.usageHistory': {
              date: new Date(),
              apiCalls: usageData.apiCalls || 0,
              dataProcessed: usageData.dataProcessed || 0
            }
          }
        },
        { new: true }
      );

      return subscription;
    } catch (error) {
      logError(error, null, 'SubscriptionService.recordUsage');
      throw error;
    }
  }

  /**
   * Get usage analytics for a subscription
   */
  async getUsageAnalytics(subscriptionId, userId) {
    try {
      const subscription = await ProductSubscription.findOne({
        _id: subscriptionId,
        userId
      }).lean();

      if (!subscription) {
        throw new Error('Subscription not found');
      }

      const history = subscription.usage.usageHistory || [];
      const last30Days = history.filter(h =>
        new Date(h.date) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      );

      return {
        subscriptionId,
        totalApiCalls: subscription.usage.apiCalls,
        totalDataProcessed: subscription.usage.dataProcessed,
        lastUsed: subscription.usage.lastUsed,
        last30Days: {
          apiCalls: last30Days.reduce((sum, h) => sum + (h.apiCalls || 0), 0),
          dataProcessed: last30Days.reduce((sum, h) => sum + (h.dataProcessed || 0), 0),
          dailyAverage: last30Days.length > 0
            ? Math.round(last30Days.reduce((sum, h) => sum + (h.apiCalls || 0), 0) / last30Days.length)
            : 0
        },
        history: last30Days
      };
    } catch (error) {
      logError(error, null, 'SubscriptionService.getUsageAnalytics');
      throw error;
    }
  }

  /**
   * Calculate next billing date
   */
  _calculateNextBillingDate(period) {
    const now = new Date();
    if (period === 'annually') {
      return new Date(now.setFullYear(now.getFullYear() + 1));
    }
    return new Date(now.setMonth(now.getMonth() + 1));
  }
}

/**
 * Seed initial product and solution data
 */
async function seedProductSolutions() {
  try {
    const productCount = await Product.countDocuments();
    if (productCount > 0) {
      logInfo('Product solutions data already seeded');
      return;
    }

    logInfo('Seeding product solutions data...');

    // Seed Products
    const products = await Product.insertMany([
      {
        name: 'Market Data Pro',
        slug: 'market-data-pro',
        description: 'Real-time and historical market data feeds with comprehensive coverage of global equities, fixed income, commodities, and forex markets. Powered by Alpha Vantage and Yahoo Finance integrations.',
        shortDescription: 'Enterprise-grade real-time market data feeds',
        category: 'financial-data',
        features: [
          { name: 'Real-time Stock Quotes', description: 'Live price updates for global equities', tier: 'free' },
          { name: 'Historical Data', description: 'Up to 20 years of historical price data', tier: 'starter' },
          { name: 'Options Chain Data', description: 'Complete options chain with Greeks', tier: 'professional' },
          { name: 'Custom Data Feeds', description: 'Tailored data feeds for specific needs', tier: 'enterprise' }
        ],
        pricing: {
          model: 'tiered',
          currency: 'USD',
          tiers: [
            { name: 'free', price: 0, billingPeriod: 'monthly', limits: { apiCalls: 500, users: 1, dataRetention: 7 }, features: ['Basic stock quotes', '5 API calls/min'] },
            { name: 'starter', price: 49, billingPeriod: 'monthly', limits: { apiCalls: 10000, users: 5, dataRetention: 30 }, features: ['Historical data', '30 API calls/min'] },
            { name: 'professional', price: 199, billingPeriod: 'monthly', limits: { apiCalls: 100000, users: 25, dataRetention: 365 }, features: ['Options data', 'WebSocket feeds', '100 API calls/min'] },
            { name: 'enterprise', price: 999, billingPeriod: 'monthly', limits: { apiCalls: -1, users: -1, dataRetention: 730 }, features: ['Unlimited access', 'Custom feeds', 'Dedicated support'] }
          ]
        },
        integrations: [
          { name: 'Alpha Vantage', type: 'api', description: 'Primary market data provider' },
          { name: 'Yahoo Finance', type: 'api', description: 'Secondary market data provider' },
          { name: 'WebSocket', type: 'native', description: 'Real-time streaming via WebSocket' }
        ],
        status: 'active',
        tags: ['market-data', 'stocks', 'real-time', 'financial'],
        targetIndustries: ['banking', 'fintech', 'asset-management', 'all'],
        sla: { uptime: 99.95, responseTime: 100, supportLevel: 'premium' }
      },
      {
        name: 'AI Analytics Engine',
        slug: 'ai-analytics-engine',
        description: 'Multi-platform AI analytics engine integrating OpenAI GPT-4, Google Vertex AI, Azure OpenAI, and Hugging Face models for comprehensive text analysis, sentiment detection, and predictive analytics.',
        shortDescription: 'Multi-platform AI analytics and predictions',
        category: 'ai-services',
        features: [
          { name: 'Sentiment Analysis', description: 'Real-time sentiment analysis of financial news', tier: 'free' },
          { name: 'Text Generation', description: 'AI-powered report and summary generation', tier: 'starter' },
          { name: 'Predictive Analytics', description: 'ML-based market predictions', tier: 'professional' },
          { name: 'Custom Model Training', description: 'Fine-tune models on your data', tier: 'enterprise' }
        ],
        pricing: {
          model: 'tiered',
          currency: 'USD',
          tiers: [
            { name: 'free', price: 0, billingPeriod: 'monthly', limits: { apiCalls: 100, users: 1, dataRetention: 7 }, features: ['Basic sentiment analysis'] },
            { name: 'starter', price: 99, billingPeriod: 'monthly', limits: { apiCalls: 5000, users: 5, dataRetention: 30 }, features: ['Text generation', 'Code completion'] },
            { name: 'professional', price: 499, billingPeriod: 'monthly', limits: { apiCalls: 50000, users: 25, dataRetention: 365 }, features: ['Predictive analytics', 'RAG queries', 'Multi-model access'] },
            { name: 'enterprise', price: 2499, billingPeriod: 'monthly', limits: { apiCalls: -1, users: -1, dataRetention: 730 }, features: ['Custom model training', 'Dedicated GPU', 'Priority inference'] }
          ]
        },
        integrations: [
          { name: 'OpenAI', type: 'api', description: 'GPT-4 and DALL-E integration' },
          { name: 'Google Vertex AI', type: 'api', description: 'Google Cloud AI platform' },
          { name: 'Azure OpenAI', type: 'api', description: 'Microsoft Azure AI services' },
          { name: 'Hugging Face', type: 'api', description: 'Open-source model hub' }
        ],
        status: 'active',
        tags: ['ai', 'machine-learning', 'analytics', 'nlp', 'predictions'],
        targetIndustries: ['banking', 'fintech', 'insurance', 'technology', 'all'],
        sla: { uptime: 99.9, responseTime: 500, supportLevel: 'premium' }
      },
      {
        name: 'GPU Cloud Compute',
        slug: 'gpu-cloud-compute',
        description: 'NVIDIA GPU cloud infrastructure for AI model training, inference, and deployment. Access to A100, H100, and Grace Blackwell GPUs with real-time monitoring and auto-scaling.',
        shortDescription: 'NVIDIA GPU cloud for AI workloads',
        category: 'cloud-infrastructure',
        features: [
          { name: 'GPU Monitoring', description: 'Real-time GPU utilization and health metrics', tier: 'free' },
          { name: 'Model Inference', description: 'Run inference on cloud GPUs', tier: 'starter' },
          { name: 'Model Training', description: 'Train custom models on GPU clusters', tier: 'professional' },
          { name: 'Auto-scaling', description: 'Automatic GPU scaling based on demand', tier: 'enterprise' }
        ],
        pricing: {
          model: 'usage-based',
          currency: 'USD',
          tiers: [
            { name: 'free', price: 0, billingPeriod: 'monthly', limits: { apiCalls: 50, users: 1, storage: 1 }, features: ['GPU monitoring dashboard'] },
            { name: 'starter', price: 149, billingPeriod: 'monthly', limits: { apiCalls: 1000, users: 5, storage: 50 }, features: ['A100 inference', '50GB storage'] },
            { name: 'professional', price: 799, billingPeriod: 'monthly', limits: { apiCalls: 10000, users: 25, storage: 500 }, features: ['H100 access', 'Model training', '500GB storage'] },
            { name: 'enterprise', price: 4999, billingPeriod: 'monthly', limits: { apiCalls: -1, users: -1, storage: 5000 }, features: ['Grace Blackwell', 'Auto-scaling', 'Dedicated cluster'] }
          ]
        },
        integrations: [
          { name: 'NVIDIA NGC', type: 'api', description: 'NVIDIA GPU Cloud catalog' },
          { name: 'Docker', type: 'native', description: 'Container-based deployment' },
          { name: 'Kubernetes', type: 'native', description: 'Orchestrated GPU workloads' }
        ],
        status: 'active',
        tags: ['gpu', 'nvidia', 'cloud', 'infrastructure', 'ai-training'],
        targetIndustries: ['technology', 'fintech', 'healthcare', 'all'],
        sla: { uptime: 99.99, responseTime: 50, supportLevel: 'dedicated' }
      },
      {
        name: 'Banking Connect',
        slug: 'banking-connect',
        description: 'Secure banking data integration via Plaid for transaction monitoring, account aggregation, and financial insights. PCI-DSS compliant with real-time transaction feeds.',
        shortDescription: 'Secure banking data integration via Plaid',
        category: 'banking',
        features: [
          { name: 'Account Linking', description: 'Connect bank accounts securely via Plaid Link', tier: 'starter' },
          { name: 'Transaction History', description: 'Access up to 24 months of transaction data', tier: 'starter' },
          { name: 'Real-time Alerts', description: 'Instant notifications for transactions', tier: 'professional' },
          { name: 'Custom Categorization', description: 'AI-powered transaction categorization', tier: 'enterprise' }
        ],
        pricing: {
          model: 'tiered',
          currency: 'USD',
          tiers: [
            { name: 'starter', price: 79, billingPeriod: 'monthly', limits: { apiCalls: 5000, users: 10, dataRetention: 90 }, features: ['Account linking', 'Transaction history'] },
            { name: 'professional', price: 299, billingPeriod: 'monthly', limits: { apiCalls: 50000, users: 50, dataRetention: 365 }, features: ['Real-time alerts', 'Balance monitoring'] },
            { name: 'enterprise', price: 1499, billingPeriod: 'monthly', limits: { apiCalls: -1, users: -1, dataRetention: 730 }, features: ['Custom categorization', 'Compliance reporting', 'Dedicated support'] }
          ]
        },
        integrations: [
          { name: 'Plaid', type: 'api', description: 'Banking data aggregation' },
          { name: 'Webhook', type: 'webhook', description: 'Real-time transaction webhooks' }
        ],
        status: 'active',
        tags: ['banking', 'plaid', 'transactions', 'accounts', 'pci-dss'],
        targetIndustries: ['banking', 'fintech', 'insurance'],
        sla: { uptime: 99.99, responseTime: 150, supportLevel: 'premium' }
      },
      {
        name: 'Compliance Shield',
        slug: 'compliance-shield',
        description: 'Automated compliance monitoring and reporting for financial regulations including SOX, PCI-DSS, GDPR, and Basel III. Real-time risk assessment and audit trail management.',
        shortDescription: 'Automated financial compliance monitoring',
        category: 'compliance',
        features: [
          { name: 'Audit Trail', description: 'Complete audit trail for all transactions', tier: 'starter' },
          { name: 'Regulatory Reports', description: 'Automated compliance report generation', tier: 'professional' },
          { name: 'Risk Scoring', description: 'AI-powered risk assessment', tier: 'professional' },
          { name: 'Custom Policies', description: 'Define and enforce custom compliance policies', tier: 'enterprise' }
        ],
        pricing: {
          model: 'tiered',
          currency: 'USD',
          tiers: [
            { name: 'starter', price: 199, billingPeriod: 'monthly', limits: { apiCalls: 10000, users: 10, dataRetention: 365 }, features: ['Basic audit trail', 'Standard reports'] },
            { name: 'professional', price: 699, billingPeriod: 'monthly', limits: { apiCalls: 100000, users: 50, dataRetention: 730 }, features: ['Regulatory reports', 'Risk scoring', 'Alert system'] },
            { name: 'enterprise', price: 2999, billingPeriod: 'monthly', limits: { apiCalls: -1, users: -1, dataRetention: 2555 }, features: ['Custom policies', 'Multi-jurisdiction', 'Dedicated compliance officer'] }
          ]
        },
        status: 'active',
        tags: ['compliance', 'regulation', 'audit', 'risk', 'sox', 'pci-dss', 'gdpr'],
        targetIndustries: ['banking', 'fintech', 'insurance', 'asset-management'],
        sla: { uptime: 99.99, responseTime: 200, supportLevel: 'dedicated' }
      },
      {
        name: 'Payment Gateway Pro',
        slug: 'payment-gateway-pro',
        description: 'Enterprise payment processing with support for ACH, wire transfers, real-time payments, and cross-border transactions. Built on J.P. Morgan Payments infrastructure.',
        shortDescription: 'Enterprise payment processing gateway',
        category: 'payments',
        features: [
          { name: 'ACH Payments', description: 'Automated Clearing House payment processing', tier: 'starter' },
          { name: 'Wire Transfers', description: 'Domestic and international wire transfers', tier: 'professional' },
          { name: 'Real-time Payments', description: 'Instant payment settlement', tier: 'professional' },
          { name: 'Cross-border', description: 'Multi-currency cross-border payments', tier: 'enterprise' }
        ],
        pricing: {
          model: 'tiered',
          currency: 'USD',
          tiers: [
            { name: 'starter', price: 99, billingPeriod: 'monthly', limits: { apiCalls: 10000, users: 10 }, features: ['ACH payments', 'Basic reporting'] },
            { name: 'professional', price: 499, billingPeriod: 'monthly', limits: { apiCalls: 100000, users: 50 }, features: ['Wire transfers', 'Real-time payments', 'Advanced reporting'] },
            { name: 'enterprise', price: 2499, billingPeriod: 'monthly', limits: { apiCalls: -1, users: -1 }, features: ['Cross-border', 'Multi-currency', 'Custom settlement'] }
          ]
        },
        status: 'active',
        tags: ['payments', 'ach', 'wire', 'real-time', 'cross-border'],
        targetIndustries: ['banking', 'fintech', 'retail', 'all'],
        sla: { uptime: 99.999, responseTime: 100, supportLevel: 'dedicated' }
      }
    ]);

    logInfo(`Seeded ${products.length} products`);

    // Seed Solutions
    const solutions = await Solution.insertMany([
      {
        name: 'Digital Banking Suite',
        slug: 'digital-banking-suite',
        description: 'Complete digital banking solution combining real-time market data, banking connectivity, payment processing, and AI-powered analytics. Designed for modern banks and fintechs looking to digitize their operations.',
        shortDescription: 'End-to-end digital banking platform',
        products: [
          { product: products[0]._id, tier: 'professional' },
          { product: products[3]._id, tier: 'professional' },
          { product: products[5]._id, tier: 'professional' },
          { product: products[1]._id, tier: 'starter' }
        ],
        targetIndustry: 'banking',
        useCases: [
          {
            title: 'Digital Account Opening',
            description: 'Streamline customer onboarding with automated KYC and instant account creation',
            benefits: ['50% faster onboarding', 'Reduced manual review', 'Better customer experience'],
            implementationTime: '4-6 weeks'
          },
          {
            title: 'Real-time Transaction Monitoring',
            description: 'Monitor all transactions in real-time with AI-powered fraud detection',
            benefits: ['99.9% fraud detection rate', 'Real-time alerts', 'Reduced false positives'],
            implementationTime: '2-4 weeks'
          },
          {
            title: 'Personalized Financial Insights',
            description: 'Deliver AI-driven financial insights and recommendations to customers',
            benefits: ['Increased engagement', 'Higher product adoption', 'Better retention'],
            implementationTime: '6-8 weeks'
          }
        ],
        roiMetrics: {
          estimatedSavings: 500000,
          savingsPeriod: 'annually',
          implementationCost: 150000,
          timeToValue: '3 months',
          efficiencyGain: 40,
          riskReduction: 35
        },
        pricing: {
          basePrice: 2499,
          currency: 'USD',
          billingPeriod: 'monthly',
          discount: 15
        },
        requirements: {
          technical: ['Node.js 18+', 'MongoDB 6+', 'Redis 7+'],
          compliance: ['PCI-DSS Level 1', 'SOC 2 Type II'],
          infrastructure: ['Minimum 4 CPU cores', '16GB RAM', 'SSD storage']
        },
        support: {
          level: 'premium',
          channels: ['email', 'phone', 'chat', 'dedicated-manager'],
          responseTime: '< 2 hours'
        },
        status: 'active',
        featured: true,
        tags: ['banking', 'digital', 'payments', 'analytics', 'comprehensive']
      },
      {
        name: 'AI-Powered Trading Platform',
        slug: 'ai-powered-trading-platform',
        description: 'Advanced trading platform combining real-time market data, GPU-accelerated AI analytics, and predictive models. Built for quantitative trading firms and asset managers.',
        shortDescription: 'GPU-accelerated AI trading analytics',
        products: [
          { product: products[0]._id, tier: 'enterprise' },
          { product: products[1]._id, tier: 'enterprise' },
          { product: products[2]._id, tier: 'professional' }
        ],
        targetIndustry: 'asset-management',
        useCases: [
          {
            title: 'Algorithmic Trading',
            description: 'Deploy AI-driven trading strategies with real-time market data and GPU-accelerated backtesting',
            benefits: ['Sub-millisecond latency', 'Multi-asset support', 'Automated execution'],
            implementationTime: '8-12 weeks'
          },
          {
            title: 'Portfolio Optimization',
            description: 'AI-powered portfolio construction and rebalancing using modern portfolio theory and ML',
            benefits: ['Improved risk-adjusted returns', 'Automated rebalancing', 'Factor analysis'],
            implementationTime: '4-6 weeks'
          },
          {
            title: 'Market Sentiment Analysis',
            description: 'Real-time NLP analysis of news, social media, and earnings calls for trading signals',
            benefits: ['Early signal detection', 'Multi-source analysis', 'Quantified sentiment scores'],
            implementationTime: '3-4 weeks'
          }
        ],
        roiMetrics: {
          estimatedSavings: 1200000,
          savingsPeriod: 'annually',
          implementationCost: 350000,
          timeToValue: '6 months',
          efficiencyGain: 60,
          riskReduction: 25
        },
        pricing: {
          basePrice: 7999,
          currency: 'USD',
          billingPeriod: 'monthly',
          discount: 10
        },
        requirements: {
          technical: ['Node.js 18+', 'NVIDIA GPU (A100+)', 'MongoDB 6+', 'Redis 7+'],
          compliance: ['SEC Rule 15c3-5', 'MiFID II'],
          infrastructure: ['Minimum 16 CPU cores', '64GB RAM', 'NVMe SSD', 'Low-latency network']
        },
        support: {
          level: 'dedicated',
          channels: ['email', 'phone', 'chat', 'dedicated-manager', 'on-site'],
          responseTime: '< 30 minutes'
        },
        status: 'active',
        featured: true,
        tags: ['trading', 'ai', 'gpu', 'quantitative', 'asset-management']
      },
      {
        name: 'Fintech Compliance Accelerator',
        slug: 'fintech-compliance-accelerator',
        description: 'Comprehensive compliance solution for fintech companies combining automated monitoring, banking connectivity, and AI-powered risk assessment. Accelerate regulatory compliance from months to weeks.',
        shortDescription: 'Fast-track fintech regulatory compliance',
        products: [
          { product: products[4]._id, tier: 'professional' },
          { product: products[3]._id, tier: 'professional' },
          { product: products[1]._id, tier: 'starter' }
        ],
        targetIndustry: 'fintech',
        useCases: [
          {
            title: 'AML/KYC Automation',
            description: 'Automate anti-money laundering checks and know-your-customer verification',
            benefits: ['90% reduction in manual review', 'Real-time screening', 'Regulatory compliance'],
            implementationTime: '3-5 weeks'
          },
          {
            title: 'Transaction Monitoring',
            description: 'AI-powered suspicious activity detection and reporting',
            benefits: ['Reduced false positives by 70%', 'Automated SAR filing', 'Pattern detection'],
            implementationTime: '4-6 weeks'
          }
        ],
        roiMetrics: {
          estimatedSavings: 300000,
          savingsPeriod: 'annually',
          implementationCost: 80000,
          timeToValue: '2 months',
          efficiencyGain: 55,
          riskReduction: 45
        },
        pricing: {
          basePrice: 1499,
          currency: 'USD',
          billingPeriod: 'monthly',
          discount: 20
        },
        requirements: {
          technical: ['Node.js 18+', 'MongoDB 6+'],
          compliance: ['SOC 2 Type II', 'PCI-DSS'],
          infrastructure: ['Minimum 4 CPU cores', '16GB RAM']
        },
        support: {
          level: 'premium',
          channels: ['email', 'phone', 'chat'],
          responseTime: '< 4 hours'
        },
        status: 'active',
        featured: false,
        tags: ['compliance', 'fintech', 'aml', 'kyc', 'regulation']
      },
      {
        name: 'Healthcare Financial Analytics',
        slug: 'healthcare-financial-analytics',
        description: 'Specialized financial analytics solution for healthcare organizations combining market data, AI analytics, and compliance monitoring tailored for healthcare industry regulations.',
        shortDescription: 'Financial analytics for healthcare',
        products: [
          { product: products[0]._id, tier: 'professional' },
          { product: products[1]._id, tier: 'professional' },
          { product: products[4]._id, tier: 'starter' }
        ],
        targetIndustry: 'healthcare',
        useCases: [
          {
            title: 'Revenue Cycle Optimization',
            description: 'AI-powered revenue cycle management and claims analytics',
            benefits: ['15% improvement in collections', 'Reduced denial rates', 'Faster processing'],
            implementationTime: '6-8 weeks'
          },
          {
            title: 'HIPAA Compliance Monitoring',
            description: 'Automated HIPAA compliance monitoring and reporting',
            benefits: ['Continuous monitoring', 'Automated reporting', 'Risk assessment'],
            implementationTime: '3-4 weeks'
          }
        ],
        roiMetrics: {
          estimatedSavings: 400000,
          savingsPeriod: 'annually',
          implementationCost: 120000,
          timeToValue: '4 months',
          efficiencyGain: 35,
          riskReduction: 40
        },
        pricing: {
          basePrice: 1999,
          currency: 'USD',
          billingPeriod: 'monthly',
          discount: 10
        },
        requirements: {
          technical: ['Node.js 18+', 'MongoDB 6+'],
          compliance: ['HIPAA', 'SOC 2 Type II'],
          infrastructure: ['Minimum 8 CPU cores', '32GB RAM']
        },
        support: {
          level: 'premium',
          channels: ['email', 'phone', 'chat', 'dedicated-manager'],
          responseTime: '< 2 hours'
        },
        status: 'active',
        featured: false,
        tags: ['healthcare', 'analytics', 'hipaa', 'revenue-cycle', 'compliance']
      }
    ]);

    logInfo(`Seeded ${solutions.length} solutions`);
    return { products, solutions };
  } catch (error) {
    logError(error, null, 'seedProductSolutions');
    throw error;
  }
}

module.exports = {
  ProductService,
  SolutionService,
  SubscriptionService,
  seedProductSolutions
};
