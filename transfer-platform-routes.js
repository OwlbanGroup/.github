/**
 * Transfer for Platforms API Routes
 * Implements all Plaid Transfer for Platforms endpoints
 */

const express = require('express');
const multer = require('multer');
const TransferPlatformService = require('./transfer-platform-service');
const {
  validateOriginatorCreate,
  validatePersonCreate,
  validateRequirementSubmit,
  validateFundingAccountCreate,
  validateOriginatorClientId,
  validateListParams
} = require('./middleware/transferValidation');

const router = express.Router();
const transferService = new TransferPlatformService();

// Configure multer for file uploads
const upload = multer({
  dest: 'uploads/',
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

/**
 * POST /transfer/platform/originator/create
 * Create an originator for Transfer for Platforms
 */
router.post('/platform/originator/create', validateOriginatorCreate, async (req, res) => {
  try {
    const {
      originator_client_id,
      tos_acceptance_metadata,
      originator_reviewed_at,
      webhook
    } = req.body;

    // Validate required fields
    if (!originator_client_id) {
      return res.status(400).json({
        success: false,
        error: 'originator_client_id is required'
      });
    }

    if (!tos_acceptance_metadata) {
      return res.status(400).json({
        success: false,
        error: 'tos_acceptance_metadata is required'
      });
    }

    if (!tos_acceptance_metadata.agreement_accepted) {
      return res.status(400).json({
        success: false,
        error: 'tos_acceptance_metadata.agreement_accepted is required'
      });
    }

    if (!tos_acceptance_metadata.originator_ip_address) {
      return res.status(400).json({
        success: false,
        error: 'tos_acceptance_metadata.originator_ip_address is required'
      });
    }

    if (!tos_acceptance_metadata.agreement_accepted_at) {
      return res.status(400).json({
        success: false,
        error: 'tos_acceptance_metadata.agreement_accepted_at is required'
      });
    }

    if (!originator_reviewed_at) {
      return res.status(400).json({
        success: false,
        error: 'originator_reviewed_at is required'
      });
    }

    const result = await transferService.createOriginator(req.body);

    res.status(201).json({
      success: true,
      request_id: result.request_id,
      data: {
        originator_client_id,
        status: 'submitted'
      }
    });
  } catch (error) {
    console.error('Error creating originator:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create originator'
    });
  }
});

/**
 * POST /transfer/platform/person/create
 * Create a person associated with an originator
 */
router.post('/platform/person/create', validatePersonCreate, async (req, res) => {
  try {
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
    } = req.body;

    // Validate required fields
    if (!originator_client_id) {
      return res.status(400).json({
        success: false,
        error: 'originator_client_id is required'
      });
    }

    if (!name || !name.given_name || !name.family_name) {
      return res.status(400).json({
        success: false,
        error: 'name with given_name and family_name is required'
      });
    }

    const result = await transferService.createPerson(req.body);

    res.status(201).json({
      success: true,
      person_id: result.person_id,
      request_id: result.request_id
    });
  } catch (error) {
    console.error('Error creating person:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create person'
    });
  }
});

/**
 * POST /transfer/platform/requirement/submit
 * Submit additional onboarding requirements
 */
router.post('/platform/requirement/submit', validateRequirementSubmit, async (req, res) => {
  try {
    const {
      originator_client_id,
      requirement_submissions
    } = req.body;

    // Validate required fields
    if (!originator_client_id) {
      return res.status(400).json({
        success: false,
        error: 'originator_client_id is required'
      });
    }

    if (!requirement_submissions || !Array.isArray(requirement_submissions)) {
      return res.status(400).json({
        success: false,
        error: 'requirement_submissions array is required'
      });
    }

    if (requirement_submissions.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'requirement_submissions must contain at least one submission'
      });
    }

    if (requirement_submissions.length > 50) {
      return res.status(400).json({
        success: false,
        error: 'requirement_submissions cannot exceed 50 items'
      });
    }

    // Validate each submission
    for (const submission of requirement_submissions) {
      if (!submission.requirement_type) {
        return res.status(400).json({
          success: false,
          error: 'Each requirement submission must have a requirement_type'
        });
      }
      if (!submission.value) {
        return res.status(400).json({
          success: false,
          error: 'Each requirement submission must have a value'
        });
      }
    }

    const result = await transferService.submitRequirement(req.body);

    res.status(200).json({
      success: true,
      request_id: result.request_id,
      submissions_count: result.submissions.length
    });
  } catch (error) {
    console.error('Error submitting requirements:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to submit requirements'
    });
  }
});

/**
 * POST /transfer/platform/document/submit
 * Upload documentation for verification
 */
router.post('/platform/document/submit', upload.single('document_submission'), async (req, res) => {
  try {
    const {
      originator_client_id,
      requirement_type,
      person_id
    } = req.body;

    // Validate required fields
    if (!originator_client_id) {
      return res.status(400).json({
        success: false,
        error: 'originator_client_id is required'
      });
    }

    if (!requirement_type) {
      return res.status(400).json({
        success: false,
        error: 'requirement_type is required'
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'document_submission file is required'
      });
    }

    const result = await transferService.submitDocument({
      originator_client_id,
      document_submission: req.file,
      requirement_type,
      person_id
    });

    res.status(200).json({
      success: true,
      request_id: result.request_id,
      document_id: result.document._id
    });
  } catch (error) {
    console.error('Error submitting document:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to submit document'
    });
  }
});

/**
 * POST /transfer/originator/get
 * Get originator onboarding status
 */
router.post('/originator/get', validateOriginatorClientId, async (req, res) => {
  try {
    const { originator_client_id } = req.body;

    if (!originator_client_id) {
      return res.status(400).json({
        success: false,
        error: 'originator_client_id is required'
      });
    }

    const result = await transferService.getOriginator(originator_client_id);

    res.status(200).json({
      success: true,
      originator: result.originator,
      request_id: result.request_id
    });
  } catch (error) {
    console.error('Error getting originator:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to get originator'
    });
  }
});

/**
 * POST /transfer/originator/list
 * List all originators
 */
router.post('/originator/list', validateListParams, async (req, res) => {
  try {
    const { count = 25, offset = 0 } = req.body;

    // Validate parameters
    if (count < 1 || count > 25) {
      return res.status(400).json({
        success: false,
        error: 'count must be between 1 and 25'
      });
    }

    if (offset < 0) {
      return res.status(400).json({
        success: false,
        error: 'offset must be non-negative'
      });
    }

    const result = await transferService.listOriginators(count, offset);

    res.status(200).json({
      success: true,
      originators: result.originators,
      request_id: result.request_id,
      count: result.originators.length
    });
  } catch (error) {
    console.error('Error listing originators:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to list originators'
    });
  }
});

/**
 * POST /transfer/originator/funding_account/create
 * Create a funding account for an originator
 */
router.post('/originator/funding_account/create', validateFundingAccountCreate, async (req, res) => {
  try {
    const {
      originator_client_id,
      funding_account
    } = req.body;

    // Validate required fields
    if (!originator_client_id) {
      return res.status(400).json({
        success: false,
        error: 'originator_client_id is required'
      });
    }

    if (!funding_account) {
      return res.status(400).json({
        success: false,
        error: 'funding_account is required'
      });
    }

    if (!funding_account.access_token) {
      return res.status(400).json({
        success: false,
        error: 'funding_account.access_token is required'
      });
    }

    if (!funding_account.account_id) {
      return res.status(400).json({
        success: false,
        error: 'funding_account.account_id is required'
      });
    }

    const result = await transferService.createFundingAccount(req.body);

    res.status(201).json({
      success: true,
      funding_account_id: result.funding_account_id,
      request_id: result.request_id
    });
  } catch (error) {
    console.error('Error creating funding account:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create funding account'
    });
  }
});

/**
 * Additional helper endpoints for local data management
 */

/**
 * GET /transfer/originator/:originator_client_id/persons
 * Get all persons for an originator (local data)
 */
router.get('/originator/:originator_client_id/persons', async (req, res) => {
  try {
    const { originator_client_id } = req.params;

    const persons = await transferService.getPersonsByOriginator(originator_client_id);

    res.status(200).json({
      success: true,
      persons,
      count: persons.length
    });
  } catch (error) {
    console.error('Error getting persons:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to get persons'
    });
  }
});

/**
 * GET /transfer/originator/:originator_client_id/requirements
 * Get requirement submissions for an originator (local data)
 */
router.get('/originator/:originator_client_id/requirements', async (req, res) => {
  try {
    const { originator_client_id } = req.params;

    const submissions = await transferService.getRequirementSubmissions(originator_client_id);

    res.status(200).json({
      success: true,
      submissions,
      count: submissions.length
    });
  } catch (error) {
    console.error('Error getting requirement submissions:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to get requirement submissions'
    });
  }
});

/**
 * GET /transfer/originator/:originator_client_id/documents
 * Get document submissions for an originator (local data)
 */
router.get('/originator/:originator_client_id/documents', async (req, res) => {
  try {
    const { originator_client_id } = req.params;

    const documents = await transferService.getDocumentSubmissions(originator_client_id);

    res.status(200).json({
      success: true,
      documents,
      count: documents.length
    });
  } catch (error) {
    console.error('Error getting document submissions:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to get document submissions'
    });
  }
});

module.exports = router;
