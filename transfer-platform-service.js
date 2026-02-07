/**
 * Transfer for Platforms Service
 * Handles Plaid Transfer for Platforms API integration
 */

const axios = require('axios');
const FormData = require('form-data');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const { financialConfig } = require('./financial-config');
const {
  Originator,
  Person,
  RequirementSubmission,
  DocumentSubmission,
  FundingAccount
} = require('./transfer-platform-models');

class TransferPlatformService {
  constructor() {
    this.clientId = financialConfig.plaid.clientId || process.env.PLAID_CLIENT_ID;
    this.secret = financialConfig.plaid.secret || process.env.PLAID_SECRET;
    this.environment = financialConfig.plaid.environment || process.env.PLAID_ENV || 'sandbox';
    this.baseUrl = financialConfig.plaid.baseUrl[this.environment];
  }

  /**
   * Make authenticated request to Plaid API
   */
  async makeRequest(endpoint, data, headers = {}) {
    if (!this.clientId || !this.secret) {
      throw new Error('Plaid credentials not configured');
    }

    try {
      const response = await axios.post(`${this.baseUrl}${endpoint}`, {
        client_id: this.clientId,
        secret: this.secret,
        ...data
      }, {
        headers: {
          'Content-Type': 'application/json',
          ...headers
        },
        timeout: 30000
      });

      return response.data;
    } catch (error) {
      console.error(`Plaid API Error (${endpoint}):`, error.response?.data || error.message);
      throw new Error(error.response?.data?.error_message || error.message);
    }
  }

  /**
   * Create an originator for Transfer for Platforms
   * POST /transfer/platform/originator/create
   */
  async createOriginator(data) {
    const {
      originator_client_id,
      tos_acceptance_metadata,
      originator_reviewed_at,
      webhook
    } = data;

    // Validate required fields
    if (!originator_client_id) {
      throw new Error('originator_client_id is required');
    }
    if (!tos_acceptance_metadata) {
      throw new Error('tos_acceptance_metadata is required');
    }

    // Call Plaid API
    const response = await this.makeRequest('/transfer/platform/originator/create', {
      originator_client_id,
      tos_acceptance_metadata,
      originator_reviewed_at,
      webhook
    });

    // Save to database
    const originator = await Originator.findOneAndUpdate(
      { originatorClientId: originator_client_id },
      {
        originatorClientId: originator_client_id,
        tosAcceptanceMetadata: {
          agreementAccepted: tos_acceptance_metadata.agreement_accepted,
          originatorIpAddress: tos_acceptance_metadata.originator_ip_address,
          agreementAcceptedAt: new Date(tos_acceptance_metadata.agreement_accepted_at),
          originatorReviewedAt: new Date(originator_reviewed_at)
        },
        webhook,
        transferDiligenceStatus: 'submitted',
        updatedAt: new Date()
      },
      { upsert: true, new: true }
    );

    return {
      request_id: response.request_id,
      originator
    };
  }

  /**
   * Create a person associated with an originator
   * POST /transfer/platform/person/create
   */
  async createPerson(data) {
    const {
      originator_client_id,
      name,
      email_address,
      phone_number,
      address,
      id_number,
      date_of_birth,
      relationship_to_originator,
      ownership_percentage,
      title
    } = data;

    // Validate required fields
    if (!originator_client_id) {
      throw new Error('originator_client_id is required');
    }
    if (!name || !name.given_name || !name.family_name) {
      throw new Error('name with given_name and family_name is required');
    }

    // Call Plaid API
    const response = await this.makeRequest('/transfer/platform/person/create', {
      originator_client_id,
      name,
      email_address,
      phone_number,
      address,
      id_number,
      date_of_birth,
      relationship_to_originator,
      ownership_percentage,
      title
    });

    // Generate person_id if not provided by Plaid
    const personId = response.person_id || uuidv4();

    // Save to database
    const person = await Person.create({
      personId,
      originatorClientId: originator_client_id,
      name: {
        givenName: name.given_name,
        familyName: name.family_name
      },
      emailAddress: email_address,
      phoneNumber: phone_number,
      address,
      idNumber: id_number,
      dateOfBirth: date_of_birth ? new Date(date_of_birth) : undefined,
      relationshipToOriginator: relationship_to_originator,
      ownershipPercentage: ownership_percentage,
      title
    });

    return {
      person_id: personId,
      request_id: response.request_id,
      person
    };
  }

  /**
   * Submit additional onboarding requirements
   * POST /transfer/platform/requirement/submit
   */
  async submitRequirement(data) {
    const {
      originator_client_id,
      requirement_submissions
    } = data;

    // Validate required fields
    if (!originator_client_id) {
      throw new Error('originator_client_id is required');
    }
    if (!requirement_submissions || !Array.isArray(requirement_submissions) || requirement_submissions.length === 0) {
      throw new Error('requirement_submissions array is required');
    }
    if (requirement_submissions.length > 50) {
      throw new Error('Maximum 50 requirement submissions allowed');
    }

    // Call Plaid API
    const response = await this.makeRequest('/transfer/platform/requirement/submit', {
      originator_client_id,
      requirement_submissions
    });

    // Save submissions to database
    const savedSubmissions = [];
    for (const submission of requirement_submissions) {
      const saved = await RequirementSubmission.create({
        originatorClientId: originator_client_id,
        requirementType: submission.requirement_type,
        value: submission.value,
        personId: submission.person_id,
        status: 'pending'
      });
      savedSubmissions.push(saved);
    }

    // Update originator status
    await Originator.findOneAndUpdate(
      { originatorClientId: originator_client_id },
      {
        transferDiligenceStatus: 'under_review',
        updatedAt: new Date()
      }
    );

    return {
      request_id: response.request_id,
      submissions: savedSubmissions
    };
  }

  /**
   * Submit documents for verification
   * POST /transfer/platform/document/submit
   */
  async submitDocument(data) {
    const {
      originator_client_id,
      document_submission,
      requirement_type,
      person_id
    } = data;

    // Validate required fields
    if (!originator_client_id) {
      throw new Error('originator_client_id is required');
    }
    if (!document_submission) {
      throw new Error('document_submission is required');
    }
    if (!requirement_type) {
      throw new Error('requirement_type is required');
    }

    // Create FormData for multipart/form-data request
    const formData = new FormData();
    formData.append('originator_client_id', originator_client_id);
    formData.append('document_submission', document_submission);
    formData.append('requirement_type', requirement_type);
    if (person_id) {
      formData.append('person_id', person_id);
    }

    try {
      const response = await axios.post(
        `${this.baseUrl}/transfer/platform/document/submit`,
        formData,
        {
          headers: {
            ...formData.getHeaders(),
            'PLAID-CLIENT-ID': this.clientId,
            'PLAID-SECRET': this.secret
          },
          timeout: 60000 // Longer timeout for file uploads
        }
      );

      // Save document submission to database
      const documentRecord = await DocumentSubmission.create({
        originatorClientId: originator_client_id,
        requirementType: requirement_type,
        personId: person_id,
        documentName: document_submission.originalname || document_submission.name,
        documentSize: document_submission.size,
        mimeType: document_submission.mimetype || document_submission.type,
        documentPath: document_submission.path,
        status: 'pending'
      });

      return {
        request_id: response.data.request_id,
        document: documentRecord
      };
    } catch (error) {
      console.error('Document submission error:', error.response?.data || error.message);
      throw new Error(error.response?.data?.error_message || error.message);
    }
  }

  /**
   * Get originator onboarding status
   * POST /transfer/originator/get
   */
  async getOriginator(originator_client_id) {
    if (!originator_client_id) {
      throw new Error('originator_client_id is required');
    }

    // Call Plaid API
    const response = await this.makeRequest('/transfer/originator/get', {
      originator_client_id
    });

    // Update local database with latest status
    const originator = await Originator.findOneAndUpdate(
      { originatorClientId: originator_client_id },
      {
        transferDiligenceStatus: response.originator.transfer_diligence_status,
        companyName: response.originator.company_name,
        outstandingRequirements: response.originator.outstanding_requirements || [],
        updatedAt: new Date()
      },
      { new: true }
    );

    return {
      originator: {
        client_id: response.originator.client_id,
        transfer_diligence_status: response.originator.transfer_diligence_status,
        company_name: response.originator.company_name,
        outstanding_requirements: response.originator.outstanding_requirements || []
      },
      request_id: response.request_id,
      local_data: originator
    };
  }

  /**
   * List all originators
   * POST /transfer/originator/list
   */
  async listOriginators(count = 25, offset = 0) {
    // Validate parameters
    if (count < 1 || count > 25) {
      throw new Error('count must be between 1 and 25');
    }
    if (offset < 0) {
      throw new Error('offset must be non-negative');
    }

    // Call Plaid API
    const response = await this.makeRequest('/transfer/originator/list', {
      count,
      offset
    });

    // Update local database with latest statuses
    for (const originator of response.originators || []) {
      await Originator.findOneAndUpdate(
        { originatorClientId: originator.client_id },
        {
          transferDiligenceStatus: originator.transfer_diligence_status,
          updatedAt: new Date()
        },
        { upsert: true }
      );
    }

    return {
      originators: response.originators || [],
      request_id: response.request_id
    };
  }

  /**
   * Create a funding account for an originator
   * POST /transfer/originator/funding_account/create
   */
  async createFundingAccount(data) {
    const {
      originator_client_id,
      funding_account
    } = data;

    // Validate required fields
    if (!originator_client_id) {
      throw new Error('originator_client_id is required');
    }
    if (!funding_account || !funding_account.access_token || !funding_account.account_id) {
      throw new Error('funding_account with access_token and account_id is required');
    }

    // Call Plaid API
    const response = await this.makeRequest('/transfer/originator/funding_account/create', {
      originator_client_id,
      funding_account
    });

    // Generate funding_account_id if not provided
    const fundingAccountId = response.funding_account_id || uuidv4();

    // Save to database
    const fundingAccountRecord = await FundingAccount.create({
      fundingAccountId,
      originatorClientId: originator_client_id,
      accessToken: funding_account.access_token,
      accountId: funding_account.account_id,
      displayName: funding_account.display_name,
      status: 'active'
    });

    // Update originator with funding account
    await Originator.findOneAndUpdate(
      { originatorClientId: originator_client_id },
      {
        $push: {
          fundingAccounts: {
            fundingAccountId,
            accessToken: funding_account.access_token,
            accountId: funding_account.account_id,
            displayName: funding_account.display_name,
            createdAt: new Date()
          }
        },
        updatedAt: new Date()
      }
    );

    return {
      funding_account_id: fundingAccountId,
      request_id: response.request_id,
      funding_account: fundingAccountRecord
    };
  }

  /**
   * Get all persons for an originator
   */
  async getPersonsByOriginator(originator_client_id) {
    if (!originator_client_id) {
      throw new Error('originator_client_id is required');
    }

    const persons = await Person.find({ originatorClientId: originator_client_id });
    return persons;
  }

  /**
   * Get requirement submissions for an originator
   */
  async getRequirementSubmissions(originator_client_id) {
    if (!originator_client_id) {
      throw new Error('originator_client_id is required');
    }

    const submissions = await RequirementSubmission.find({ 
      originatorClientId: originator_client_id 
    }).sort({ submittedAt: -1 });
    
    return submissions;
  }

  /**
   * Get document submissions for an originator
   */
  async getDocumentSubmissions(originator_client_id) {
    if (!originator_client_id) {
      throw new Error('originator_client_id is required');
    }

    const documents = await DocumentSubmission.find({ 
      originatorClientId: originator_client_id 
    }).sort({ submittedAt: -1 });
    
    return documents;
  }
}

module.exports = TransferPlatformService;
