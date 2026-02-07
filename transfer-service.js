/**
 * Transfer Service Module
 * Handles Plaid Transfer API integration
 */

const { Configuration, PlaidApi, PlaidEnvironments, Products, CountryCode } = require('plaid');
const { financialConfig } = require('./financial-config');
const {
  Transfer,
  TransferAuthorization,
  RecurringTransfer,
  TransferRefund,
  TransferEvent,
  TransferSweep,
  TransferIntent,
  TransferOriginator,
  TransferLedger,
  TransferLedgerEvent,
  TransferTestClock
} = require('./transfer-models');

/**
 * Plaid Transfer Service
 * Manages all Transfer API operations
 */
class PlaidTransferService {
  constructor() {
    // Initialize Plaid client
    const configuration = new Configuration({
      basePath: PlaidEnvironments[financialConfig.plaid.environment],
      baseOptions: {
        headers: {
          'PLAID-CLIENT-ID': financialConfig.plaid.clientId,
          'PLAID-SECRET': financialConfig.plaid.secret,
        },
      },
    });

    this.client = new PlaidApi(configuration);
  }

  // ==================== TRANSFER AUTHORIZATION ====================

  /**
   * Create a transfer authorization
   * @param {Object} params - Authorization parameters
   * @returns {Promise<Object>} Authorization response
   */
  async createTransferAuthorization(params) {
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
        isoCurrencyCode = 'USD',
        userPresent,
        metadata
      } = params;

      const request = {
        access_token: accessToken,
        account_id: accountId,
        type,
        network,
        amount: amount.toString(),
        ach_class: achClass,
        user,
        device,
        origination_account_id: originationAccountId,
        iso_currency_code: isoCurrencyCode,
        user_present: userPresent,
        metadata
      };

      const response = await this.client.transferAuthorizationCreate(request);
      const authorization = response.data.authorization;

      // Save to database
      await TransferAuthorization.findOneAndUpdate(
        { authorizationId: authorization.id },
        {
          authorizationId: authorization.id,
          accessToken,
          accountId,
          type,
          network,
          amount,
          currency: isoCurrencyCode,
          user,
          decision: authorization.decision,
          decisionRationale: authorization.decision_rationale,
          proposedTransfer: authorization.proposed_transfer,
          created: new Date(authorization.created)
        },
        { upsert: true, new: true }
      );

      return {
        authorizationId: authorization.id,
        decision: authorization.decision,
        decisionRationale: authorization.decision_rationale,
        proposedTransfer: authorization.proposed_transfer,
        created: authorization.created
      };
    } catch (error) {
      console.error('Transfer authorization creation failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * Cancel a transfer authorization
   * @param {string} authorizationId - Authorization ID to cancel
   * @returns {Promise<Object>} Cancellation response
   */
  async cancelTransferAuthorization(authorizationId) {
    try {
      const response = await this.client.transferAuthorizationCancel({
        authorization_id: authorizationId
      });

      // Update database
      await TransferAuthorization.findOneAndUpdate(
        { authorizationId },
        { 
          decision: 'cancelled',
          updatedAt: new Date()
        }
      );

      return {
        success: true,
        authorizationId
      };
    } catch (error) {
      console.error('Transfer authorization cancellation failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  // ==================== TRANSFER OPERATIONS ====================

  /**
   * Create a transfer
   * @param {Object} params - Transfer parameters
   * @returns {Promise<Object>} Transfer response
   */
  async createTransfer(params) {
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
        isoCurrencyCode = 'USD',
        facilitatorFee,
        customTag,
        requireGuarantee
      } = params;

      const request = {
        access_token: accessToken,
        account_id: accountId,
        authorization_id: authorizationId,
        type,
        network,
        amount: amount.toString(),
        description,
        ach_class: achClass,
        user,
        metadata,
        origination_account_id: originationAccountId,
        iso_currency_code: isoCurrencyCode,
        facilitator_fee: facilitatorFee,
        custom_tag: customTag,
        require_guarantee: requireGuarantee
      };

      const response = await this.client.transferCreate(request);
      const transfer = response.data.transfer;

      // Save to database
      await Transfer.findOneAndUpdate(
        { transferId: transfer.id },
        {
          transferId: transfer.id,
          accessToken,
          accountId,
          authorizationId,
          type,
          network,
          amount,
          currency: isoCurrencyCode,
          description,
          achClass,
          user,
          metadata,
          status: transfer.status,
          sweepStatus: transfer.sweep_status,
          created: new Date(transfer.created),
          expectedSettlementDate: transfer.expected_settlement_date ? new Date(transfer.expected_settlement_date) : null,
          expectedSweepSettlementDate: transfer.expected_sweep_settlement_date ? new Date(transfer.expected_sweep_settlement_date) : null,
          guaranteeDecision: transfer.guarantee_decision,
          guaranteeDecisionRationale: transfer.guarantee_decision_rationale,
          originatorClientId: transfer.originator_client_id,
          fundingAccountId: transfer.funding_account_id
        },
        { upsert: true, new: true }
      );

      return {
        transferId: transfer.id,
        status: transfer.status,
        created: transfer.created,
        expectedSettlementDate: transfer.expected_settlement_date,
        guaranteeDecision: transfer.guarantee_decision
      };
    } catch (error) {
      console.error('Transfer creation failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * Cancel a transfer
   * @param {string} transferId - Transfer ID to cancel
   * @returns {Promise<Object>} Cancellation response
   */
  async cancelTransfer(transferId) {
    try {
      const response = await this.client.transferCancel({
        transfer_id: transferId
      });

      // Update database
      await Transfer.findOneAndUpdate(
        { transferId },
        { 
          status: 'cancelled',
          updatedAt: new Date()
        }
      );

      return {
        success: true,
        transferId
      };
    } catch (error) {
      console.error('Transfer cancellation failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * Get transfer details
   * @param {string} transferId - Transfer ID
   * @returns {Promise<Object>} Transfer details
   */
  async getTransfer(transferId) {
    try {
      const response = await this.client.transferGet({
        transfer_id: transferId
      });

      const transfer = response.data.transfer;

      // Update database
      await Transfer.findOneAndUpdate(
        { transferId: transfer.id },
        {
          status: transfer.status,
          sweepStatus: transfer.sweep_status,
          failureReason: transfer.failure_reason,
          updatedAt: new Date()
        }
      );

      return {
        transferId: transfer.id,
        accountId: transfer.account_id,
        type: transfer.type,
        network: transfer.network,
        amount: transfer.amount,
        description: transfer.description,
        status: transfer.status,
        sweepStatus: transfer.sweep_status,
        created: transfer.created,
        expectedSettlementDate: transfer.expected_settlement_date,
        failureReason: transfer.failure_reason,
        metadata: transfer.metadata
      };
    } catch (error) {
      console.error('Get transfer failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * List transfers
   * @param {Object} params - List parameters
   * @returns {Promise<Object>} List of transfers
   */
  async listTransfers(params = {}) {
    try {
      const {
        startDate,
        endDate,
        count = 25,
        offset = 0,
        originationAccountId,
        fundingAccountId
      } = params;

      const request = {
        start_date: startDate,
        end_date: endDate,
        count,
        offset,
        origination_account_id: originationAccountId,
        funding_account_id: fundingAccountId
      };

      const response = await this.client.transferList(request);

      return {
        transfers: response.data.transfers.map(t => ({
          transferId: t.id,
          accountId: t.account_id,
          type: t.type,
          network: t.network,
          amount: t.amount,
          description: t.description,
          status: t.status,
          created: t.created
        })),
        total: response.data.transfers.length
      };
    } catch (error) {
      console.error('List transfers failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  // ==================== TRANSFER EVENTS ====================

  /**
   * List transfer events
   * @param {Object} params - Event list parameters
   * @returns {Promise<Object>} List of events
   */
  async listTransferEvents(params = {}) {
    try {
      const {
        startDate,
        endDate,
        transferId,
        accountId,
        transferType,
        eventTypes,
        sweepId,
        count = 25,
        offset = 0,
        originationAccountId,
        fundingAccountId
      } = params;

      const request = {
        start_date: startDate,
        end_date: endDate,
        transfer_id: transferId,
        account_id: accountId,
        transfer_type: transferType,
        event_types: eventTypes,
        sweep_id: sweepId,
        count,
        offset,
        origination_account_id: originationAccountId,
        funding_account_id: fundingAccountId
      };

      const response = await this.client.transferEventList(request);

      // Save events to database
      for (const event of response.data.transfer_events) {
        await TransferEvent.findOneAndUpdate(
          { eventId: event.event_id },
          {
            eventId: event.event_id,
            eventType: event.event_type,
            transferId: event.transfer_id,
            transferType: event.transfer_type,
            transferAmount: event.transfer_amount,
            failureReason: event.failure_reason,
            sweepId: event.sweep_id,
            sweepAmount: event.sweep_amount,
            refundId: event.refund_id,
            originatorClientId: event.originator_client_id,
            accountId: event.account_id,
            fundingAccountId: event.funding_account_id,
            timestamp: new Date(event.timestamp)
          },
          { upsert: true, new: true }
        );
      }

      return {
        events: response.data.transfer_events.map(e => ({
          eventId: e.event_id,
          eventType: e.event_type,
          transferId: e.transfer_id,
          transferAmount: e.transfer_amount,
          timestamp: e.timestamp
        })),
        total: response.data.transfer_events.length
      };
    } catch (error) {
      console.error('List transfer events failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * Sync transfer events
   * @param {Object} params - Sync parameters
   * @returns {Promise<Object>} Synced events
   */
  async syncTransferEvents(params = {}) {
    try {
      const {
        afterId,
        count = 25
      } = params;

      const request = {
        after_id: afterId,
        count
      };

      const response = await this.client.transferEventSync(request);

      // Save events to database
      for (const event of response.data.transfer_events) {
        await TransferEvent.findOneAndUpdate(
          { eventId: event.event_id },
          {
            eventId: event.event_id,
            eventType: event.event_type,
            transferId: event.transfer_id,
            transferType: event.transfer_type,
            transferAmount: event.transfer_amount,
            timestamp: new Date(event.timestamp)
          },
          { upsert: true, new: true }
        );
      }

      return {
        events: response.data.transfer_events,
        hasMore: response.data.has_more
      };
    } catch (error) {
      console.error('Sync transfer events failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  // ==================== RECURRING TRANSFERS ====================

  /**
   * Create a recurring transfer
   * @param {Object} params - Recurring transfer parameters
   * @returns {Promise<Object>} Recurring transfer response
   */
  async createRecurringTransfer(params) {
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
      } = params;

      const request = {
        access_token: accessToken,
        account_id: accountId,
        funding_account_id: fundingAccountId,
        type,
        network,
        amount: amount.toString(),
        description,
        ach_class: achClass,
        schedule,
        user,
        test_clock: testClock
      };

      const response = await this.client.transferRecurringCreate(request);
      const recurring = response.data.recurring_transfer;

      // Save to database
      await RecurringTransfer.findOneAndUpdate(
        { recurringTransferId: recurring.recurring_transfer_id },
        {
          recurringTransferId: recurring.recurring_transfer_id,
          accessToken,
          accountId,
          fundingAccountId,
          type,
          network,
          amount,
          description,
          achClass,
          schedule: recurring.schedule,
          user,
          status: recurring.status,
          testClock,
          nextOriginationDate: recurring.next_origination_date ? new Date(recurring.next_origination_date) : null,
          created: new Date(recurring.created)
        },
        { upsert: true, new: true }
      );

      return {
        recurringTransferId: recurring.recurring_transfer_id,
        status: recurring.status,
        schedule: recurring.schedule,
        nextOriginationDate: recurring.next_origination_date,
        created: recurring.created
      };
    } catch (error) {
      console.error('Recurring transfer creation failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * Cancel a recurring transfer
   * @param {string} recurringTransferId - Recurring transfer ID
   * @returns {Promise<Object>} Cancellation response
   */
  async cancelRecurringTransfer(recurringTransferId) {
    try {
      const response = await this.client.transferRecurringCancel({
        recurring_transfer_id: recurringTransferId
      });

      // Update database
      await RecurringTransfer.findOneAndUpdate(
        { recurringTransferId },
        { 
          status: 'cancelled',
          updatedAt: new Date()
        }
      );

      return {
        success: true,
        recurringTransferId
      };
    } catch (error) {
      console.error('Recurring transfer cancellation failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * Get recurring transfer details
   * @param {string} recurringTransferId - Recurring transfer ID
   * @returns {Promise<Object>} Recurring transfer details
   */
  async getRecurringTransfer(recurringTransferId) {
    try {
      const response = await this.client.transferRecurringGet({
        recurring_transfer_id: recurringTransferId
      });

      const recurring = response.data.recurring_transfer;

      return {
        recurringTransferId: recurring.recurring_transfer_id,
        accountId: recurring.account_id,
        type: recurring.type,
        network: recurring.network,
        amount: recurring.amount,
        description: recurring.description,
        status: recurring.status,
        schedule: recurring.schedule,
        nextOriginationDate: recurring.next_origination_date,
        created: recurring.created
      };
    } catch (error) {
      console.error('Get recurring transfer failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * List recurring transfers
   * @param {Object} params - List parameters
   * @returns {Promise<Object>} List of recurring transfers
   */
  async listRecurringTransfers(params = {}) {
    try {
      const {
        startDate,
        endDate,
        count = 25,
        offset = 0
      } = params;

      const request = {
        start_date: startDate,
        end_date: endDate,
        count,
        offset
      };

      const response = await this.client.transferRecurringList(request);

      return {
        recurringTransfers: response.data.recurring_transfers.map(r => ({
          recurringTransferId: r.recurring_transfer_id,
          accountId: r.account_id,
          type: r.type,
          amount: r.amount,
          status: r.status,
          nextOriginationDate: r.next_origination_date
        })),
        total: response.data.recurring_transfers.length
      };
    } catch (error) {
      console.error('List recurring transfers failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  // ==================== REFUNDS ====================

  /**
   * Create a refund
   * @param {Object} params - Refund parameters
   * @returns {Promise<Object>} Refund response
   */
  async createRefund(params) {
    try {
      const {
        transferId,
        amount,
        idempotencyKey
      } = params;

      const request = {
        transfer_id: transferId,
        amount: amount.toString(),
        idempotency_key: idempotencyKey
      };

      const response = await this.client.transferRefundCreate(request);
      const refund = response.data.refund;

      // Save to database
      await TransferRefund.findOneAndUpdate(
        { refundId: refund.id },
        {
          refundId: refund.id,
          transferId,
          amount,
          status: refund.status,
          created: new Date(refund.created),
          expectedSettlementDate: refund.expected_settlement_date ? new Date(refund.expected_settlement_date) : null
        },
        { upsert: true, new: true }
      );

      return {
        refundId: refund.id,
        status: refund.status,
        created: refund.created,
        expectedSettlementDate: refund.expected_settlement_date
      };
    } catch (error) {
      console.error('Refund creation failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * Cancel a refund
   * @param {string} refundId - Refund ID
   * @returns {Promise<Object>} Cancellation response
   */
  async cancelRefund(refundId) {
    try {
      const response = await this.client.transferRefundCancel({
        refund_id: refundId
      });

      // Update database
      await TransferRefund.findOneAndUpdate(
        { refundId },
        { 
          status: 'cancelled',
          updatedAt: new Date()
        }
      );

      return {
        success: true,
        refundId
      };
    } catch (error) {
      console.error('Refund cancellation failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * Get refund details
   * @param {string} refundId - Refund ID
   * @returns {Promise<Object>} Refund details
   */
  async getRefund(refundId) {
    try {
      const response = await this.client.transferRefundGet({
        refund_id: refundId
      });

      const refund = response.data.refund;

      return {
        refundId: refund.id,
        transferId: refund.transfer_id,
        amount: refund.amount,
        status: refund.status,
        created: refund.created,
        expectedSettlementDate: refund.expected_settlement_date,
        failureReason: refund.failure_reason
      };
    } catch (error) {
      console.error('Get refund failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  // ==================== SWEEPS ====================

  /**
   * Get sweep details
   * @param {string} sweepId - Sweep ID
   * @returns {Promise<Object>} Sweep details
   */
  async getSweep(sweepId) {
    try {
      const response = await this.client.transferSweepGet({
        sweep_id: sweepId
      });

      const sweep = response.data.sweep;

      // Save to database
      await TransferSweep.findOneAndUpdate(
        { sweepId: sweep.id },
        {
          sweepId: sweep.id,
          fundingAccountId: sweep.funding_account_id,
          amount: sweep.amount,
          status: sweep.status,
          trigger: sweep.trigger,
          created: new Date(sweep.created),
          settledDate: sweep.settled_date ? new Date(sweep.settled_date) : null
        },
        { upsert: true, new: true }
      );

      return {
        sweepId: sweep.id,
        fundingAccountId: sweep.funding_account_id,
        amount: sweep.amount,
        status: sweep.status,
        created: sweep.created,
        settledDate: sweep.settled_date
      };
    } catch (error) {
      console.error('Get sweep failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * List sweeps
   * @param {Object} params - List parameters
   * @returns {Promise<Object>} List of sweeps
   */
  async listSweeps(params = {}) {
    try {
      const {
        startDate,
        endDate,
        count = 25,
        offset = 0,
        fundingAccountId
      } = params;

      const request = {
        start_date: startDate,
        end_date: endDate,
        count,
        offset,
        funding_account_id: fundingAccountId
      };

      const response = await this.client.transferSweepList(request);

      return {
        sweeps: response.data.sweeps.map(s => ({
          sweepId: s.id,
          fundingAccountId: s.funding_account_id,
          amount: s.amount,
          status: s.status,
          created: s.created
        })),
        total: response.data.sweeps.length
      };
    } catch (error) {
      console.error('List sweeps failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  // ==================== ACCOUNT LINKING ====================

  /**
   * Get transfer capabilities (RTP eligibility)
   * @param {Object} params - Capability check parameters
   * @returns {Promise<Object>} Capabilities response
   */
  async getTransferCapabilities(params) {
    try {
      const {
        accessToken,
        accountId
      } = params;

      const request = {
        access_token: accessToken,
        account_id: accountId
      };

      const response = await this.client.transferCapabilitiesGet(request);

      return {
        capabilities: response.data.capabilities,
        rtpEligible: response.data.capabilities?.rtp_eligible || false
      };
    } catch (error) {
      console.error('Get transfer capabilities failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * Create transfer intent (for Transfer UI)
   * @param {Object} params - Intent parameters
   * @returns {Promise<Object>} Intent response
   */
  async createTransferIntent(params) {
    try {
      const {
        userId,
        amount,
        mode,
        achClass,
        description,
        metadata,
        isoCurrencyCode = 'USD'
      } = params;

      const request = {
        user: {
          client_user_id: userId
        },
        amount: amount.toString(),
        mode,
        ach_class: achClass,
        description,
        metadata,
        iso_currency_code: isoCurrencyCode
      };

      const response = await this.client.transferIntentCreate(request);
      const intent = response.data.transfer_intent;

      // Save to database
      await TransferIntent.findOneAndUpdate(
        { intentId: intent.id },
        {
          intentId: intent.id,
          userId,
          amount,
          mode,
          achClass,
          description,
          metadata,
          status: intent.status,
          created: new Date(intent.created)
        },
        { upsert: true, new: true }
      );

      return {
        intentId: intent.id,
        status: intent.status,
        created: intent.created
      };
    } catch (error) {
      console.error('Create transfer intent failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * Get transfer intent details
   * @param {string} intentId - Intent ID
   * @returns {Promise<Object>} Intent details
   */
  async getTransferIntent(intentId) {
    try {
      const response = await this.client.transferIntentGet({
        transfer_intent_id: intentId
      });

      const intent = response.data.transfer_intent;

      return {
        intentId: intent.id,
        amount: intent.amount,
        mode: intent.mode,
        status: intent.status,
        authorizationId: intent.authorization_id,
        transferId: intent.transfer_id,
        created: intent.created
      };
    } catch (error) {
      console.error('Get transfer intent failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * Migrate account for Transfer
   * @param {Object} params - Migration parameters
   * @returns {Promise<Object>} Migration response
   */
  async migrateAccount(params) {
    try {
      const {
        accountNumber,
        routingNumber,
        accountType,
        wireRoutingNumber
      } = params;

      const request = {
        account_number: accountNumber,
        routing_number: routingNumber,
        account_type: accountType,
        wire_routing_number: wireRoutingNumber
      };

      const response = await this.client.transferMigrateAccount(request);

      return {
        accessToken: response.data.access_token,
        accountId: response.data.account_id
      };
    } catch (error) {
      console.error('Account migration failed:', error);
      throw this.handlePlaidError(error);
    }
  }

  // ==================== ERROR HANDLING ====================

  /**
   * Handle Plaid API errors
   * @param {Error} error - Plaid error
   * @returns {Error} Formatted error
   */
  handlePlaidError(error) {
    if (error.response) {
      const plaidError = error.response.data;
      return new Error(
        `Plaid Error: ${plaidError.error_message || plaidError.error_type} (${plaidError.error_code})`
      );
    }
    return error;
  }
}

module.exports = PlaidTransferService;
