/**
 * Transfer for Platforms Validation Middleware
 * Validates request data for Transfer for Platforms endpoints
 */

/**
 * Validate originator creation request
 */
const validateOriginatorCreate = (req, res, next) => {
  const {
    originator_client_id,
    tos_acceptance_metadata,
    originator_reviewed_at
  } = req.body;

  const errors = [];

  if (!originator_client_id) {
    errors.push('originator_client_id is required');
  }

  if (!tos_acceptance_metadata) {
    errors.push('tos_acceptance_metadata is required');
  } else {
    if (typeof tos_acceptance_metadata.agreement_accepted !== 'boolean') {
      errors.push('tos_acceptance_metadata.agreement_accepted must be a boolean');
    }
    if (!tos_acceptance_metadata.originator_ip_address) {
      errors.push('tos_acceptance_metadata.originator_ip_address is required');
    } else {
      // Validate IP address format
      const ipRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$|^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/;
      if (!ipRegex.test(tos_acceptance_metadata.originator_ip_address)) {
        errors.push('tos_acceptance_metadata.originator_ip_address must be a valid IPv4 or IPv6 address');
      }
    }
    if (!tos_acceptance_metadata.agreement_accepted_at) {
      errors.push('tos_acceptance_metadata.agreement_accepted_at is required');
    } else {
      // Validate ISO8601 date format
      const date = new Date(tos_acceptance_metadata.agreement_accepted_at);
      if (isNaN(date.getTime())) {
        errors.push('tos_acceptance_metadata.agreement_accepted_at must be a valid ISO8601 date');
      }
    }
  }

  if (!originator_reviewed_at) {
    errors.push('originator_reviewed_at is required');
  } else {
    const date = new Date(originator_reviewed_at);
    if (isNaN(date.getTime())) {
      errors.push('originator_reviewed_at must be a valid ISO8601 date');
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      errors
    });
  }

  next();
};

/**
 * Validate person creation request
 */
const validatePersonCreate = (req, res, next) => {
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

  const errors = [];

  if (!originator_client_id) {
    errors.push('originator_client_id is required');
  }

  if (!name) {
    errors.push('name is required');
  } else {
    if (!name.given_name || name.given_name.trim().length === 0) {
      errors.push('name.given_name is required and must not be empty');
    } else if (name.given_name.length > 100) {
      errors.push('name.given_name must not exceed 100 characters');
    }
    if (!name.family_name || name.family_name.trim().length === 0) {
      errors.push('name.family_name is required and must not be empty');
    } else if (name.family_name.length > 100) {
      errors.push('name.family_name must not exceed 100 characters');
    }
  }

  if (email_address) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email_address)) {
      errors.push('email_address must be a valid email address');
    }
  }

  if (phone_number) {
    // E.164 format validation
    const phoneRegex = /^\+[1-9]\d{1,14}$/;
    if (!phoneRegex.test(phone_number)) {
      errors.push('phone_number must be in E.164 format (e.g., +12223334444)');
    }
  }

  if (address) {
    if (!address.city) {
      errors.push('address.city is required when address is provided');
    }
    if (!address.country) {
      errors.push('address.country is required when address is provided');
    } else if (address.country.length !== 2) {
      errors.push('address.country must be a 2-letter ISO 3166-1 alpha-2 code');
    }
    if (!address.postal_code) {
      errors.push('address.postal_code is required when address is provided');
    }
    if (!address.region) {
      errors.push('address.region is required when address is provided');
    }
    if (!address.street) {
      errors.push('address.street is required when address is provided');
    } else if (address.street.length > 80) {
      errors.push('address.street must not exceed 80 characters');
    }
    if (address.street2 && address.street2.length > 50) {
      errors.push('address.street2 must not exceed 50 characters');
    }
  }

  if (id_number) {
    if (!id_number.value) {
      errors.push('id_number.value is required when id_number is provided');
    }
    if (!id_number.type) {
      errors.push('id_number.type is required when id_number is provided');
    }
  }

  if (date_of_birth) {
    const date = new Date(date_of_birth);
    if (isNaN(date.getTime())) {
      errors.push('date_of_birth must be a valid date in YYYY-MM-DD format');
    }
  }

  if (relationship_to_originator) {
    const validRelationships = ['BENEFICIAL_OWNER', 'CONTROL_PERSON'];
    if (!validRelationships.includes(relationship_to_originator)) {
      errors.push('relationship_to_originator must be either BENEFICIAL_OWNER or CONTROL_PERSON');
    }
  }

  if (ownership_percentage !== undefined) {
    if (typeof ownership_percentage !== 'number' || ownership_percentage < 25 || ownership_percentage > 100) {
      errors.push('ownership_percentage must be a number between 25 and 100');
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      errors
    });
  }

  next();
};

/**
 * Validate requirement submission request
 */
const validateRequirementSubmit = (req, res, next) => {
  const {
    originator_client_id,
    requirement_submissions
  } = req.body;

  const errors = [];

  if (!originator_client_id) {
    errors.push('originator_client_id is required');
  }

  if (!requirement_submissions) {
    errors.push('requirement_submissions is required');
  } else if (!Array.isArray(requirement_submissions)) {
    errors.push('requirement_submissions must be an array');
  } else {
    if (requirement_submissions.length === 0) {
      errors.push('requirement_submissions must contain at least one submission');
    }
    if (requirement_submissions.length > 50) {
      errors.push('requirement_submissions cannot exceed 50 items');
    }

    requirement_submissions.forEach((submission, index) => {
      if (!submission.requirement_type) {
        errors.push(`requirement_submissions[${index}].requirement_type is required`);
      }
      if (!submission.value) {
        errors.push(`requirement_submissions[${index}].value is required`);
      }
      // person_id is optional but should be UUID format if provided
      if (submission.person_id) {
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!uuidRegex.test(submission.person_id)) {
          errors.push(`requirement_submissions[${index}].person_id must be a valid UUID`);
        }
      }
    });
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      errors
    });
  }

  next();
};

/**
 * Validate funding account creation request
 */
const validateFundingAccountCreate = (req, res, next) => {
  const {
    originator_client_id,
    funding_account
  } = req.body;

  const errors = [];

  if (!originator_client_id) {
    errors.push('originator_client_id is required');
  }

  if (!funding_account) {
    errors.push('funding_account is required');
  } else {
    if (!funding_account.access_token) {
      errors.push('funding_account.access_token is required');
    }
    if (!funding_account.account_id) {
      errors.push('funding_account.account_id is required');
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      errors
    });
  }

  next();
};

/**
 * Validate originator_client_id parameter
 */
const validateOriginatorClientId = (req, res, next) => {
  const originator_client_id = req.body.originator_client_id || req.params.originator_client_id;

  if (!originator_client_id) {
    return res.status(400).json({
      success: false,
      error: 'originator_client_id is required'
    });
  }

  next();
};

/**
 * Validate list parameters
 */
const validateListParams = (req, res, next) => {
  const { count, offset } = req.body;

  const errors = [];

  if (count !== undefined) {
    if (typeof count !== 'number' || count < 1 || count > 25) {
      errors.push('count must be a number between 1 and 25');
    }
  }

  if (offset !== undefined) {
    if (typeof offset !== 'number' || offset < 0) {
      errors.push('offset must be a non-negative number');
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      errors
    });
  }

  next();
};

module.exports = {
  validateOriginatorCreate,
  validatePersonCreate,
  validateRequirementSubmit,
  validateFundingAccountCreate,
  validateOriginatorClientId,
  validateListParams
};
