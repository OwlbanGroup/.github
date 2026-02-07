/**
 * Company Model
 * Defines MongoDB schema for Owlban Group companies and subsidiaries
 */

const mongoose = require('mongoose');

const companySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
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
  sector: {
    type: String,
    required: true,
    enum: [
      'AI/Technology',
      'Fintech',
      'Blockchain/Crypto',
      'Legal/Finance',
      'Social/Community',
      'AI/Logistics',
      'Spiritual/Technology',
      'Life Coaching',
      'AI/Legal'
    ]
  },
  type: {
    type: String,
    enum: ['parent', 'subsidiary', 'partnership', 'venture', 'project'],
    default: 'subsidiary'
  },
  status: {
    type: String,
    enum: ['active', 'development', 'planned', 'archived'],
    default: 'active'
  },
  website: {
    type: String,
    default: null
  },
  github: {
    type: String,
    default: null
  },
  logo: {
    type: String,
    default: null
  },
  foundedDate: {
    type: Date,
    default: null
  },
  technologies: [{
    type: String
  }],
  parentCompany: {
    type: String,
    default: 'Owlban Group'
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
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

companySchema.index({ sector: 1 });
companySchema.index({ status: 1 });
companySchema.index({ type: 1 });

companySchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

const Company = mongoose.model('Company', companySchema);

module.exports = { Company };
