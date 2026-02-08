const mongoose = require('mongoose');

// Workflow Schema
const workflowSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    name: {
        type: String,
        required: true
    },
    description: String,
    category: {
        type: String,
        enum: ['ai', 'data', 'automation', 'integration', 'custom'],
        default: 'custom'
    },
    status: {
        type: String,
        enum: ['draft', 'active', 'paused', 'archived'],
        default: 'draft'
    },
    nodes: [{
        id: { type: String, required: true },
        type: {
            type: String,
            required: true,
            enum: [
                'input', 'output', 'ai_model', 'api_call', 'transform',
                'filter', 'condition', 'loop', 'merge', 'split', 'custom'
            ]
        },
        position: {
            x: Number,
            y: Number
        },
        config: mongoose.Schema.Types.Mixed,
        label: String
    }],
    edges: [{
        id: { type: String, required: true },
        source: { type: String, required: true },
        target: { type: String, required: true },
        sourceHandle: String,
        targetHandle: String,
        label: String,
        config: mongoose.Schema.Types.Mixed
    }],
    triggers: [{
        type: {
            type: String,
            enum: ['manual', 'schedule', 'webhook', 'event'],
            required: true
        },
        config: mongoose.Schema.Types.Mixed,
        active: { type: Boolean, default: true }
    }],
    variables: mongoose.Schema.Types.Mixed,
    settings: {
        timeout: { type: Number, default: 300000 }, // 5 minutes default
        retryOnError: { type: Boolean, default: false },
        maxRetries: { type: Number, default: 3 },
        notifyOnComplete: { type: Boolean, default: false },
        notifyOnError: { type: Boolean, default: true }
    },
    version: {
        type: Number,
        default: 1
    },
    isPublic: {
        type: Boolean,
        default: false
    },
    tags: [String],
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    },
    lastRunAt: Date
});

// Workflow Execution Schema
const workflowExecutionSchema = new mongoose.Schema({
    workflowId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Workflow',
        required: true
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    status: {
        type: String,
        enum: ['running', 'completed', 'failed', 'cancelled'],
        default: 'running'
    },
    trigger: {
        type: String,
        source: String,
        data: mongoose.Schema.Types.Mixed
    },
    startedAt: {
        type: Date,
        default: Date.now
    },
    completedAt: Date,
    duration: Number, // in milliseconds
    nodeExecutions: [{
        nodeId: String,
        status: {
            type: String,
            enum: ['pending', 'running', 'completed', 'failed', 'skipped']
        },
        startedAt: Date,
        completedAt: Date,
        duration: Number,
        input: mongoose.Schema.Types.Mixed,
        output: mongoose.Schema.Types.Mixed,
        error: String,
        credits: Number
    }],
    totalCredits: {
        type: Number,
        default: 0
    },
    result: mongoose.Schema.Types.Mixed,
    error: String,
    logs: [{
        timestamp: { type: Date, default: Date.now },
        level: { type: String, enum: ['info', 'warning', 'error'] },
        message: String,
        data: mongoose.Schema.Types.Mixed
    }]
});

// Update workflow timestamp on save
workflowSchema.pre('save', function(next) {
    this.updatedAt = Date.now();
    next();
});

const Workflow = mongoose.model('Workflow', workflowSchema);
const WorkflowExecution = mongoose.model('WorkflowExecution', workflowExecutionSchema);

module.exports = {
    Workflow,
    WorkflowExecution
};
