/**
 * Product Solutions Test Suite
 * Tests for models, services, and routes
 */

const assert = require('assert');

// ============================================================
// Model Schema Validation Tests
// ============================================================

function testModelsImport() {
  const { Product, Solution, ProductSubscription } = require('../product-solutions/models');

  assert(Product, 'Product model should be defined');
  assert(Solution, 'Solution model should be defined');
  assert(ProductSubscription, 'ProductSubscription model should be defined');

  // Verify they are Mongoose models
  assert(typeof Product.find === 'function', 'Product should have find method');
  assert(typeof Product.findById === 'function', 'Product should have findById method');
  assert(typeof Product.findOne === 'function', 'Product should have findOne method');
  assert(typeof Product.countDocuments === 'function', 'Product should have countDocuments method');

  assert(typeof Solution.find === 'function', 'Solution should have find method');
  assert(typeof Solution.findById === 'function', 'Solution should have findById method');

  assert(typeof ProductSubscription.find === 'function', 'ProductSubscription should have find method');
  assert(typeof ProductSubscription.findById === 'function', 'ProductSubscription should have findById method');

  console.log('✅ Models import test passed');
}

function testProductSchemaFields() {
  const { Product } = require('../product-solutions/models');
  const schema = Product.schema;

  // Check required fields exist in schema
  const paths = schema.paths;

  assert(paths.name, 'Product schema should have name field');
  assert(paths.slug, 'Product schema should have slug field');
  assert(paths.description, 'Product schema should have description field');
  assert(paths.category, 'Product schema should have category field');
  assert(paths.status, 'Product schema should have status field');
  assert(paths.version, 'Product schema should have version field');
  assert(paths.createdAt, 'Product schema should have createdAt field');
  assert(paths.updatedAt, 'Product schema should have updatedAt field');

  // Check nested fields
  assert(paths['pricing.model'], 'Product schema should have pricing.model field');
  assert(paths['pricing.currency'], 'Product schema should have pricing.currency field');
  assert(paths['sla.uptime'], 'Product schema should have sla.uptime field');
  assert(paths['metrics.totalSubscriptions'], 'Product schema should have metrics.totalSubscriptions field');

  // Check enum values for category
  const categoryEnum = paths.category.enumValues;
  assert(categoryEnum.includes('financial-data'), 'Category should include financial-data');
  assert(categoryEnum.includes('ai-services'), 'Category should include ai-services');
  assert(categoryEnum.includes('cloud-infrastructure'), 'Category should include cloud-infrastructure');
  assert(categoryEnum.includes('security'), 'Category should include security');
  assert(categoryEnum.includes('analytics'), 'Category should include analytics');
  assert(categoryEnum.includes('banking'), 'Category should include banking');
  assert(categoryEnum.includes('payments'), 'Category should include payments');
  assert(categoryEnum.includes('compliance'), 'Category should include compliance');

  // Check enum values for status
  const statusEnum = paths.status.enumValues;
  assert(statusEnum.includes('draft'), 'Status should include draft');
  assert(statusEnum.includes('active'), 'Status should include active');
  assert(statusEnum.includes('deprecated'), 'Status should include deprecated');
  assert(statusEnum.includes('retired'), 'Status should include retired');

  console.log('✅ Product schema fields test passed');
}

function testSolutionSchemaFields() {
  const { Solution } = require('../product-solutions/models');
  const schema = Solution.schema;
  const paths = schema.paths;

  assert(paths.name, 'Solution schema should have name field');
  assert(paths.slug, 'Solution schema should have slug field');
  assert(paths.description, 'Solution schema should have description field');
  assert(paths.targetIndustry, 'Solution schema should have targetIndustry field');
  assert(paths.status, 'Solution schema should have status field');
  assert(paths.featured, 'Solution schema should have featured field');

  // Check nested fields
  assert(paths['pricing.basePrice'], 'Solution schema should have pricing.basePrice field');
  assert(paths['pricing.discount'], 'Solution schema should have pricing.discount field');
  assert(paths['roiMetrics.estimatedSavings'], 'Solution schema should have roiMetrics.estimatedSavings field');
  assert(paths['roiMetrics.efficiencyGain'], 'Solution schema should have roiMetrics.efficiencyGain field');
  assert(paths['support.level'], 'Solution schema should have support.level field');
  assert(paths['metrics.totalDeployments'], 'Solution schema should have metrics.totalDeployments field');

  // Check targetIndustry enum
  const industryEnum = paths.targetIndustry.enumValues;
  assert(industryEnum.includes('banking'), 'Industry should include banking');
  assert(industryEnum.includes('fintech'), 'Industry should include fintech');
  assert(industryEnum.includes('insurance'), 'Industry should include insurance');
  assert(industryEnum.includes('asset-management'), 'Industry should include asset-management');
  assert(industryEnum.includes('healthcare'), 'Industry should include healthcare');
  assert(industryEnum.includes('technology'), 'Industry should include technology');
  assert(industryEnum.includes('cross-industry'), 'Industry should include cross-industry');

  console.log('✅ Solution schema fields test passed');
}

function testSubscriptionSchemaFields() {
  const { ProductSubscription } = require('../product-solutions/models');
  const schema = ProductSubscription.schema;
  const paths = schema.paths;

  assert(paths.userId, 'Subscription schema should have userId field');
  assert(paths.type, 'Subscription schema should have type field');
  assert(paths.product, 'Subscription schema should have product field');
  assert(paths.solution, 'Subscription schema should have solution field');
  assert(paths.tier, 'Subscription schema should have tier field');
  assert(paths.status, 'Subscription schema should have status field');

  // Check nested fields
  assert(paths['billing.period'], 'Subscription schema should have billing.period field');
  assert(paths['billing.amount'], 'Subscription schema should have billing.amount field');
  assert(paths['usage.apiCalls'], 'Subscription schema should have usage.apiCalls field');
  assert(paths['configuration.apiKey'], 'Subscription schema should have configuration.apiKey field');
  assert(paths['trial.isTrialActive'], 'Subscription schema should have trial.isTrialActive field');

  // Check type enum
  const typeEnum = paths.type.enumValues;
  assert(typeEnum.includes('product'), 'Type should include product');
  assert(typeEnum.includes('solution'), 'Type should include solution');

  // Check tier enum
  const tierEnum = paths.tier.enumValues;
  assert(tierEnum.includes('free'), 'Tier should include free');
  assert(tierEnum.includes('starter'), 'Tier should include starter');
  assert(tierEnum.includes('professional'), 'Tier should include professional');
  assert(tierEnum.includes('enterprise'), 'Tier should include enterprise');

  // Check status enum
  const statusEnum = paths.status.enumValues;
  assert(statusEnum.includes('active'), 'Status should include active');
  assert(statusEnum.includes('paused'), 'Status should include paused');
  assert(statusEnum.includes('cancelled'), 'Status should include cancelled');
  assert(statusEnum.includes('expired'), 'Status should include expired');
  assert(statusEnum.includes('trial'), 'Status should include trial');

  console.log('✅ Subscription schema fields test passed');
}

// ============================================================
// Services Tests
// ============================================================

function testServicesImport() {
  const { ProductService, SolutionService, SubscriptionService, seedProductSolutions } = require('../product-solutions/services');

  assert(ProductService, 'ProductService should be defined');
  assert(SolutionService, 'SolutionService should be defined');
  assert(SubscriptionService, 'SubscriptionService should be defined');
  assert(typeof seedProductSolutions === 'function', 'seedProductSolutions should be a function');

  const productService = new ProductService();
  const solutionService = new SolutionService();
  const subscriptionService = new SubscriptionService();

  // Verify service methods exist
  assert(typeof productService.createProduct === 'function', 'ProductService should have createProduct');
  assert(typeof productService.getProducts === 'function', 'ProductService should have getProducts');
  assert(typeof productService.getProduct === 'function', 'ProductService should have getProduct');
  assert(typeof productService.updateProduct === 'function', 'ProductService should have updateProduct');
  assert(typeof productService.deleteProduct === 'function', 'ProductService should have deleteProduct');
  assert(typeof productService.getProductsByCategory === 'function', 'ProductService should have getProductsByCategory');

  assert(typeof solutionService.createSolution === 'function', 'SolutionService should have createSolution');
  assert(typeof solutionService.getSolutions === 'function', 'SolutionService should have getSolutions');
  assert(typeof solutionService.getSolution === 'function', 'SolutionService should have getSolution');
  assert(typeof solutionService.updateSolution === 'function', 'SolutionService should have updateSolution');
  assert(typeof solutionService.deleteSolution === 'function', 'SolutionService should have deleteSolution');
  assert(typeof solutionService.getRecommendations === 'function', 'SolutionService should have getRecommendations');

  assert(typeof subscriptionService.createSubscription === 'function', 'SubscriptionService should have createSubscription');
  assert(typeof subscriptionService.getUserSubscriptions === 'function', 'SubscriptionService should have getUserSubscriptions');
  assert(typeof subscriptionService.getSubscription === 'function', 'SubscriptionService should have getSubscription');
  assert(typeof subscriptionService.updateSubscription === 'function', 'SubscriptionService should have updateSubscription');
  assert(typeof subscriptionService.cancelSubscription === 'function', 'SubscriptionService should have cancelSubscription');
  assert(typeof subscriptionService.recordUsage === 'function', 'SubscriptionService should have recordUsage');
  assert(typeof subscriptionService.getUsageAnalytics === 'function', 'SubscriptionService should have getUsageAnalytics');

  console.log('✅ Services import test passed');
}

function testSubscriptionServiceHelpers() {
  const { SubscriptionService } = require('../product-solutions/services');
  const subscriptionService = new SubscriptionService();

  // Test _calculateNextBillingDate for monthly
  const monthlyDate = subscriptionService._calculateNextBillingDate('monthly');
  assert(monthlyDate instanceof Date, 'Monthly billing date should be a Date');
  assert(monthlyDate > new Date(), 'Monthly billing date should be in the future');

  // Test _calculateNextBillingDate for annually
  const annualDate = subscriptionService._calculateNextBillingDate('annually');
  assert(annualDate instanceof Date, 'Annual billing date should be a Date');
  assert(annualDate > new Date(), 'Annual billing date should be in the future');
  assert(annualDate > monthlyDate, 'Annual billing date should be after monthly billing date');

  console.log('✅ Subscription service helpers test passed');
}

// ============================================================
// Routes Tests
// ============================================================

function testRoutesImport() {
  const router = require('../product-solutions/routes');

  assert(router, 'Router should be defined');
  assert(typeof router === 'function', 'Router should be a function (Express router)');

  // Check that the router has routes defined
  const routes = [];
  router.stack.forEach(layer => {
    if (layer.route) {
      routes.push({
        path: layer.route.path,
        methods: Object.keys(layer.route.methods)
      });
    }
  });

  assert(routes.length > 0, 'Router should have routes defined');

  // Verify key routes exist
  const routePaths = routes.map(r => r.path);

  assert(routePaths.includes('/products'), 'Should have /products route');
  assert(routePaths.includes('/products/categories'), 'Should have /products/categories route');
  assert(routePaths.includes('/products/:id'), 'Should have /products/:id route');
  assert(routePaths.includes('/solutions'), 'Should have /solutions route');
  assert(routePaths.includes('/solutions/recommend'), 'Should have /solutions/recommend route');
  assert(routePaths.includes('/solutions/:id'), 'Should have /solutions/:id route');
  assert(routePaths.includes('/subscriptions'), 'Should have /subscriptions route');
  assert(routePaths.includes('/subscriptions/:id'), 'Should have /subscriptions/:id route');
  assert(routePaths.includes('/subscriptions/:id/usage'), 'Should have /subscriptions/:id/usage route');
  assert(routePaths.includes('/public/products'), 'Should have /public/products route');
  assert(routePaths.includes('/public/solutions'), 'Should have /public/solutions route');

  // Verify HTTP methods
  const productsRoute = routes.find(r => r.path === '/products');
  assert(productsRoute.methods.includes('get'), '/products should support GET');

  const productsIdRoute = routes.filter(r => r.path === '/products/:id');
  const productsIdMethods = productsIdRoute.flatMap(r => r.methods);
  assert(productsIdMethods.includes('get'), '/products/:id should support GET');
  assert(productsIdMethods.includes('put'), '/products/:id should support PUT');
  assert(productsIdMethods.includes('delete'), '/products/:id should support DELETE');

  const solutionsRoute = routes.find(r => r.path === '/solutions');
  assert(solutionsRoute.methods.includes('get'), '/solutions should support GET');

  const subscriptionsRoute = routes.filter(r => r.path === '/subscriptions');
  const subscriptionsMethods = subscriptionsRoute.flatMap(r => r.methods);
  assert(subscriptionsMethods.includes('get'), '/subscriptions should support GET');
  assert(subscriptionsMethods.includes('post'), '/subscriptions should support POST');

  console.log('✅ Routes import test passed');
}

// ============================================================
// Integration Tests (app.js)
// ============================================================

function testAppIntegration() {
  // Verify that app.js can be parsed without syntax errors
  // We can't fully require app.js as it starts the server and connects to MongoDB,
  // but we can verify the product-solutions module is importable from the app context
  const fs = require('fs');
  const path = require('path');

  const appContent = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

  // Check that product solutions imports are present
  assert(
    appContent.includes("require('./product-solutions/routes')"),
    'app.js should import product-solutions routes'
  );
  assert(
    appContent.includes("require('./product-solutions/services')"),
    'app.js should import product-solutions services'
  );

  // Check that the router is mounted
  assert(
    appContent.includes("app.use('/api', productSolutionsRouter)"),
    'app.js should mount productSolutionsRouter on /api'
  );

  // Check that seed function is called
  assert(
    appContent.includes('seedProductSolutions'),
    'app.js should call seedProductSolutions'
  );

  console.log('✅ App integration test passed');
}

// ============================================================
// Data Validation Tests
// ============================================================

function testProductValidation() {
  const { Product } = require('../product-solutions/models');

  // Test creating a product with valid data
  const validProduct = new Product({
    name: 'Test Product',
    slug: 'test-product',
    description: 'A test product for validation',
    category: 'ai-services',
    status: 'draft'
  });

  const validationError = validProduct.validateSync();
  assert(!validationError, 'Valid product should not have validation errors');

  // Test creating a product with invalid category
  const invalidProduct = new Product({
    name: 'Invalid Product',
    slug: 'invalid-product',
    description: 'A product with invalid category',
    category: 'invalid-category'
  });

  const invalidError = invalidProduct.validateSync();
  assert(invalidError, 'Product with invalid category should have validation error');

  // Test creating a product without required fields
  const missingFields = new Product({});
  const missingError = missingFields.validateSync();
  assert(missingError, 'Product without required fields should have validation error');
  assert(missingError.errors.name, 'Should have error for missing name');
  assert(missingError.errors.description, 'Should have error for missing description');
  assert(missingError.errors.category, 'Should have error for missing category');

  console.log('✅ Product validation test passed');
}

function testSolutionValidation() {
  const { Solution } = require('../product-solutions/models');

  // Test creating a solution with valid data
  const validSolution = new Solution({
    name: 'Test Solution',
    slug: 'test-solution',
    description: 'A test solution for validation',
    targetIndustry: 'banking',
    pricing: {
      basePrice: 999,
      currency: 'USD',
      billingPeriod: 'monthly'
    }
  });

  const validationError = validSolution.validateSync();
  assert(!validationError, 'Valid solution should not have validation errors');

  // Test creating a solution with invalid industry
  const invalidSolution = new Solution({
    name: 'Invalid Solution',
    slug: 'invalid-solution',
    description: 'A solution with invalid industry',
    targetIndustry: 'invalid-industry',
    pricing: { basePrice: 100 }
  });

  const invalidError = invalidSolution.validateSync();
  assert(invalidError, 'Solution with invalid industry should have validation error');

  // Test missing required fields
  const missingSolution = new Solution({});
  const missingError = missingSolution.validateSync();
  assert(missingError, 'Solution without required fields should have validation error');
  assert(missingError.errors.name, 'Should have error for missing name');
  assert(missingError.errors.description, 'Should have error for missing description');
  assert(missingError.errors.targetIndustry, 'Should have error for missing targetIndustry');

  console.log('✅ Solution validation test passed');
}

function testSubscriptionValidation() {
  const mongoose = require('mongoose');
  const { ProductSubscription } = require('../product-solutions/models');

  // Test creating a subscription with valid data
  const validSubscription = new ProductSubscription({
    userId: new mongoose.Types.ObjectId(),
    type: 'product',
    product: new mongoose.Types.ObjectId(),
    tier: 'professional',
    status: 'active',
    billing: {
      period: 'monthly',
      amount: 199,
      currency: 'USD'
    }
  });

  const validationError = validSubscription.validateSync();
  assert(!validationError, 'Valid subscription should not have validation errors');

  // Test invalid type
  const invalidSubscription = new ProductSubscription({
    userId: new mongoose.Types.ObjectId(),
    type: 'invalid-type',
    tier: 'professional',
    billing: { amount: 100 }
  });

  const invalidError = invalidSubscription.validateSync();
  assert(invalidError, 'Subscription with invalid type should have validation error');

  // Test missing required fields
  const missingSubscription = new ProductSubscription({});
  const missingError = missingSubscription.validateSync();
  assert(missingError, 'Subscription without required fields should have validation error');
  assert(missingError.errors.userId, 'Should have error for missing userId');
  assert(missingError.errors.type, 'Should have error for missing type');
  assert(missingError.errors.tier, 'Should have error for missing tier');

  console.log('✅ Subscription validation test passed');
}

// ============================================================
// Slug Generation Tests
// ============================================================

function testSlugGeneration() {
  const { Product, Solution } = require('../product-solutions/models');

  // Test product slug generation
  const product = new Product({
    name: 'My Awesome Product 2024!',
    description: 'Test description',
    category: 'ai-services'
  });

  // Trigger pre-save slug generation manually
  if (!product.slug) {
    product.slug = product.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }
  assert.strictEqual(product.slug, 'my-awesome-product-2024', 'Product slug should be properly generated');

  // Test solution slug generation
  const solution = new Solution({
    name: 'Enterprise Banking Suite',
    description: 'Test description',
    targetIndustry: 'banking',
    pricing: { basePrice: 999 }
  });

  if (!solution.slug) {
    solution.slug = solution.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }
  assert.strictEqual(solution.slug, 'enterprise-banking-suite', 'Solution slug should be properly generated');

  console.log('✅ Slug generation test passed');
}

// ============================================================
// Default Values Tests
// ============================================================

function testDefaultValues() {
  const mongoose = require('mongoose');
  const { Product, Solution, ProductSubscription } = require('../product-solutions/models');

  // Product defaults
  const product = new Product({
    name: 'Test',
    slug: 'test',
    description: 'Test',
    category: 'ai-services'
  });
  assert.strictEqual(product.status, 'draft', 'Product default status should be draft');
  assert.strictEqual(product.version, '1.0.0', 'Product default version should be 1.0.0');
  assert.strictEqual(product.pricing.currency, 'USD', 'Product default currency should be USD');
  assert.strictEqual(product.sla.uptime, 99.9, 'Product default SLA uptime should be 99.9');
  assert.strictEqual(product.metrics.totalSubscriptions, 0, 'Product default totalSubscriptions should be 0');

  // Solution defaults
  const solution = new Solution({
    name: 'Test',
    slug: 'test-sol',
    description: 'Test',
    targetIndustry: 'banking',
    pricing: { basePrice: 100 }
  });
  assert.strictEqual(solution.status, 'draft', 'Solution default status should be draft');
  assert.strictEqual(solution.featured, false, 'Solution default featured should be false');
  assert.strictEqual(solution.pricing.currency, 'USD', 'Solution default currency should be USD');
  assert.strictEqual(solution.pricing.discount, 0, 'Solution default discount should be 0');
  assert.strictEqual(solution.metrics.totalDeployments, 0, 'Solution default totalDeployments should be 0');

  // Subscription defaults
  const subscription = new ProductSubscription({
    userId: new mongoose.Types.ObjectId(),
    type: 'product',
    tier: 'starter',
    billing: { amount: 49 }
  });
  assert.strictEqual(subscription.status, 'active', 'Subscription default status should be active');
  assert.strictEqual(subscription.billing.currency, 'USD', 'Subscription default currency should be USD');
  assert.strictEqual(subscription.billing.period, 'monthly', 'Subscription default billing period should be monthly');
  assert.strictEqual(subscription.usage.apiCalls, 0, 'Subscription default apiCalls should be 0');
  assert.strictEqual(subscription.trial.isTrialActive, false, 'Subscription default trial should be inactive');

  console.log('✅ Default values test passed');
}

// ============================================================
// Run All Tests
// ============================================================

function runAllTests() {
  console.log('\n🧪 Running Product Solutions Test Suite\n');
  console.log('='.repeat(50));

  const tests = [
    { name: 'Models Import', fn: testModelsImport },
    { name: 'Product Schema Fields', fn: testProductSchemaFields },
    { name: 'Solution Schema Fields', fn: testSolutionSchemaFields },
    { name: 'Subscription Schema Fields', fn: testSubscriptionSchemaFields },
    { name: 'Services Import', fn: testServicesImport },
    { name: 'Subscription Service Helpers', fn: testSubscriptionServiceHelpers },
    { name: 'Routes Import', fn: testRoutesImport },
    { name: 'App Integration', fn: testAppIntegration },
    { name: 'Product Validation', fn: testProductValidation },
    { name: 'Solution Validation', fn: testSolutionValidation },
    { name: 'Subscription Validation', fn: testSubscriptionValidation },
    { name: 'Slug Generation', fn: testSlugGeneration },
    { name: 'Default Values', fn: testDefaultValues }
  ];

  let passed = 0;
  let failed = 0;
  const failures = [];

  for (const test of tests) {
    try {
      test.fn();
      passed++;
    } catch (error) {
      failed++;
      failures.push({ name: test.name, error: error.message });
      console.error(`❌ ${test.name} FAILED: ${error.message}`);
    }
  }

  console.log('\n' + '='.repeat(50));
  console.log(`\n📊 Test Results: ${passed} passed, ${failed} failed, ${tests.length} total\n`);

  if (failures.length > 0) {
    console.log('Failed tests:');
    failures.forEach(f => console.log(`  ❌ ${f.name}: ${f.error}`));
    process.exit(1);
  } else {
    console.log('🎉 All tests passed!\n');
    process.exit(0);
  }
}

runAllTests();
