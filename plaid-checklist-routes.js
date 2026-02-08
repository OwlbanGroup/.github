/**
 * Plaid Production Launch Checklist API Routes
 * Provides endpoints for managing the Plaid production launch checklist
 */

const express = require('express');
const { PlaidChecklist, defaultChecklistItems } = require('./plaid-checklist-model');

const router = express.Router();

/**
 * GET /api/plaid-checklist
 * Get or create a checklist for the authenticated user
 */
router.get('/', async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      return res.status(401).json({ error: 'User authentication required' });
    }

    // Try to find existing checklist
    let checklist = await PlaidChecklist.findOne({ userId });

    // If no checklist exists, create a default one
    if (!checklist) {
      checklist = new PlaidChecklist({
        userId,
        projectName: 'Default Project',
        plaidProducts: [],
        environment: 'sandbox',
        items: defaultChecklistItems.map(item => ({
          ...item,
          completed: false,
          completedAt: null,
          notes: ''
        }))
      });
      await checklist.save();
    }

    res.json({
      success: true,
      data: checklist
    });
  } catch (error) {
    console.error('Error fetching Plaid checklist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch checklist',
      message: error.message
    });
  }
});

/**
 * POST /api/plaid-checklist
 * Create a new checklist or reset existing one
 */
router.post('/', async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      return res.status(401).json({ error: 'User authentication required' });
    }

    const { projectName, plaidProducts, environment } = req.body;

    // Delete existing checklist if any
    await PlaidChecklist.deleteOne({ userId });

    // Create new checklist
    const checklist = new PlaidChecklist({
      userId,
      projectName: projectName || 'Default Project',
      plaidProducts: plaidProducts || [],
      environment: environment || 'sandbox',
      items: defaultChecklistItems.map(item => ({
        ...item,
        completed: false,
        completedAt: null,
        notes: ''
      }))
    });

    await checklist.save();

    res.json({
      success: true,
      data: checklist,
      message: 'Checklist created successfully'
    });
  } catch (error) {
    console.error('Error creating Plaid checklist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create checklist',
      message: error.message
    });
  }
});

/**
 * PATCH /api/plaid-checklist/items/:itemId
 * Update a specific checklist item
 */
router.patch('/items/:itemId', async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const { itemId } = req.params;
    const { completed, notes } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'User authentication required' });
    }

    const checklist = await PlaidChecklist.findOne({ userId });

    if (!checklist) {
      return res.status(404).json({
        success: false,
        error: 'Checklist not found'
      });
    }

    // Find the item to update
    const item = checklist.items.find(i => i.id === itemId);

    if (!item) {
      return res.status(404).json({
        success: false,
        error: 'Checklist item not found'
      });
    }

    // Update the item
    if (completed !== undefined) {
      item.completed = completed;
      item.completedAt = completed ? new Date() : null;
    }

    if (notes !== undefined) {
      item.notes = notes;
    }

    await checklist.save();

    res.json({
      success: true,
      data: checklist,
      message: 'Checklist item updated successfully'
    });
  } catch (error) {
    console.error('Error updating checklist item:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update checklist item',
      message: error.message
    });
  }
});

/**
 * PATCH /api/plaid-checklist/settings
 * Update checklist settings (project name, products, environment)
 */
router.patch('/settings', async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const { projectName, plaidProducts, environment } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'User authentication required' });
    }

    const checklist = await PlaidChecklist.findOne({ userId });

    if (!checklist) {
      return res.status(404).json({
        success: false,
        error: 'Checklist not found'
      });
    }

    // Update settings
    if (projectName !== undefined) {
      checklist.projectName = projectName;
    }

    if (plaidProducts !== undefined) {
      checklist.plaidProducts = plaidProducts;
    }

    if (environment !== undefined) {
      checklist.environment = environment;
    }

    await checklist.save();

    res.json({
      success: true,
      data: checklist,
      message: 'Checklist settings updated successfully'
    });
  } catch (error) {
    console.error('Error updating checklist settings:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update checklist settings',
      message: error.message
    });
  }
});

/**
 * GET /api/plaid-checklist/progress
 * Get checklist progress summary
 */
router.get('/progress', async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      return res.status(401).json({ error: 'User authentication required' });
    }

    const checklist = await PlaidChecklist.findOne({ userId });

    if (!checklist) {
      return res.status(404).json({
        success: false,
        error: 'Checklist not found'
      });
    }

    // Calculate progress by category
    const categories = {};
    checklist.items.forEach(item => {
      if (!categories[item.category]) {
        categories[item.category] = {
          total: 0,
          completed: 0,
          required: 0,
          requiredCompleted: 0
        };
      }

      categories[item.category].total++;
      if (item.completed) {
        categories[item.category].completed++;
      }

      if (item.priority === 'required') {
        categories[item.category].required++;
        if (item.completed) {
          categories[item.category].requiredCompleted++;
        }
      }
    });

    // Calculate percentages
    Object.keys(categories).forEach(category => {
      const cat = categories[category];
      cat.percentage = Math.round((cat.completed / cat.total) * 100);
      cat.requiredPercentage = cat.required > 0
        ? Math.round((cat.requiredCompleted / cat.required) * 100)
        : 100;
    });

    // Overall stats
    const totalItems = checklist.items.length;
    const completedItems = checklist.items.filter(i => i.completed).length;
    const requiredItems = checklist.items.filter(i => i.priority === 'required').length;
    const requiredCompleted = checklist.items.filter(i => i.priority === 'required' && i.completed).length;

    res.json({
      success: true,
      data: {
        overall: {
          total: totalItems,
          completed: completedItems,
          percentage: checklist.overallProgress,
          required: requiredItems,
          requiredCompleted,
          requiredPercentage: requiredItems > 0
            ? Math.round((requiredCompleted / requiredItems) * 100)
            : 100
        },
        categories,
        environment: checklist.environment,
        projectName: checklist.projectName,
        plaidProducts: checklist.plaidProducts
      }
    });
  } catch (error) {
    console.error('Error fetching checklist progress:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch checklist progress',
      message: error.message
    });
  }
});

/**
 * DELETE /api/plaid-checklist
 * Delete the user's checklist
 */
router.delete('/', async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;

    if (!userId) {
      return res.status(401).json({ error: 'User authentication required' });
    }

    await PlaidChecklist.deleteOne({ userId });

    res.json({
      success: true,
      message: 'Checklist deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting checklist:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete checklist',
      message: error.message
    });
  }
});

/**
 * GET /api/plaid-checklist/categories
 * Get list of all categories
 */
router.get('/categories', async (req, res) => {
  try {
    const categories = [
      { id: 'production-setup', name: 'Production Setup', icon: '🚀' },
      { id: 'link-setup', name: 'Link Setup', icon: '🔗' },
      { id: 'callbacks', name: 'Callbacks', icon: '📞' },
      { id: 'webhooks', name: 'Webhook Configuration', icon: '🪝' },
      { id: 'error-handling', name: 'Error Handling', icon: '⚠️' },
      { id: 'update-mode', name: 'Link Update Mode', icon: '🔄' },
      { id: 'storage-logging', name: 'Storage & Logging', icon: '💾' },
      { id: 'item-management', name: 'Item Management', icon: '📋' },
      { id: 'multi-app', name: 'Multi-App Use Cases', icon: '🏢' },
      { id: 'product-auth', name: 'Auth Product', icon: '🔐' },
      { id: 'product-balance', name: 'Balance Product', icon: '💰' },
      { id: 'product-transactions', name: 'Transactions Product', icon: '💳' },
      { id: 'product-investments', name: 'Investments Product', icon: '📈' },
      { id: 'product-assets', name: 'Assets Product', icon: '🏦' },
      { id: 'product-payment-initiation', name: 'Payment Initiation', icon: '💸' },
      { id: 'product-virtual-accounts', name: 'Virtual Accounts', icon: '🏧' },
      { id: 'product-income', name: 'Income Product', icon: '💵' },
      { id: 'product-identity-verification', name: 'Identity Verification', icon: '🆔' },
      { id: 'product-monitor', name: 'Monitor Product', icon: '👁️' }
    ];

    res.json({
      success: true,
      data: categories
    });
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch categories',
      message: error.message
    });
  }
});

module.exports = router;
