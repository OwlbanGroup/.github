/**
 * Webhook API Routes
 * Handle payment processor webhooks (Stripe, PayPal, etc.)
 */

const express = require('express');
const router = express.Router();
const paymentService = require('../services/payment-services');

/**
 * POST /api/webhooks/stripe
 * Handle Stripe webhooks
 */
router.post('/stripe', 
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    try {
      const signature = req.headers['stripe-signature'];
      
      if (!signature) {
        return res.status(400).json({
          success: false,
          error: 'Missing stripe-signature header'
        });
      }

      // Handle webhook
      const result = await paymentService.handleStripeWebhook(
        req.body,
        signature
      );

      res.json({
        success: true,
        received: true,
        processed: result.processed
      });
    } catch (error) {
      console.error('Stripe webhook error:', error);
      res.status(400).json({
        success: false,
        error: 'Webhook processing failed',
        message: error.message
      });
    }
  }
);

/**
 * POST /api/webhooks/paypal
 * Handle PayPal webhooks (placeholder)
 */
router.post('/paypal',
  express.json(),
  async (req, res) => {
    try {
      // TODO: Implement PayPal webhook handling
      console.log('PayPal webhook received:', req.body);

      res.json({
        success: true,
        received: true,
        message: 'PayPal webhook handling not yet implemented'
      });
    } catch (error) {
      console.error('PayPal webhook error:', error);
      res.status(400).json({
        success: false,
        error: 'Webhook processing failed',
        message: error.message
      });
    }
  }
);

/**
 * GET /api/webhooks/test
 * Test webhook endpoint (development only)
 */
router.get('/test', async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({
      success: false,
      error: 'Test endpoint not available in production'
    });
  }

  res.json({
    success: true,
    message: 'Webhook endpoint is accessible',
    endpoints: {
      stripe: '/api/webhooks/stripe',
      paypal: '/api/webhooks/paypal'
    }
  });
});

module.exports = router;
