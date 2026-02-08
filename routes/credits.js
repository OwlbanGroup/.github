const express = require('express');
const router = express.Router();
const { CreditTransaction, CreditBalance, CreditPackage } = require('../models/credits');

// Middleware to authenticate token (should be imported from middleware)
// For now, we'll accept it as a parameter when mounting the router

// Get available credit packages
router.get('/packages', async (req, res) => {
    try {
        const packages = await CreditPackage.find({ active: true }).sort({ price: 1 });
        res.json({ packages });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch credit packages', details: error.message });
    }
});

// Get user credit balance
router.get('/balance', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;

        let balance = await CreditBalance.findOne({ userId });

        if (!balance) {
            // Create new balance if doesn't exist
            balance = new CreditBalance({ userId, balance: 0 });
            await balance.save();
        }

        res.json({
            balance: balance.balance,
            totalPurchased: balance.totalPurchased,
            totalUsed: balance.totalUsed,
            updatedAt: balance.updatedAt
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch balance', details: error.message });
    }
});

// Get credit transaction history
router.get('/transactions', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { limit = 50, offset = 0, type } = req.query;

        const query = { userId };
        if (type) {
            query.type = type;
        }

        const transactions = await CreditTransaction.find(query)
            .sort({ createdAt: -1 })
            .limit(parseInt(limit))
            .skip(parseInt(offset));

        const total = await CreditTransaction.countDocuments(query);

        res.json({
            transactions,
            pagination: {
                total,
                limit: parseInt(limit),
                offset: parseInt(offset),
                hasMore: total > (parseInt(offset) + parseInt(limit))
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch transactions', details: error.message });
    }
});

// Purchase credits
router.post('/purchase', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { packageId, paymentMethod } = req.body;

        if (!packageId) {
            return res.status(400).json({ error: 'Package ID is required' });
        }

        // Get the package
        const creditPackage = await CreditPackage.findById(packageId);
        if (!creditPackage || !creditPackage.active) {
            return res.status(404).json({ error: 'Credit package not found or inactive' });
        }

        // TODO: Process payment with payment provider
        // For now, we'll assume payment is successful

        // Get or create user balance
        let balance = await CreditBalance.findOne({ userId });
        if (!balance) {
            balance = new CreditBalance({ userId, balance: 0 });
        }

        // Update balance
        balance.balance += creditPackage.credits;
        balance.totalPurchased += creditPackage.credits;
        await balance.save();

        // Create transaction record
        const transaction = new CreditTransaction({
            userId,
            amount: creditPackage.credits,
            type: 'purchase',
            description: `Purchased ${creditPackage.name}`,
            metadata: {
                packageId: creditPackage._id,
                packageName: creditPackage.name,
                price: creditPackage.price,
                currency: creditPackage.currency
            },
            balanceAfter: balance.balance
        });
        await transaction.save();

        res.json({
            success: true,
            message: 'Credits purchased successfully',
            transaction,
            newBalance: balance.balance
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to purchase credits', details: error.message });
    }
});

// Admin: Create credit package
router.post('/packages', async (req, res) => {
    try {
        // TODO: Add admin authentication check
        const { name, credits, price, currency, description } = req.body;

        if (!name || !credits || !price) {
            return res.status(400).json({ error: 'Name, credits, and price are required' });
        }

        const creditPackage = new CreditPackage({
            name,
            credits,
            price,
            currency: currency || 'USD',
            description,
            active: true
        });

        await creditPackage.save();

        res.status(201).json({
            success: true,
            message: 'Credit package created successfully',
            package: creditPackage
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to create package', details: error.message });
    }
});

// Admin: Update credit package
router.put('/packages/:id', async (req, res) => {
    try {
        // TODO: Add admin authentication check
        const { id } = req.params;
        const updates = req.body;

        const creditPackage = await CreditPackage.findByIdAndUpdate(
            id,
            updates,
            { new: true, runValidators: true }
        );

        if (!creditPackage) {
            return res.status(404).json({ error: 'Credit package not found' });
        }

        res.json({
            success: true,
            message: 'Credit package updated successfully',
            package: creditPackage
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update package', details: error.message });
    }
});

// Admin: Grant bonus credits
router.post('/bonus', async (req, res) => {
    try {
        // TODO: Add admin authentication check
        const { userId, amount, description } = req.body;

        if (!userId || !amount) {
            return res.status(400).json({ error: 'User ID and amount are required' });
        }

        // Get or create user balance
        let balance = await CreditBalance.findOne({ userId });
        if (!balance) {
            balance = new CreditBalance({ userId, balance: 0 });
        }

        // Update balance
        balance.balance += amount;
        await balance.save();

        // Create transaction record
        const transaction = new CreditTransaction({
            userId,
            amount,
            type: 'bonus',
            description: description || 'Bonus credits',
            balanceAfter: balance.balance
        });
        await transaction.save();

        res.json({
            success: true,
            message: 'Bonus credits granted successfully',
            transaction,
            newBalance: balance.balance
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to grant bonus credits', details: error.message });
    }
});

// Helper function to deduct credits (exported for use in other routes)
async function deductCredits(userId, amount, description, metadata = {}) {
    try {
        const balance = await CreditBalance.findOne({ userId });

        if (!balance || balance.balance < amount) {
            throw new Error('Insufficient credits');
        }

        // Update balance
        balance.balance -= amount;
        balance.totalUsed += amount;
        await balance.save();

        // Create transaction record
        const transaction = new CreditTransaction({
            userId,
            amount: -amount,
            type: 'usage',
            description,
            metadata,
            balanceAfter: balance.balance
        });
        await transaction.save();

        return {
            success: true,
            newBalance: balance.balance,
            transaction
        };
    } catch (error) {
        throw error;
    }
}

module.exports = router;
module.exports.deductCredits = deductCredits;
