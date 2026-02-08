/**
 * Product Solutions Models
 * MongoDB schemas for products, solutions, and subscriptions
 */

const mongoose = require('mongoose');

// Product Schema - Individual enterprise products
const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  shortDescription: {
    type: String,
    maxlength: 200
  },
  category: {
    type: String,
    required: true,
    enum: [
      'financial-data',
      'ai-services',
      'cloud-infrastructure',
      'security',
      'analytics',
      'banking',
      'payments',
      'compliance'
    ],
    index: true
  },
  features: [{
    name: { type: String, required: true },
    description: String,
    included: {
      type: Boolean,
      default: true
    },
    tier: {
      type: String,
      enum: ['free', 'starter', 'professional', 'enterprise'],
      default: 'free'
    }
  }],
  pricing: {
    model: {
      type: String,
      enum: ['free', 'flat', 'tiered', 'usage-based', 'custom'],
      default: 'tiered'
    },
    currency: {
      type: String,
      default: 'USD'
    },
    tiers: [{
      name: {
        type: String,
        enum: ['free', 'starter', 'professional', 'enterprise'],
        required: true
      },
      price: {
        type: Number,
        required: true,
        min: 0
      },
      billingPeriod: {
        type: String,
        enum: ['monthly', 'annually'],
        default: 'monthly'
      },
      limits: {
        apiCalls: Number,
        users: Number,
        storage: Number, // in GB
        dataRetention: Number // in days
      },
      features: [String]
    }]
  },
  integrations: [{
    name: String,
    type: {
      type: String,
      enum: ['api', 'webhook', 'sdk', 'plugin', 'native']
    },
    description: String,
    documentationUrl: String
  }],
  documentation: {
    apiReference: String,
    quickStart: String,
    tutorials: [String],
    changelog: String
  },
  status: {
    type: String,
    enum: ['draft', 'active', 'deprecated', 'retired'],
    default: 'draft',
    index: true
  },
  version: {
    type: String,
    default: '1.0.0'
  },
  tags: [{
    type: String,
    lowercase: true,
    trim: true
  }],
  targetIndustries: [{
    type: String,
    enum: [
      'banking',
      'fintech',
      'insurance',
      'asset-management',
      'healthcare',
      'technology',
      'retail',
      'government',
      'all'
    ]
  }],
  metrics: {
    totalSubscriptions: { type: Number, default: 0 },
    activeSubscriptions: { type: Number, default: 0 },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    totalReviews: { type: Number, default: 0 }
  },
  sla: {
    uptime: { type: Number, default: 99.9 }, // percentage
    responseTime: { type: Number, default: 200 }, // ms
    supportLevel: {
      type: String,
      enum: ['community', 'standard', 'premium', 'dedicated'],
      default: 'standard'
    }
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Solution Schema - Bundled product packages
const solutionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  shortDescription: {
    type: String,
    maxlength: 200
  },
  products: [{
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    tier: {
      type: String,
      enum: ['free', 'starter', 'professional', 'enterprise'],
      default: 'professional'
    },
    customConfig: mongoose.Schema.Types.Mixed
  }],
  targetIndustry: {
    type: String,
    required: true,
    enum: [
      'banking',
      'fintech',
      'insurance',
      'asset-management',
      'healthcare',
      'technology',
      'retail',
      'government',
      'cross-industry'
    ],
    index: true
  },
  useCases: [{
    title: { type: String, required: true },
    description: String,
    benefits: [String],
    implementationTime: String // e.g., "2-4 weeks"
  }],
  roiMetrics: {
    estimatedSavings: {
      type: Number,
      default: 0
    },
    savingsPeriod: {
      type: String,
      enum: ['monthly', 'annually'],
      default: 'annually'
    },
    implementationCost: {
      type: Number,
      default: 0
    },
    timeToValue: String, // e.g., "3 months"
    efficiencyGain: Number, // percentage
    riskReduction: Number // percentage
  },
  pricing: {
    basePrice: {
      type: Number,
      required: true,
      min: 0
    },
    currency: {
      type: String,
      default: 'USD'
    },
    billingPeriod: {
      type: String,
      enum: ['monthly', 'annually'],
      default: 'monthly'
    },
    discount: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    customPricing: {
      type: Boolean,
      default: false
    }
  },
  requirements: {
    technical: [String],
    compliance: [String],
    infrastructure: [String]
  },
  support: {
    level: {
      type: String,
      enum: ['standard', 'premium', 'dedicated'],
      default: 'standard'
    },
    channels: [{
      type: String,
      enum: ['email', 'phone', 'chat', 'dedicated-manager', 'on-site']
    }],
    responseTime: String // e.g., "< 4 hours"
  },
  status: {
    type: String,
    enum: ['draft', 'active', 'deprecated', 'retired'],
    default: 'draft',
    index: true
  },
  featured: {
    type: Boolean,
    default: false,
    index: true
  },
  metrics: {
    totalDeployments: { type: Number, default: 0 },
    activeDeployments: { type: Number, default: 0 },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    totalReviews: { type: Number, default: 0 },
    averageImplementationDays: { type: Number, default: 0 }
  },
  tags: [{
    type: String,
    lowercase: true,
    trim: true
  }],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Product Subscription Schema
const productSubscriptionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  type: {
    type: String,
    enum: ['product', 'solution'],
    required: true
  },
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product'
  },
  solution: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Solution'
  },
  tier: {
    type: String,
    enum: ['free', 'starter', 'professional', 'enterprise'],
    required: true
  },
  status: {
    type: String,
    enum: ['active', 'paused', 'cancelled', 'expired', 'trial'],
    default: 'active',
    index: true
  },
  billing: {
    period: {
      type: String,
      enum: ['monthly', 'annually'],
      default: 'monthly'
    },
    amount: {
      type: Number,
      required: true,
      min: 0
    },
    currency: {
      type: String,
      default: 'USD'
    },
    nextBillingDate: Date,
    lastBillingDate: Date
  },
  usage: {
    apiCalls: { type: Number, default: 0 },
    dataProcessed: { type: Number, default: 0 }, // in bytes
    lastUsed: Date,
    usageHistory: [{
      date: Date,
      apiCalls: Number,
      dataProcessed: Number
    }]
  },
  configuration: {
    apiKey: String,
    webhookUrl: String,
    customSettings: mongoose.Schema.Types.Mixed
  },
  trial: {
    isTrialActive: { type: Boolean, default: false },
    trialStartDate: Date,
    trialEndDate: Date,
    trialDays: { type: Number, default: 14 }
  },
  startDate: {
    type: Date,
    default: Date.now
  },
  endDate: Date,
  cancelledAt: Date,
  cancellationReason: String,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Indexes
productSchema.index({ name: 'text', description: 'text', tags: 'text' });
productSchema.index({ category: 1, status: 1 });
productSchema.index({ 'pricing.tiers.price': 1 });
productSchema.index({ createdAt: -1 });

solutionSchema.index({ name: 'text', description: 'text', tags: 'text' });
solutionSchema.index({ targetIndustry: 1, status: 1 });
solutionSchema.index({ featured: 1, status: 1 });
solutionSchema.index({ createdAt: -1 });

productSubscriptionSchema.index({ userId: 1, status: 1 });
productSubscriptionSchema.index({ product: 1, status: 1 });
productSubscriptionSchema.index({ solution: 1, status: 1 });
productSubscriptionSchema.index({ 'billing.nextBillingDate': 1 });

// Pre-save hooks
productSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  if (!this.slug) {
    this.slug = this.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }
  next();
});

solutionSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  if (!this.slug) {
    this.slug = this.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }
  next();
});

productSubscriptionSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

// Create models
const Product = mongoose.model('Product', productSchema);
const Solution = mongoose.model('Solution', solutionSchema);
const ProductSubscription = mongoose.model('ProductSubscription', productSubscriptionSchema);

module.exports = {
  Product,
  Solution,
  ProductSubscription
};
