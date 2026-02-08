const mongoose = require('mongoose');

// Credit Transaction Schema
const creditTransactionSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    amount: {
        type: Number,
        required: true
    },
    type: {
        type: String,
        enum: ['purchase', 'usage', 'refund', 'bonus'],
        required: true
    },
    description: {
        type: String,
        required: true
    },
    metadata: {
        service: String,
        model: String,
        requestId: String,
        endpoint: String
    },
    balanceAfter: {
        type: Number,
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Credit Balance Schema
const creditBalanceSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        unique: true
    },
    balance: {
        type: Number,
        default: 0,
        min: 0
    },
    totalPurchased: {
        type: Number,
        default: 0
    },
    totalUsed: {
        type: Number,
        default: 0
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

// Update timestamp on save
creditBalanceSchema.pre('save', function(next) {
    this.updatedAt = Date.now();
    next();
});

// Credit Package Schema
const creditPackageSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    credits: {
        type: Number,
        required: true
    },
    price: {
        type: Number,
        required: true
    },
    currency: {
        type: String,
        default: 'USD'
    },
    description: String,
    active: {
        type: Boolean,
        default: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const CreditTransaction = mongoose.model('CreditTransaction', creditTransactionSchema);
const CreditBalance = mongoose.model('CreditBalance', creditBalanceSchema);
const CreditPackage = mongoose.model('CreditPackage', creditPackageSchema);

module.exports = {
    CreditTransaction,
    CreditBalance,
    CreditPackage
};
