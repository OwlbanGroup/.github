/**
 * Workflow Models and Schemas
 * Defines MongoDB schemas for agentic workflow storage and execution
 */

const mongoose = require('mongoose');

// Workflow Node Schema (embedded)
const workflowNodeSchema = new mongoose.Schema({
  nodeId: {
    type: String,
    required: true
  },
  type: {
    type: String,
    required: true,
    enum: [
      // AI nodes
      'text-generation', 'sentiment-analysis', 'code-completion',
      'openai-chat', 'image-generation', 'rag-query',
      // Data nodes
      'input', 'output', 'transform', 'http-request',
      // Logic nodes
      'condition', 'loop', 'merge', 'delay',
      // Integration nodes
      'nvidia-inference', 'financial-data', 'webhook'
    ]
  },
  label: {
    type: String,
    default: ''
  },
  position: {
    x: { type: Number, default: 0 },
    y: { type: Number, default: 0 }
  },
  config: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  inputs: [{
    name: { type: String },
    type: { type: String, default: 'any' }
  }],
  outputs: [{
    name: { type: String },
    type: { type: String, default: 'any' }
  }]
}, { _id: false });

// Workflow Edge Schema (embedded)
const workflowEdgeSchema = new mongoose.Schema({
  edgeId: {
    type: String,
    required: true
  },
  source: {
    type: String,
    required: true
  },
  sourcePort: {
    type: String,
    default: 'output'
  },
  target: {
    type: String,
    required: true
  },
  targetPort: {
    type: String,
    default: 'input'
  }
}, { _id: false });

// Workflow Schema
const workflowSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    default: 'Untitled'
  },
  description: {
    type: String,
    default: ''
  },
  userId: {
    type: String,
    required: true
  },
  nodes: [workflowNodeSchema],
  edges: [workflowEdgeSchema],
  status: {
    type: String,
    enum: ['draft', 'active', 'archived'],
    default: 'draft'
  },
  lastAutoSaved: {
    type: Date,
    default: Date.now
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

workflowSchema.index({ userId: 1, updatedAt: -1 });
workflowSchema.index({ status: 1 });

// Workflow Run Schema
const workflowRunSchema = new mongoose.Schema({
  workflowId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Workflow',
    required: true
  },
  userId: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'running', 'completed', 'failed', 'cancelled'],
    default: 'pending'
  },
  nodeResults: [{
    nodeId: String,
    status: {
      type: String,
      enum: ['pending', 'running', 'completed', 'failed', 'skipped']
    },
    output: mongoose.Schema.Types.Mixed,
    error: String,
    startedAt: Date,
    completedAt: Date,
    duration: Number
  }],
  input: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  output: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  error: {
    type: String,
    default: null
  },
  startedAt: {
    type: Date,
    default: Date.now
  },
  completedAt: Date,
  duration: Number
});

workflowRunSchema.index({ workflowId: 1, startedAt: -1 });
workflowRunSchema.index({ userId: 1, startedAt: -1 });

const Workflow = mongoose.model('Workflow', workflowSchema);
const WorkflowRun = mongoose.model('WorkflowRun', workflowRunSchema);

module.exports = {
  Workflow,
  WorkflowRun
};
