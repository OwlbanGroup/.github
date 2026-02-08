const express = require('express');
const router = express.Router();
const { Invoice, UsageRecord, PaymentMethod } = require('../models/billing');
const { CreditBalance } = require('../models/credits');

// Generate unique invoice number
function generateInvoiceNumber() {
    const prefix = 'INV';
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${prefix}-${timestamp}-${random}`;
}

// Get user usage records
router.get('/usage', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { startDate, endDate, service, limit = 100, offset = 0 } = req.query;

        const query = { userId };

        if (startDate || endDate) {
            query.timestamp = {};
            if (startDate) {
                query.timestamp.$gte = new Date(startDate);
            }
            if (endDate) {
                query.timestamp.$lte = new Date(endDate);
            }
        }

        if (service) {
            query.service = service;
        }

        const usageRecords = await UsageRecord.find(query)
            .sort({ timestamp: -1 })
            .limit(parseInt(limit))
            .skip(parseInt(offset));

        const total = await UsageRecord.countDocuments(query);

        // Calculate totals
        const totalCredits = usageRecords.reduce((sum, record) => sum + record.credits, 0);

        res.json({
            usage: usageRecords,
            summary: {
                totalRecords: usageRecords.length,
                totalCredits,
                period: {
                    start: startDate || usageRecords[usageRecords.length - 1]?.timestamp,
                    end: endDate || usageRecords[0]?.timestamp
                }
            },
            pagination: {
                total,
                limit: parseInt(limit),
                offset: parseInt(offset),
                hasMore: total > (parseInt(offset) + parseInt(limit))
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch usage records', details: error.message });
    }
});

// Get usage summary by service
router.get('/usage/summary', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { startDate, endDate } = req.query;

        const query = { userId };

        if (startDate || endDate) {
            query.timestamp = {};
            if (startDate) {
                query.timestamp.$gte = new Date(startDate);
            }
            if (endDate) {
                query.timestamp.$lte = new Date(endDate);
            }
        }

        const summary = await UsageRecord.aggregate([
            { $match: query },
            {
                $group: {
                    _id: '$service',
                    totalCredits: { $sum: '$credits' },
                    count: { $sum: 1 }
                }
            },
            { $sort: { totalCredits: -1 } }
        ]);

        const totalCredits = summary.reduce((sum, s) => sum + s.totalCredits, 0);

        res.json({
            summary,
            total: {
                credits: totalCredits,
                services: summary.length
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch usage summary', details: error.message });
    }
});

// Get user invoices
router.get('/invoices', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { status, limit = 20, offset = 0 } = req.query;

        const query = { userId };
        if (status) {
            query.status = status;
        }

        const invoices = await Invoice.find(query)
            .sort({ createdAt: -1 })
            .limit(parseInt(limit))
            .skip(parseInt(offset));

        const total = await Invoice.countDocuments(query);

        res.json({
            invoices,
            pagination: {
                total,
                limit: parseInt(limit),
                offset: parseInt(offset),
                hasMore: total > (parseInt(offset) + parseInt(limit))
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch invoices', details: error.message });
    }
});

// Get specific invoice
router.get('/invoices/:id', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { id } = req.params;

        const invoice = await Invoice.findOne({ _id: id, userId });

        if (!invoice) {
            return res.status(404).json({ error: 'Invoice not found' });
        }

        res.json({ invoice });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch invoice', details: error.message });
    }
});

// Generate invoice for a period
router.post('/invoices/generate', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { startDate, endDate } = req.body;

        if (!startDate || !endDate) {
            return res.status(400).json({ error: 'Start date and end date are required' });
        }

        // Check if invoice already exists for this period
        const existingInvoice = await Invoice.findOne({
            userId,
            'period.start': new Date(startDate),
            'period.end': new Date(endDate)
        });

        if (existingInvoice) {
            return res.status(400).json({
                error: 'Invoice already exists for this period',
                invoice: existingInvoice
            });
        }

        // Get unbilled usage records
        const usageRecords = await UsageRecord.find({
            userId,
            timestamp: {
                $gte: new Date(startDate),
                $lte: new Date(endDate)
            },
            billed: false
        });

        if (usageRecords.length === 0) {
            return res.status(400).json({ error: 'No unbilled usage found for this period' });
        }

        // Group by service
        const itemsMap = {};
        usageRecords.forEach(record => {
            if (!itemsMap[record.service]) {
                itemsMap[record.service] = {
                    description: `${record.service} usage`,
                    service: record.service,
                    quantity: 0,
                    credits: 0,
                    amount: 0
                };
            }
            itemsMap[record.service].quantity += 1;
            itemsMap[record.service].credits += record.credits;
            // For now, assume 1 credit = $0.01
            itemsMap[record.service].amount += record.credits * 0.01;
        });

        const items = Object.values(itemsMap);
        const subtotal = items.reduce((sum, item) => sum + item.amount, 0);
        const tax = subtotal * 0.1; // 10% tax
        const total = subtotal + tax;

        // Create invoice
        const invoice = new Invoice({
            userId,
            invoiceNumber: generateInvoiceNumber(),
            period: {
                start: new Date(startDate),
                end: new Date(endDate)
            },
            items,
            subtotal,
            tax,
            total,
            status: 'pending',
            dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days from now
        });

        await invoice.save();

        // Mark usage records as billed
        await UsageRecord.updateMany(
            { _id: { $in: usageRecords.map(r => r._id) } },
            { billed: true, invoiceId: invoice._id }
        );

        res.status(201).json({
            success: true,
            message: 'Invoice generated successfully',
            invoice
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to generate invoice', details: error.message });
    }
});

// Pay invoice
router.post('/invoices/:id/pay', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { id } = req.params;
        const { paymentMethodId } = req.body;

        const invoice = await Invoice.findOne({ _id: id, userId });

        if (!invoice) {
            return res.status(404).json({ error: 'Invoice not found' });
        }

        if (invoice.status === 'paid') {
            return res.status(400).json({ error: 'Invoice already paid' });
        }

        // TODO: Process payment with payment provider
        // For now, we'll assume payment is successful

        invoice.status = 'paid';
        invoice.paidAt = new Date();
        await invoice.save();

        res.json({
            success: true,
            message: 'Invoice paid successfully',
            invoice
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to pay invoice', details: error.message });
    }
});

// Get payment methods
router.get('/payment-methods', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;

        const paymentMethods = await PaymentMethod.find({ userId, active: true })
            .sort({ isDefault: -1, createdAt: -1 });

        res.json({ paymentMethods });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch payment methods', details: error.message });
    }
});

// Add payment method
router.post('/payment-methods', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { type, last4, brand, expiryMonth, expiryYear, isDefault } = req.body;

        if (!type || !last4) {
            return res.status(400).json({ error: 'Type and last4 are required' });
        }

        // If this is set as default, unset other defaults
        if (isDefault) {
            await PaymentMethod.updateMany(
                { userId },
                { isDefault: false }
            );
        }

        const paymentMethod = new PaymentMethod({
            userId,
            type,
            last4,
            brand,
            expiryMonth,
            expiryYear,
            isDefault: isDefault || false,
            active: true
        });

        await paymentMethod.save();

        res.status(201).json({
            success: true,
            message: 'Payment method added successfully',
            paymentMethod
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to add payment method', details: error.message });
    }
});

// Delete payment method
router.delete('/payment-methods/:id', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { id } = req.params;

        const paymentMethod = await PaymentMethod.findOne({ _id: id, userId });

        if (!paymentMethod) {
            return res.status(404).json({ error: 'Payment method not found' });
        }

        paymentMethod.active = false;
        await paymentMethod.save();

        res.json({
            success: true,
            message: 'Payment method removed successfully'
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to remove payment method', details: error.message });
    }
});

// Get billing overview
router.get('/overview', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;

        // Get credit balance
        const creditBalance = await CreditBalance.findOne({ userId });

        // Get recent invoices
        const recentInvoices = await Invoice.find({ userId })
            .sort({ createdAt: -1 })
            .limit(5);

        // Get current month usage
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);

        const monthlyUsage = await UsageRecord.aggregate([
            {
                $match: {
                    userId,
                    timestamp: { $gte: startOfMonth }
                }
            },
            {
                $group: {
                    _id: null,
                    totalCredits: { $sum: '$credits' },
                    count: { $sum: 1 }
                }
            }
        ]);

        // Get pending invoices
        const pendingInvoices = await Invoice.find({
            userId,
            status: 'pending'
        });

        const pendingAmount = pendingInvoices.reduce((sum, inv) => sum + inv.total, 0);

        res.json({
            credits: {
                balance: creditBalance?.balance || 0,
                totalPurchased: creditBalance?.totalPurchased || 0,
                totalUsed: creditBalance?.totalUsed || 0
            },
            currentMonth: {
                credits: monthlyUsage[0]?.totalCredits || 0,
                requests: monthlyUsage[0]?.count || 0
            },
            invoices: {
                recent: recentInvoices,
                pendingCount: pendingInvoices.length,
                pendingAmount
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch billing overview', details: error.message });
    }
});

// Helper function to record usage (exported for use in AI endpoints)
async function recordUsage(userId, service, credits, metadata = {}) {
    try {
        const usageRecord = new UsageRecord({
            userId,
            service,
            endpoint: metadata.endpoint,
            model: metadata.model,
            credits,
            requestData: {
                inputTokens: metadata.inputTokens,
                outputTokens: metadata.outputTokens,
                duration: metadata.duration,
                parameters: metadata.parameters
            },
            billed: false
        });

        await usageRecord.save();
        return usageRecord;
    } catch (error) {
        console.error('Failed to record usage:', error);
        throw error;
    }
}

module.exports = router;
module.exports.recordUsage = recordUsage;
