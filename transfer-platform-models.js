/**
 * Transfer for Platforms Models
 * Defines MongoDB schemas for Plaid Transfer for Platforms data
 */

const mongoose = require('mongoose');

// Originator Schema
const originatorSchema = new mongoose.Schema({
  originatorClientId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  companyName: String,
  transferDiligenceStatus: {
    type: String,
    enum: ['not_submitted', 'submitted', 'under_review', 'approved', 'denied', 'more_information_required'],
    default: 'not_submitted'
  },
  tosAcceptanceMetadata: {
    agreementAccepted: {
      type: Boolean,
      required: true
    },
    originatorIpAddress: {
      type: String,
      required: true
    },
    agreementAcceptedAt: {
      type: Date,
      required: true
    },
    originatorReviewedAt: {
      type: Date,
      required: true
    }
  },
  webhook: String,
  outstandingRequirements: [{
    requirementType: String,
    personId: String,
    description: String
  }],
  fundingAccounts: [{
    fundingAccountId: String,
    accessToken: String,
    accountId: String,
    displayName: String,
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Person Schema (Beneficial Owners and Control Persons)
const personSchema = new mongoose.Schema({
  personId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  originatorClientId: {
    type: String,
    required: true,
    index: true
  },
  name: {
    givenName: {
      type: String,
      required: true
    },
    familyName: {
      type: String,
      required: true
    }
  },
  emailAddress: String,
  phoneNumber: String,
  address: {
    city: String,
    country: String,
    postalCode: String,
    region: String,
    street: String,
    street2: String
  },
  idNumber: {
    value: String,
    type: {
      type: String,
      enum: [
        'ar_dni', 'au_drivers_license', 'au_passport', 'br_cpf', 'ca_sin', 
        'cl_run', 'cn_resident_card', 'co_nit', 'dk_cpr', 'eg_national_id', 
        'es_dni', 'es_nie', 'hk_hkid', 'in_pan', 'it_cf', 'jo_civil_id', 
        'jp_my_number', 'ke_huduma_namba', 'kw_civil_id', 'mx_curp', 'mx_rfc', 
        'my_nric', 'ng_nin', 'nz_drivers_license', 'om_civil_id', 'ph_psn', 
        'pl_pesel', 'ro_cnp', 'sa_national_id', 'se_pin', 'sg_nric', 
        'tr_tc_kimlik', 'us_ssn', 'us_ssn_last_4', 'za_smart_id'
      ]
    }
  },
  dateOfBirth: Date,
  relationshipToOriginator: {
    type: String,
    enum: ['BENEFICIAL_OWNER', 'CONTROL_PERSON']
  },
  ownershipPercentage: {
    type: Number,
    min: 25,
    max: 100
  },
  title: String,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Requirement Submission Schema
const requirementSubmissionSchema = new mongoose.Schema({
  originatorClientId: {
    type: String,
    required: true,
    index: true
  },
  requirementType: {
    type: String,
    required: true
  },
  value: {
    type: String,
    required: true
  },
  personId: String,
  submittedAt: {
    type: Date,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'needs_review'],
    default: 'pending'
  },
  reviewNotes: String,
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Document Submission Schema
const documentSubmissionSchema = new mongoose.Schema({
  originatorClientId: {
    type: String,
    required: true,
    index: true
  },
  requirementType: {
    type: String,
    required: true
  },
  personId: String,
  documentPath: String,
  documentName: String,
  documentSize: Number,
  mimeType: String,
  submittedAt: {
    type: Date,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'needs_review'],
    default: 'pending'
  },
  reviewNotes: String,
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Funding Account Schema
const fundingAccountSchema = new mongoose.Schema({
  fundingAccountId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  originatorClientId: {
    type: String,
    required: true,
    index: true
  },
  accessToken: {
    type: String,
    required: true
  },
  accountId: {
    type: String,
    required: true
  },
  displayName: String,
  accountDetails: {
    accountName: String,
    accountType: String,
    accountSubtype: String,
    mask: String,
    institutionName: String
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'pending_verification'],
    default: 'pending_verification'
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Create indexes for better performance
originatorSchema.index({ originatorClientId: 1 });
originatorSchema.index({ transferDiligenceStatus: 1 });
originatorSchema.index({ createdAt: -1 });

personSchema.index({ originatorClientId: 1 });
personSchema.index({ personId: 1 });
personSchema.index({ relationshipToOriginator: 1 });

requirementSubmissionSchema.index({ originatorClientId: 1, submittedAt: -1 });
requirementSubmissionSchema.index({ status: 1 });

documentSubmissionSchema.index({ originatorClientId: 1, submittedAt: -1 });
documentSubmissionSchema.index({ status: 1 });

fundingAccountSchema.index({ originatorClientId: 1 });
fundingAccountSchema.index({ fundingAccountId: 1 });
fundingAccountSchema.index({ status: 1 });

// Create models
const Originator = mongoose.model('Originator', originatorSchema);
const Person = mongoose.model('Person', personSchema);
const RequirementSubmission = mongoose.model('RequirementSubmission', requirementSubmissionSchema);
const DocumentSubmission = mongoose.model('DocumentSubmission', documentSubmissionSchema);
const FundingAccount = mongoose.model('FundingAccount', fundingAccountSchema);

module.exports = {
  Originator,
  Person,
  RequirementSubmission,
  DocumentSubmission,
  FundingAccount
};
