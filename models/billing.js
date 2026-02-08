const mongoose = require('mongoose');

// Billing Invoice Schema
const invoiceSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    invoiceNumber: {
        type: String,
        required: true,
        unique: true
    },
    period: {
        start: { type: Date, required: true },
        end: { type: Date, required: true }
    },
    items: [{
        description: String,
        service: String,
        quantity: Number,
        credits: Number,
        amount: Number
    }],
    subtotal: {
        type: Number,
        required: true
    },
    tax: {
        type: Number,
        default: 0
    },
    total: {
        type: Number,
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'paid', 'overdue', 'cancelled'],
        default: 'pending'
    },
    dueDate: Date,
    paidAt: Date,
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Usage Record Schema
const usageRecordSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    service: {
        type: String,
        required: true
    },
    endpoint: String,
    model: String,
    credits: {
        type: Number,
        required: true
    },
    requestData: {
        inputTokens: Number,
        outputTokens: Number,
        duration: Number,
        parameters: mongoose.Schema.Types.Mixed
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    billed: {
        type: Boolean,
        default: false
    },
    invoiceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Invoice'
    }
});

// Payment Method Schema
const paymentMethodSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    type: {
        type: String,
        enum: ['credit_card', 'debit_card', 'paypal', 'bank_account'],
        required: true
    },
    last4: String,
    brand: String,
    expiryMonth: Number,
    expiryYear: Number,
    isDefault: {
        type: Boolean,
        default: false
    },
    active: {
        type: Boolean,
        default: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const Invoice = mongoose.model('Invoice', invoiceSchema);
const UsageRecord = mongoose.model('UsageRecord', usageRecordSchema);
const PaymentMethod = mongoose.model('PaymentMethod', paymentMethodSchema);

module.exports = {
    Invoice,
    UsageRecord,
    PaymentMethod
};
