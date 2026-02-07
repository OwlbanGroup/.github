/**
 * Plaid Transfer Service Module
 * Handles integration with Plaid Transfer API for reading transfers and events
 */

const { Configuration, PlaidApi, PlaidEnvironments } = require('plaid');
const { logger } = require('./logger');

/**
 * PlaidTransferService - Manages Plaid Transfer API operations
 */
class PlaidTransferService {
  constructor() {
    const clientId = process.env.PLAID_CLIENT_ID;
    const secret = process.env.PLAID_SECRET;
    const environment = process.env.PLAID_ENV || 'sandbox';

    if (!clientId || !secret) {
      logger.warn('Plaid Transfer credentials not configured');
    }

    // Map environment string to Plaid environment
    const envMap = {
      sandbox: PlaidEnvironments.sandbox,
      development: PlaidEnvironments.development,
      production: PlaidEnvironments.production
    };

    const configuration = new Configuration({
      basePath: envMap[environment] || PlaidEnvironments.sandbox,
      baseOptions: {
        headers: {
          'PLAID-CLIENT-ID': clientId,
          'PLAID-SECRET': secret,
        },
      },
    });

    this.client = new PlaidApi(configuration);
    this.clientId = clientId;
    this.secret = secret;
  }

  /**
   * Retrieve information about a specific transfer
   * @param {string} transferId - Plaid's unique identifier for a transfer
   * @param {string} authorizationId - Plaid's unique identifier for a transfer authorization (optional)
   * @returns {Promise<Object>} Transfer object
   */
  async getTransfer(transferId = null, authorizationId = null) {
    try {
      const request = {
        client_id: this.clientId,
        secret: this.secret,
      };

      if (transferId) {
        request.transfer_id = transferId;
      } else if (authorizationId) {
        request.authorization_id = authorizationId;
      } else {
        throw new Error('Either transfer_id or authorization_id must be provided');
      }

      const response = await this.client.transferGet(request);
      logger.info(`Retrieved transfer: ${transferId || authorizationId}`);
      return response.data;
    } catch (error) {
      logger.error(`Error retrieving transfer: ${error.message}`);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * List transfers with optional filters
   * @param {Object} options - Filter options
   * @param {string} options.startDate - Start created datetime (RFC 3339 format)
   * @param {string} options.endDate - End created datetime (RFC 3339 format)
   * @param {number} options.count - Maximum number of transfers to return (default: 25, max: 25)
   * @param {number} options.offset - Number of transfers to skip (default: 0)
   * @param {string} options.originatorClientId - Filter by originator client ID
   * @param {string} options.fundingAccountId - Filter by funding account ID
   * @returns {Promise<Object>} List of transfers
   */
  async listTransfers(options = {}) {
    try {
      const request = {
        client_id: this.clientId,
        secret: this.secret,
        start_date: options.startDate,
        end_date: options.endDate,
        count: Math.min(options.count || 25, 25),
        offset: options.offset || 0,
      };

      if (options.originatorClientId) {
        request.originator_client_id = options.originatorClientId;
      }

      if (options.fundingAccountId) {
        request.funding_account_id = options.fundingAccountId;
      }

      const response = await this.client.transferList(request);
      logger.info(`Listed ${response.data.transfers.length} transfers`);
      return response.data;
    } catch (error) {
      logger.error(`Error listing transfers: ${error.message}`);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * List transfer events based on filter criteria
   * @param {Object} options - Filter options
   * @param {string} options.startDate - Start created datetime (RFC 3339 format)
   * @param {string} options.endDate - End created datetime (RFC 3339 format)
   * @param {string} options.transferId - Filter by transfer ID
   * @param {string} options.accountId - Filter by account ID
   * @param {string} options.transferType - Filter by transfer type (debit or credit)
   * @param {Array<string>} options.eventTypes - Filter by event types
   * @param {string} options.sweepId - Filter by sweep ID
   * @param {number} options.count - Maximum number of events to return (default: 25, max: 25)
   * @param {number} options.offset - Number of events to skip (default: 0)
   * @param {string} options.originatorClientId - Filter by originator client ID
   * @param {string} options.fundingAccountId - Filter by funding account ID
   * @returns {Promise<Object>} List of transfer events
   */
  async listTransferEvents(options = {}) {
    try {
      const request = {
        client_id: this.clientId,
        secret: this.secret,
        count: Math.min(options.count || 25, 25),
        offset: options.offset || 0,
      };

      if (options.startDate) request.start_date = options.startDate;
      if (options.endDate) request.end_date = options.endDate;
      if (options.transferId) request.transfer_id = options.transferId;
      if (options.accountId) request.account_id = options.accountId;
      if (options.transferType) request.transfer_type = options.transferType;
      if (options.eventTypes) request.event_types = options.eventTypes;
      if (options.sweepId) request.sweep_id = options.sweepId;
      if (options.originatorClientId) request.originator_client_id = options.originatorClientId;
      if (options.fundingAccountId) request.funding_account_id = options.fundingAccountId;

      const response = await this.client.transferEventList(request);
      logger.info(`Listed ${response.data.transfer_events.length} transfer events`);
      return response.data;
    } catch (error) {
      logger.error(`Error listing transfer events: ${error.message}`);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * Sync transfer events - request up to the next 500 transfer events after a specific event_id
   * @param {number} afterId - The latest (largest) event_id fetched, or 0 initially
   * @param {number} count - Maximum number of events to return (default: 100, max: 500)
   * @returns {Promise<Object>} Transfer events and has_more flag
   */
  async syncTransferEvents(afterId = 0, count = 100) {
    try {
      const request = {
        client_id: this.clientId,
        secret: this.secret,
        after_id: afterId,
        count: Math.min(count, 500),
      };

      const response = await this.client.transferEventSync(request);
      logger.info(`Synced ${response.data.transfer_events.length} transfer events after ID ${afterId}`);
      return response.data;
    } catch (error) {
      logger.error(`Error syncing transfer events: ${error.message}`);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * Retrieve information about a sweep
   * @param {string} sweepId - Plaid's unique identifier for the sweep
   * @returns {Promise<Object>} Sweep object
   */
  async getSweep(sweepId) {
    try {
      const request = {
        client_id: this.clientId,
        secret: this.secret,
        sweep_id: sweepId,
      };

      const response = await this.client.transferSweepGet(request);
      logger.info(`Retrieved sweep: ${sweepId}`);
      return response.data;
    } catch (error) {
      logger.error(`Error retrieving sweep: ${error.message}`);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * List sweeps matching the given filters
   * @param {Object} options - Filter options
   * @param {string} options.startDate - Start created datetime (RFC 3339 format)
   * @param {string} options.endDate - End created datetime (RFC 3339 format)
   * @param {number} options.count - Maximum number of sweeps to return (default: 25, max: 25)
   * @param {number} options.offset - Number of sweeps to skip (default: 0)
   * @param {string} options.amount - Filter by amount
   * @param {string} options.status - Filter by status
   * @param {string} options.originatorClientId - Filter by originator client ID
   * @param {string} options.fundingAccountId - Filter by funding account ID
   * @param {string} options.transferId - Filter by transfer ID
   * @param {string} options.trigger - Filter by trigger type
   * @returns {Promise<Object>} List of sweeps
   */
  async listSweeps(options = {}) {
    try {
      const request = {
        client_id: this.clientId,
        secret: this.secret,
        count: Math.min(options.count || 25, 25),
        offset: options.offset || 0,
      };

      if (options.startDate) request.start_date = options.startDate;
      if (options.endDate) request.end_date = options.endDate;
      if (options.amount) request.amount = options.amount;
      if (options.status) request.status = options.status;
      if (options.originatorClientId) request.originator_client_id = options.originatorClientId;
      if (options.fundingAccountId) request.funding_account_id = options.fundingAccountId;
      if (options.transferId) request.transfer_id = options.transferId;
      if (options.trigger) request.trigger = options.trigger;

      const response = await this.client.transferSweepList(request);
      logger.info(`Listed ${response.data.sweeps.length} sweeps`);
      return response.data;
    } catch (error) {
      logger.error(`Error listing sweeps: ${error.message}`);
      throw this.handlePlaidError(error);
    }
  }

  /**
   * Handle Plaid API errors and format them consistently
   * @param {Error} error - The error object from Plaid API
   * @returns {Error} Formatted error
   */
  handlePlaidError(error) {
    if (error.response && error.response.data) {
      const plaidError = error.response.data;
      const formattedError = new Error(
        plaidError.error_message || 'Plaid API error'
      );
      formattedError.statusCode = error.response.status;
      formattedError.plaidErrorCode = plaidError.error_code;
      formattedError.plaidErrorType = plaidError.error_type;
      formattedError.displayMessage = plaidError.display_message;
      return formattedError;
    }
    return error;
  }
}

module.exports = { PlaidTransferService };
