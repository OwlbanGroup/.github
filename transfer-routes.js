/**
 * Transfer Routes Module
 * Express routes for Plaid Transfer API endpoints
 */

const express = require('express');
const PlaidTransferService = require('./transfer-service');
const { logger, logError, logInfo } = require('./logger');

const router = express.Router();
const transferService = new PlaidTransferService();

// ==================== TRANSFER AUTHORIZATION ====================

/**
 * POST /api/transfer/authorization/create
 * Create a transfer authorization
 */
router.post('/authorization/create', async (req, res) => {
  try {
    const {
      accessToken,
      accountId,
      type,
      network,
      amount,
      achClass,
      user,
      device,
      originationAccountId,
      isoCurrencyCode,
      userPresent,
      metadata
    } = req.body;

    // Validation
    if (!accessToken || !accountId || !type || !network || !amount) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: accessToken, accountId, type, network, amount'
      });
    }

    if (!['debit', 'credit'].includes(type)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid type. Must be "debit" or "credit"'
      });
    }

    if (!['ach', 'same-day-ach', 'rtp', 'wire'].includes(network)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid network. Must be "ach", "same-day-ach", "rtp", or "wire"'
      });
    }

    const result = await transferService.createTransferAuthorization({
      accessToken,
      accountId,
      type,
      network,
      amount,
      achClass,
      user,
      device,
      originationAccountId,
      isoCurrencyCode,
      userPresent,
      metadata
    });

    logInfo(`Transfer authorization created: ${result.authorizationId}`, req);

    res.json({
      success: true,
      authorization: result
    });
  } catch (error) {
    logError(error, req, 'Create transfer authorization');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/transfer/authorization/cancel
 * Cancel a transfer authorization
 */
router.post('/authorization/cancel', async (req, res) => {
  try {
    const { authorizationId } = req.body;

    if (!authorizationId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: authorizationId'
      });
    }

    const result = await transferService.cancelTransferAuthorization(authorizationId);

    logInfo(`Transfer authorization cancelled: ${authorizationId}`, req);

    res.json(result);
  } catch (error) {
    logError(error, req, 'Cancel transfer authorization');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ==================== TRANSFER OPERATIONS ====================

/**
 * POST /api/transfer/create
 * Create a transfer
 */
router.post('/create', async (req, res) => {
  try {
    const {
      accessToken,
      accountId,
      authorizationId,
      type,
      network,
      amount,
      description,
      achClass,
      user,
      metadata,
      originationAccountId,
      isoCurrencyCode,
      facilitatorFee,
      customTag,
      requireGuarantee
    } = req.body;

    // Validation
    if (!accessToken || !accountId || !type || !network || !amount || !description) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: accessToken, accountId, type, network, amount, description'
      });
    }

    const result = await transferService.createTransfer({
      accessToken,
      accountId,
      authorizationId,
      type,
      network,
      amount,
      description,
      achClass,
      user,
      metadata,
      originationAccountId,
      isoCurrencyCode,
      facilitatorFee,
      customTag,
      requireGuarantee
    });

    logInfo(`Transfer created: ${result.transferId}`, req);

    res.json({
      success: true,
      transfer: result
    });
  } catch (error) {
    logError(error, req, 'Create transfer');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/transfer/cancel
 * Cancel a transfer
 */
router.post('/cancel', async (req, res) => {
  try {
    const { transferId } = req.body;

    if (!transferId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: transferId'
      });
    }

    const result = await transferService.cancelTransfer(transferId);

    logInfo(`Transfer cancelled: ${transferId}`, req);

    res.json(result);
  } catch (error) {
    logError(error, req, 'Cancel transfer');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/transfer/get
 * Get transfer details
 */
router.post('/get', async (req, res) => {
  try {
    const { transferId } = req.body;

    if (!transferId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: transferId'
      });
    }

    const result = await transferService.getTransfer(transferId);

    res.json({
      success: true,
      transfer: result
    });
  } catch (error) {
    logError(error, req, 'Get transfer');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/transfer/list
 * List transfers
 */
router.post('/list', async (req, res) => {
  try {
    const {
      startDate,
      endDate,
      count,
      offset,
      originationAccountId,
      fundingAccountId
    } = req.body;

    const result = await transferService.listTransfers({
      startDate,
      endDate,
      count,
      offset,
      originationAccountId,
      fundingAccountId
    });

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    logError(error, req, 'List transfers');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ==================== TRANSFER EVENTS ====================

/**
 * POST /api/transfer/event/list
 * List transfer events
 */
router.post('/event/list', async (req, res) => {
  try {
    const {
      startDate,
      endDate,
      transferId,
      accountId,
      transferType,
      eventTypes,
      sweepId,
      count,
      offset,
      originationAccountId,
      fundingAccountId
    } = req.body;

    const result = await transferService.listTransferEvents({
      startDate,
      endDate,
      transferId,
      accountId,
      transferType,
      eventTypes,
      sweepId,
      count,
      offset,
      originationAccountId,
      fundingAccountId
    });

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    logError(error, req, 'List transfer events');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/transfer/event/sync
 * Sync transfer events
 */
router.post('/event/sync', async (req, res) => {
  try {
    const { afterId, count } = req.body;

    const result = await transferService.syncTransferEvents({
      afterId,
      count
    });

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    logError(error, req, 'Sync transfer events');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ==================== RECURRING TRANSFERS ====================

/**
 * POST /api/transfer/recurring/create
 * Create a recurring transfer
 */
router.post('/recurring/create', async (req, res) => {
  try {
    const {
      accessToken,
      accountId,
      fundingAccountId,
      type,
      network,
      amount,
      description,
      achClass,
      schedule,
      user,
      testClock
    } = req.body;

    // Validation
    if (!accessToken || !accountId || !type || !network || !amount || !description || !schedule) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: accessToken, accountId, type, network, amount, description, schedule'
      });
    }

    const result = await transferService.createRecurringTransfer({
      accessToken,
      accountId,
      fundingAccountId,
      type,
      network,
      amount,
      description,
      achClass,
      schedule,
      user,
      testClock
    });

    logInfo(`Recurring transfer created: ${result.recurringTransferId}`, req);

    res.json({
      success: true,
      recurringTransfer: result
    });
  } catch (error) {
    logError(error, req, 'Create recurring transfer');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/transfer/recurring/cancel
 * Cancel a recurring transfer
 */
router.post('/recurring/cancel', async (req, res) => {
  try {
    const { recurringTransferId } = req.body;

    if (!recurringTransferId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: recurringTransferId'
      });
    }

    const result = await transferService.cancelRecurringTransfer(recurringTransferId);

    logInfo(`Recurring transfer cancelled: ${recurringTransferId}`, req);

    res.json(result);
  } catch (error) {
    logError(error, req, 'Cancel recurring transfer');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/transfer/recurring/get
 * Get recurring transfer details
 */
router.post('/recurring/get', async (req, res) => {
  try {
    const { recurringTransferId } = req.body;

    if (!recurringTransferId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: recurringTransferId'
      });
    }

    const result = await transferService.getRecurringTransfer(recurringTransferId);

    res.json({
      success: true,
      recurringTransfer: result
    });
  } catch (error) {
    logError(error, req, 'Get recurring transfer');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/transfer/recurring/list
 * List recurring transfers
 */
router.post('/recurring/list', async (req, res) => {
  try {
    const { startDate, endDate, count, offset } = req.body;

    const result = await transferService.listRecurringTransfers({
      startDate,
      endDate,
      count,
      offset
    });

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    logError(error, req, 'List recurring transfers');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ==================== REFUNDS ====================

/**
 * POST /api/transfer/refund/create
 * Create a refund
 */
router.post('/refund/create', async (req, res) => {
  try {
    const { transferId, amount, idempotencyKey } = req.body;

    if (!transferId || !amount) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: transferId, amount'
      });
    }

    const result = await transferService.createRefund({
      transferId,
      amount,
      idempotencyKey
    });

    logInfo(`Refund created: ${result.refundId} for transfer ${transferId}`, req);

    res.json({
      success: true,
      refund: result
    });
  } catch (error) {
    logError(error, req, 'Create refund');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/transfer/refund/cancel
 * Cancel a refund
 */
router.post('/refund/cancel', async (req, res) => {
  try {
    const { refundId } = req.body;

    if (!refundId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: refundId'
      });
    }

    const result = await transferService.cancelRefund(refundId);

    logInfo(`Refund cancelled: ${refundId}`, req);

    res.json(result);
  } catch (error) {
    logError(error, req, 'Cancel refund');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/transfer/refund/get
 * Get refund details
 */
router.post('/refund/get', async (req, res) => {
  try {
    const { refundId } = req.body;

    if (!refundId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: refundId'
      });
    }

    const result = await transferService.getRefund(refundId);

    res.json({
      success: true,
      refund: result
    });
  } catch (error) {
    logError(error, req, 'Get refund');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ==================== SWEEPS ====================

/**
 * POST /api/transfer/sweep/get
 * Get sweep details
 */
router.post('/sweep/get', async (req, res) => {
  try {
    const { sweepId } = req.body;

    if (!sweepId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: sweepId'
      });
    }

    const result = await transferService.getSweep(sweepId);

    res.json({
      success: true,
      sweep: result
    });
  } catch (error) {
    logError(error, req, 'Get sweep');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/transfer/sweep/list
 * List sweeps
 */
router.post('/sweep/list', async (req, res) => {
  try {
    const { startDate, endDate, count, offset, fundingAccountId } = req.body;

    const result = await transferService.listSweeps({
      startDate,
      endDate,
      count,
      offset,
      fundingAccountId
    });

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    logError(error, req, 'List sweeps');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// ==================== ACCOUNT LINKING ====================

/**
 * POST /api/transfer/capabilities/get
 * Get transfer capabilities (RTP eligibility)
 */
router.post('/capabilities/get', async (req, res) => {
  try {
    const { accessToken, accountId } = req.body;

    if (!accessToken || !accountId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: accessToken, accountId'
      });
    }

    const result = await transferService.getTransferCapabilities({
      accessToken,
      accountId
    });

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    logError(error, req, 'Get transfer capabilities');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/transfer/intent/create
 * Create a transfer intent (for Transfer UI)
 */
router.post('/intent/create', async (req, res) => {
  try {
    const {
      userId,
      amount,
      mode,
      achClass,
      description,
      metadata,
      isoCurrencyCode
    } = req.body;

    if (!userId || !amount || !mode) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: userId, amount, mode'
      });
    }

    const result = await transferService.createTransferIntent({
      userId,
      amount,
      mode,
      achClass,
      description,
      metadata,
      isoCurrencyCode
    });

    logInfo(`Transfer intent created: ${result.intentId}`, req);

    res.json({
      success: true,
      intent: result
    });
  } catch (error) {
    logError(error, req, 'Create transfer intent');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/transfer/intent/get
 * Get transfer intent details
 */
router.post('/intent/get', async (req, res) => {
  try {
    const { intentId } = req.body;

    if (!intentId) {
      return res.status(400).json({
        success: false,
        error: 'Missing required field: intentId'
      });
    }

    const result = await transferService.getTransferIntent(intentId);

    res.json({
      success: true,
      intent: result
    });
  } catch (error) {
    logError(error, req, 'Get transfer intent');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * POST /api/transfer/migrate_account
 * Migrate account for Transfer
 */
router.post('/migrate_account', async (req, res) => {
  try {
    const {
      accountNumber,
      routingNumber,
      accountType,
      wireRoutingNumber
    } = req.body;

    if (!accountNumber || !routingNumber || !accountType) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: accountNumber, routingNumber, accountType'
      });
    }

    const result = await transferService.migrateAccount({
      accountNumber,
      routingNumber,
      accountType,
      wireRoutingNumber
    });

    logInfo(`Account migrated for Transfer`, req);

    res.json({
      success: true,
      ...result
    });
  } catch (error) {
    logError(error, req, 'Migrate account');
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
