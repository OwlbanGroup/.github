/**
 * Business Services Module
 * Comprehensive business management platform
 * Handles entity registration, banking, funding, operations, and compliance
 */

const mongoose = require('mongoose');
const axios = require('axios');
const { logger } = require('./logger');

// ===========================
// SCHEMAS & MODELS
// ===========================

// Business Entity Schema
const businessEntitySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  businessName: { type: String, required: true },
  legalName: { type: String, required: true },
  entityType: {
    type: String,
    enum: ['LLC', 'C-Corp', 'S-Corp', 'Partnership', 'Sole Proprietorship', 'Non-Profit'],
    required: true
  },
  ein: { type: String }, // Employer Identification Number
  registrationState: { type: String, required: true },
  registrationDate: { type: Date, default: Date.now },
  status: {
    type: String,
    enum: ['pending', 'active', 'suspended', 'dissolved'],
    default: 'pending'
  },
  industry: { type: String },
  address: {
    street: String,
    city: String,
    state: String,
    zip: String,
    country: { type: String, default: 'USA' }
  },
  contact: {
    email: String,
    phone: String,
    website: String
  },
  officers: [{
    name: String,
    title: String,
    email: String,
    ownershipPercent: Number
  }],
  incorporationDocuments: [{
    type: String,
    url: String,
    uploadDate: Date
  }],
  taxInfo: {
    taxId: String,
    taxYear: Number,
    filingStatus: String
  }
}, { timestamps: true });

// Business Bank Account Schema
const businessBankAccountSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'BusinessEntity', required: true },
  accountType: {
    type: String,
    enum: ['checking', 'savings', 'merchant', 'credit'],
    required: true
  },
  accountNumber: { type: String, required: true },
  routingNumber: { type: String },
  bankName: { type: String, required: true },
  balance: { type: Number, default: 0 },
  currency: { type: String, default: 'USD' },
  status: {
    type: String,
    enum: ['active', 'frozen', 'closed'],
    default: 'active'
  },
  linkedCards: [{
    cardType: String,
    lastFour: String,
    expiryDate: Date
  }],
  plaidItemId: String, // For Plaid integration
  plaidAccessToken: String
}, { timestamps: true });

// Funding Application Schema
const fundingApplicationSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'BusinessEntity', required: true },
  fundingType: {
    type: String,
    enum: ['business-loan', 'line-of-credit', 'venture-capital', 'angel-investment', 'grant', 'crowdfunding'],
    required: true
  },
  amountRequested: { type: Number, required: true },
  amountApproved: { type: Number, default: 0 },
  purpose: { type: String, required: true },
  status: {
    type: String,
    enum: ['draft', 'submitted', 'under-review', 'approved', 'funded', 'rejected'],
    default: 'draft'
  },
  applicationDate: { type: Date, default: Date.now },
  approvalDate: Date,
  fundingDate: Date,
  lender: {
    name: String,
    type: String,
    contactEmail: String
  },
  terms: {
    interestRate: Number,
    repaymentPeriod: Number, // in months
    collateralRequired: Boolean,
    equity: Number // percentage for investments
  },
  documents: [{
    name: String,
    type: String,
    url: String,
    uploadDate: Date
  }],
  aiRecommendation: {
    score: Number,
    recommendation: String,
    factors: [String]
  }
}, { timestamps: true });

// Invoice Schema
const invoiceSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'BusinessEntity', required: true },
  invoiceNumber: { type: String, required: true, unique: true },
  clientName: { type: String, required: true },
  clientEmail: String,
  clientAddress: {
    street: String,
    city: String,
    state: String,
    zip: String
  },
  items: [{
    description: String,
    quantity: Number,
    unitPrice: Number,
    total: Number
  }],
  subtotal: { type: Number, required: true },
  tax: { type: Number, default: 0 },
  total: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  issueDate: { type: Date, default: Date.now },
  dueDate: { type: Date, required: true },
  paidDate: Date,
  status: {
    type: String,
    enum: ['draft', 'sent', 'viewed', 'partial', 'paid', 'overdue', 'cancelled'],
    default: 'draft'
  },
  paymentMethod: String,
  notes: String
}, { timestamps: true });

// Payroll Schema
const payrollSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'BusinessEntity', required: true },
  payPeriodStart: { type: Date, required: true },
  payPeriodEnd: { type: Date, required: true },
  payDate: { type: Date, required: true },
  employees: [{
    employeeId: String,
    name: String,
    email: String,
    role: String,
    hourlyRate: Number,
    hoursWorked: Number,
    grossPay: Number,
    deductions: {
      federalTax: Number,
      stateTax: Number,
      socialSecurity: Number,
      medicare: Number,
      retirement401k: Number,
      healthInsurance: Number
    },
    netPay: Number,
    paymentMethod: String,
    status: {
      type: String,
      enum: ['pending', 'processed', 'paid'],
      default: 'pending'
    }
  }],
  totalGross: { type: Number, default: 0 },
  totalDeductions: { type: Number, default: 0 },
  totalNet: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['draft', 'approved', 'processing', 'completed'],
    default: 'draft'
  }
}, { timestamps: true });

// Legal Document Schema
const legalDocumentSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'BusinessEntity', required: true },
  documentType: {
    type: String,
    enum: ['contract', 'nda', 'terms-of-service', 'privacy-policy', 'operating-agreement', 'partnership-agreement', 'employment-agreement', 'other'],
    required: true
  },
  title: { type: String, required: true },
  parties: [{
    name: String,
    role: String,
    email: String
  }],
  content: { type: String },
  templateId: String,
  status: {
    type: String,
    enum: ['draft', 'review', 'pending-signature', 'executed', 'expired'],
    default: 'draft'
  },
  createdDate: { type: Date, default: Date.now },
  executedDate: Date,
  expiryDate: Date,
  signatures: [{
    partyName: String,
    signedDate: Date,
    ipAddress: String,
    signatureUrl: String
  }],
  aiGenerated: { type: Boolean, default: false }
}, { timestamps: true });

// Compliance Tracker Schema
const complianceTrackerSchema = new mongoose.Schema({
  businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'BusinessEntity', required: true },
  complianceType: {
    type: String,
    enum: ['tax-filing', 'license-renewal', 'annual-report', 'regulatory-filing', 'insurance-renewal', 'certification'],
    required: true
  },
  title: { type: String, required: true },
  description: String,
  dueDate: { type: Date, required: true },
  completedDate: Date,
  status: {
    type: String,
    enum: ['pending', 'in-progress', 'completed', 'overdue'],
    default: 'pending'
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  jurisdiction: String,
  filingAuthority: String,
  cost: Number,
  recurringFrequency: String, // 'annual', 'quarterly', 'monthly'
  documents: [{
    name: String,
    url: String,
    uploadDate: Date
  }],
  reminders: [{
    reminderDate: Date,
    sent: Boolean
  }]
}, { timestamps: true });

// Create models
const BusinessEntity = mongoose.model('BusinessEntity', businessEntitySchema);
const BusinessBankAccount = mongoose.model('BusinessBankAccount', businessBankAccountSchema);
const FundingApplication = mongoose.model('FundingApplication', fundingApplicationSchema);
const Invoice = mongoose.model('Invoice', invoiceSchema);
const Payroll = mongoose.model('Payroll', payrollSchema);
const LegalDocument = mongoose.model('LegalDocument', legalDocumentSchema);
const ComplianceTracker = mongoose.model('ComplianceTracker', complianceTrackerSchema);

// ===========================
// SERVICE CLASSES
// ===========================

class BusinessEntityService {
  async registerBusiness(userId, businessData) {
    try {
      // Validate entity type and state
      const validStates = ['AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'];

      if (!validStates.includes(businessData.registrationState)) {
        throw new Error('Invalid registration state');
      }

      const business = new BusinessEntity({
        userId,
        ...businessData,
        status: 'pending'
      });

      await business.save();
      logger.info(`Business registered: ${business.businessName} (${business._id})`);

      // Auto-generate compliance requirements
      await this.generateComplianceRequirements(business._id);

      return business;
    } catch (error) {
      logger.error('Business registration error:', error);
      throw error;
    }
  }

  async generateEIN(businessId) {
    // Simulated EIN generation (in production, integrate with IRS API)
    const business = await BusinessEntity.findById(businessId);
    if (!business) throw new Error('Business not found');

    // Generate mock EIN format: XX-XXXXXXX
    const ein = `${Math.floor(10 + Math.random() * 90)}-${Math.floor(1000000 + Math.random() * 9000000)}`;
    business.ein = ein;
    business.status = 'active';
    await business.save();

    logger.info(`EIN generated for ${business.businessName}: ${ein}`);
    return ein;
  }

  async generateComplianceRequirements(businessId) {
    const business = await BusinessEntity.findById(businessId);
    if (!business) throw new Error('Business not found');

    const requirements = [];

    // Annual report filing
    requirements.push({
      businessId,
      complianceType: 'annual-report',
      title: 'Annual Business Report',
      description: `File annual report for ${business.businessName}`,
      dueDate: new Date(new Date().setMonth(11, 31)), // End of year
      priority: 'high',
      jurisdiction: business.registrationState,
      recurringFrequency: 'annual'
    });

    // Tax filing
    requirements.push({
      businessId,
      complianceType: 'tax-filing',
      title: 'Federal Tax Return',
      description: 'File federal business tax return',
      dueDate: new Date(new Date().setMonth(3, 15)), // April 15
      priority: 'critical',
      jurisdiction: 'Federal',
      recurringFrequency: 'annual'
    });

    // State tax filing
    requirements.push({
      businessId,
      complianceType: 'tax-filing',
      title: 'State Tax Return',
      description: `File ${business.registrationState} state tax return`,
      dueDate: new Date(new Date().setMonth(3, 15)),
      priority: 'critical',
      jurisdiction: business.registrationState,
      recurringFrequency: 'annual'
    });

    await ComplianceTracker.insertMany(requirements);
    logger.info(`Generated ${requirements.length} compliance requirements for ${business.businessName}`);
  }

  async getBusinessDashboard(businessId) {
    const business = await BusinessEntity.findById(businessId);
    const accounts = await BusinessBankAccount.find({ businessId });
    const fundingApplications = await FundingApplication.find({ businessId }).limit(5);
    const recentInvoices = await Invoice.find({ businessId }).sort({ createdAt: -1 }).limit(10);
    const upcomingCompliance = await ComplianceTracker.find({
      businessId,
      status: { $in: ['pending', 'in-progress'] }
    }).sort({ dueDate: 1 }).limit(5);

    const totalBalance = accounts.reduce((sum, acc) => sum + acc.balance, 0);
    const outstandingInvoices = await Invoice.countDocuments({ businessId, status: { $in: ['sent', 'viewed', 'overdue'] } });
    const overdueCompliance = await ComplianceTracker.countDocuments({ businessId, status: 'overdue' });

    return {
      business,
      financials: {
        totalBankBalance: totalBalance,
        accounts: accounts.length,
        outstandingInvoices,
        recentInvoices
      },
      funding: {
        applications: fundingApplications,
        totalRequested: fundingApplications.reduce((sum, app) => sum + app.amountRequested, 0),
        totalApproved: fundingApplications.filter(app => app.status === 'approved').reduce((sum, app) => sum + app.amountApproved, 0)
      },
      compliance: {
        upcoming: upcomingCompliance,
        overdueCount: overdueCompliance
      }
    };
  }
}

class BankingService {
  async createBusinessAccount(businessId, accountData) {
    try {
      const account = new BusinessBankAccount({
        businessId,
        ...accountData,
        accountNumber: this.generateAccountNumber(),
        status: 'active'
      });

      await account.save();
      logger.info(`Business bank account created: ${account.accountType} for business ${businessId}`);
      return account;
    } catch (error) {
      logger.error('Bank account creation error:', error);
      throw error;
    }
  }

  generateAccountNumber() {
    // Generate mock account number
    return Math.floor(100000000000 + Math.random() * 900000000000).toString();
  }

  async recordTransaction(accountId, transactionData) {
    const account = await BusinessBankAccount.findById(accountId);
    if (!account) throw new Error('Account not found');

    const { type, amount, description } = transactionData;

    if (type === 'debit') {
      if (account.balance < amount) {
        throw new Error('Insufficient funds');
      }
      account.balance -= amount;
    } else if (type === 'credit') {
      account.balance += amount;
    }

    await account.save();
    logger.info(`Transaction recorded: ${type} $${amount} for account ${accountId}`);
    return account;
  }

  async getAccountTransactions(accountId, limit = 50) {
    // In production, this would query a transactions collection
    const account = await BusinessBankAccount.findById(accountId);
    return {
      account,
      transactions: [] // Placeholder
    };
  }

  async linkPlaidAccount(businessId, plaidPublicToken) {
    // Integrate with Plaid API
    try {
      // Exchange public token for access token (would use Plaid client)
      const plaidAccessToken = 'mock_access_token_' + Date.now();
      const plaidItemId = 'mock_item_id_' + Date.now();

      const account = new BusinessBankAccount({
        businessId,
        accountType: 'checking',
        accountNumber: 'PLAID_' + this.generateAccountNumber(),
        bankName: 'Connected via Plaid',
        plaidAccessToken,
        plaidItemId,
        status: 'active'
      });

      await account.save();
      logger.info(`Plaid account linked for business ${businessId}`);
      return account;
    } catch (error) {
      logger.error('Plaid linking error:', error);
      throw error;
    }
  }
}

class FundingService {
  async submitFundingApplication(businessId, applicationData) {
    try {
      const business = await BusinessEntity.findById(businessId);
      if (!business) throw new Error('Business not found');

      const application = new FundingApplication({
        businessId,
        ...applicationData,
        status: 'submitted',
        applicationDate: new Date()
      });

      // AI-powered funding recommendation
      const aiRecommendation = await this.generateAIRecommendation(business, applicationData);
      application.aiRecommendation = aiRecommendation;

      await application.save();
      logger.info(`Funding application submitted: ${applicationData.fundingType} for $${applicationData.amountRequested}`);
      return application;
    } catch (error) {
      logger.error('Funding application error:', error);
      throw error;
    }
  }

  async generateAIRecommendation(business, applicationData) {
    // AI-powered analysis of funding eligibility
    let score = 50; // Base score
    const factors = [];

    // Business age factor
    const businessAge = (new Date() - new Date(business.registrationDate)) / (1000 * 60 * 60 * 24 * 365);
    if (businessAge > 2) {
      score += 15;
      factors.push('Established business (2+ years)');
    } else if (businessAge > 1) {
      score += 10;
      factors.push('Business operational for 1+ year');
    } else {
      factors.push('New business (less than 1 year)');
    }

    // Entity type factor
    if (['C-Corp', 'S-Corp'].includes(business.entityType)) {
      score += 10;
      factors.push('Incorporated entity type');
    }

    // Amount reasonableness
    if (applicationData.amountRequested < 100000) {
      score += 10;
      factors.push('Reasonable funding amount');
    } else if (applicationData.amountRequested > 500000) {
      score -= 5;
      factors.push('High funding amount requested');
    }

    let recommendation = 'Not Recommended';
    if (score >= 70) recommendation = 'Highly Recommended';
    else if (score >= 60) recommendation = 'Recommended';
    else if (score >= 50) recommendation = 'Consider with Caution';

    return { score, recommendation, factors };
  }

  async processApproval(applicationId, approvalData) {
    const application = await FundingApplication.findById(applicationId);
    if (!application) throw new Error('Application not found');

    application.status = 'approved';
    application.amountApproved = approvalData.amountApproved;
    application.approvalDate = new Date();
    application.terms = approvalData.terms;
    application.lender = approvalData.lender;

    await application.save();
    logger.info(`Funding application approved: ${applicationId} for $${approvalData.amountApproved}`);
    return application;
  }

  async disburseFunds(applicationId, bankAccountId) {
    const application = await FundingApplication.findById(applicationId);
    if (!application || application.status !== 'approved') {
      throw new Error('Application not approved for disbursement');
    }

    const account = await BusinessBankAccount.findById(bankAccountId);
    if (!account) throw new Error('Bank account not found');

    // Credit the account
    account.balance += application.amountApproved;
    await account.save();

    application.status = 'funded';
    application.fundingDate = new Date();
    await application.save();

    logger.info(`Funds disbursed: $${application.amountApproved} to account ${bankAccountId}`);
    return { application, account };
  }
}

class InvoiceService {
  async createInvoice(businessId, invoiceData) {
    try {
      const business = await BusinessEntity.findById(businessId);
      if (!business) throw new Error('Business not found');

      // Generate invoice number
      const invoiceCount = await Invoice.countDocuments({ businessId });
      const invoiceNumber = `INV-${business.businessName.substring(0, 3).toUpperCase()}-${String(invoiceCount + 1).padStart(5, '0')}`;

      const invoice = new Invoice({
        businessId,
        invoiceNumber,
        ...invoiceData,
        status: 'draft'
      });

      await invoice.save();
      logger.info(`Invoice created: ${invoiceNumber}`);
      return invoice;
    } catch (error) {
      logger.error('Invoice creation error:', error);
      throw error;
    }
  }

  async sendInvoice(invoiceId) {
    const invoice = await Invoice.findById(invoiceId);
    if (!invoice) throw new Error('Invoice not found');

    invoice.status = 'sent';
    await invoice.save();

    // In production, send email to client
    logger.info(`Invoice sent: ${invoice.invoiceNumber} to ${invoice.clientEmail}`);
    return invoice;
  }

  async recordPayment(invoiceId, paymentData) {
    const invoice = await Invoice.findById(invoiceId);
    if (!invoice) throw new Error('Invoice not found');

    invoice.status = 'paid';
    invoice.paidDate = new Date();
    invoice.paymentMethod = paymentData.paymentMethod;
    await invoice.save();

    // Credit business account
    if (paymentData.accountId) {
      const bankingService = new BankingService();
      await bankingService.recordTransaction(paymentData.accountId, {
        type: 'credit',
        amount: invoice.total,
        description: `Payment for invoice ${invoice.invoiceNumber}`
      });
    }

    logger.info(`Payment recorded for invoice: ${invoice.invoiceNumber}`);
    return invoice;
  }

  async getInvoiceAnalytics(businessId) {
    const totalInvoices = await Invoice.countDocuments({ businessId });
    const paidInvoices = await Invoice.countDocuments({ businessId, status: 'paid' });
    const overdueInvoices = await Invoice.countDocuments({
      businessId,
      status: { $in: ['sent', 'viewed'] },
      dueDate: { $lt: new Date() }
    });

    const totalRevenue = await Invoice.aggregate([
      { $match: { businessId: mongoose.Types.ObjectId(businessId), status: 'paid' } },
      { $group: { _id: null, total: { $sum: '$total' } } }
    ]);

    const outstandingRevenue = await Invoice.aggregate([
      { $match: { businessId: mongoose.Types.ObjectId(businessId), status: { $in: ['sent', 'viewed', 'overdue'] } } },
      { $group: { _id: null, total: { $sum: '$total' } } }
    ]);

    return {
      totalInvoices,
      paidInvoices,
      overdueInvoices,
      totalRevenue: totalRevenue[0]?.total || 0,
      outstandingRevenue: outstandingRevenue[0]?.total || 0,
      collectionRate: totalInvoices > 0 ? (paidInvoices / totalInvoices * 100).toFixed(2) : 0
    };
  }
}

class PayrollService {
  async processPayroll(businessId, payrollData) {
    try {
      const business = await BusinessEntity.findById(businessId);
      if (!business) throw new Error('Business not found');

      // Calculate totals and deductions
      let totalGross = 0;
      let totalDeductions = 0;
      let totalNet = 0;

      const processedEmployees = payrollData.employees.map(emp => {
        const grossPay = emp.hourlyRate * emp.hoursWorked;

        // Calculate deductions (simplified)
        const federalTax = grossPay * 0.12; // 12% federal tax
        const stateTax = grossPay * 0.05; // 5% state tax
        const socialSecurity = grossPay * 0.062; // 6.2%
        const medicare = grossPay * 0.0145; // 1.45%
        const retirement401k = emp.retirement401k || 0;
        const healthInsurance = emp.healthInsurance || 0;

        const totalEmpDeductions = federalTax + stateTax + socialSecurity + medicare + retirement401k + healthInsurance;
        const netPay = grossPay - totalEmpDeductions;

        totalGross += grossPay;
        totalDeductions += totalEmpDeductions;
        totalNet += netPay;

        return {
          ...emp,
          grossPay,
          deductions: {
            federalTax,
            stateTax,
            socialSecurity,
            medicare,
            retirement401k,
            healthInsurance
          },
          netPay,
          status: 'pending'
        };
      });

      const payroll = new Payroll({
        businessId,
        payPeriodStart: payrollData.payPeriodStart,
        payPeriodEnd: payrollData.payPeriodEnd,
        payDate: payrollData.payDate,
        employees: processedEmployees,
        totalGross,
        totalDeductions,
        totalNet,
        status: 'draft'
      });

      await payroll.save();
      logger.info(`Payroll processed for ${business.businessName}: ${processedEmployees.length} employees`);
      return payroll;
    } catch (error) {
      logger.error('Payroll processing error:', error);
      throw error;
    }
  }

  async approvePayroll(payrollId) {
    const payroll = await Payroll.findById(payrollId);
    if (!payroll) throw new Error('Payroll not found');

    payroll.status = 'approved';
    await payroll.save();

    logger.info(`Payroll approved: ${payrollId}`);
    return payroll;
  }

  async disbursePayroll(payrollId, bankAccountId) {
    const payroll = await Payroll.findById(payrollId);
    if (!payroll || payroll.status !== 'approved') {
      throw new Error('Payroll not approved for disbursement');
    }

    const account = await BusinessBankAccount.findById(bankAccountId);
    if (!account) throw new Error('Bank account not found');

    // Check sufficient funds
    if (account.balance < payroll.totalNet) {
      throw new Error('Insufficient funds for payroll');
    }

    // Debit account
    account.balance -= payroll.totalNet;
    await account.save();

    // Update employee statuses
    payroll.employees.forEach(emp => emp.status = 'paid');
    payroll.status = 'completed';
    await payroll.save();

    logger.info(`Payroll disbursed: ${payrollId} - $${payroll.totalNet}`);
    return { payroll, account };
  }
}

class LegalService {
  async generateDocument(businessId, documentData) {
    try {
      const business = await BusinessEntity.findById(businessId);
      if (!business) throw new Error('Business not found');

      // AI-powered document generation (placeholder)
      let generatedContent = '';

      if (documentData.documentType === 'nda') {
        generatedContent = this.generateNDATemplate(business, documentData);
      } else if (documentData.documentType === 'contract') {
        generatedContent = this.generateContractTemplate(business, documentData);
      } else {
        generatedContent = `Legal document template for ${documentData.title}`;
      }

      const document = new LegalDocument({
        businessId,
        ...documentData,
        content: generatedContent,
        aiGenerated: true,
        status: 'draft'
      });

      await document.save();
      logger.info(`Legal document generated: ${documentData.title}`);
      return document;
    } catch (error) {
      logger.error('Document generation error:', error);
      throw error;
    }
  }

  generateNDATemplate(business, data) {
    return `
NON-DISCLOSURE AGREEMENT

This Non-Disclosure Agreement ("Agreement") is entered into as of ${new Date().toLocaleDateString()}

BETWEEN:
${business.legalName} ("Disclosing Party")
${business.address.street}, ${business.address.city}, ${business.address.state} ${business.address.zip}

AND:
${data.parties?.[0]?.name || '[Party Name]'} ("Receiving Party")

1. CONFIDENTIAL INFORMATION
The Disclosing Party agrees to disclose, and the Receiving Party agrees to receive certain confidential and proprietary information.

2. OBLIGATIONS
The Receiving Party agrees to:
- Keep all Confidential Information strictly confidential
- Not disclose to any third parties without prior written consent
- Use Confidential Information solely for the purpose outlined

3. TERM
This Agreement shall remain in effect for a period of [TERM] from the date of execution.

4. GOVERNING LAW
This Agreement shall be governed by the laws of ${business.registrationState}.

IN WITNESS WHEREOF, the parties have executed this Agreement.

${business.legalName}
By: _____________________
Date: ___________________

${data.parties?.[0]?.name || '[Party Name]'}
By: _____________________
Date: ___________________
    `.trim();
  }

  generateContractTemplate(business, data) {
    return `
SERVICE AGREEMENT

This Service Agreement ("Agreement") is made as of ${new Date().toLocaleDateString()}

BETWEEN:
${business.legalName} ("Service Provider")

AND:
${data.parties?.[0]?.name || '[Client Name]'} ("Client")

1. SERVICES
The Service Provider agrees to provide the following services: [DESCRIPTION]

2. COMPENSATION
Client agrees to pay Service Provider: [AMOUNT]

3. TERM AND TERMINATION
This Agreement shall commence on [START DATE] and continue until [END DATE].

4. CONFIDENTIALITY
Both parties agree to maintain confidentiality of proprietary information.

5. GOVERNING LAW
This Agreement shall be governed by ${business.registrationState} law.

[Additional terms and conditions]

Signatures:

${business.legalName}
By: _____________________
Date: ___________________

Client
By: _____________________
Date: ___________________
    `.trim();
  }

  async requestSignature(documentId, signerEmail) {
    const document = await LegalDocument.findById(documentId);
    if (!document) throw new Error('Document not found');

    document.status = 'pending-signature';
    await document.save();

    // In production, integrate with DocuSign or similar
    logger.info(`Signature requested for document ${documentId} from ${signerEmail}`);
    return document;
  }

  async recordSignature(documentId, signatureData) {
    const document = await LegalDocument.findById(documentId);
    if (!document) throw new Error('Document not found');

    document.signatures.push({
      partyName: signatureData.partyName,
      signedDate: new Date(),
      ipAddress: signatureData.ipAddress,
      signatureUrl: signatureData.signatureUrl
    });

    // Check if all parties have signed
    if (document.signatures.length >= document.parties.length) {
      document.status = 'executed';
      document.executedDate = new Date();
    }

    await document.save();
    logger.info(`Signature recorded for document ${documentId}`);
    return document;
  }
}

class ComplianceService {
  async getUpcomingDeadlines(businessId, daysAhead = 30) {
    const deadline = new Date();
    deadline.setDate(deadline.getDate() + daysAhead);

    const upcoming = await ComplianceTracker.find({
      businessId,
      dueDate: { $lte: deadline },
      status: { $in: ['pending', 'in-progress'] }
    }).sort({ dueDate: 1 });

    return upcoming;
  }

  async markCompleted(complianceId, completionData) {
    const compliance = await ComplianceTracker.findById(complianceId);
    if (!compliance) throw new Error('Compliance item not found');

    compliance.status = 'completed';
    compliance.completedDate = new Date();

    if (completionData.documents) {
      compliance.documents.push(...completionData.documents);
    }

    await compliance.save();

    // If recurring, create next instance
    if (compliance.recurringFrequency) {
      await this.createRecurringInstance(compliance);
    }

    logger.info(`Compliance completed: ${compliance.title}`);
    return compliance;
  }

  async createRecurringInstance(originalCompliance) {
    let nextDueDate = new Date(originalCompliance.dueDate);

    if (originalCompliance.recurringFrequency === 'annual') {
      nextDueDate.setFullYear(nextDueDate.getFullYear() + 1);
    } else if (originalCompliance.recurringFrequency === 'quarterly') {
      nextDueDate.setMonth(nextDueDate.getMonth() + 3);
    } else if (originalCompliance.recurringFrequency === 'monthly') {
      nextDueDate.setMonth(nextDueDate.getMonth() + 1);
    }

    const newCompliance = new ComplianceTracker({
      businessId: originalCompliance.businessId,
      complianceType: originalCompliance.complianceType,
      title: originalCompliance.title,
      description: originalCompliance.description,
      dueDate: nextDueDate,
      status: 'pending',
      priority: originalCompliance.priority,
      jurisdiction: originalCompliance.jurisdiction,
      filingAuthority: originalCompliance.filingAuthority,
      recurringFrequency: originalCompliance.recurringFrequency
    });

    await newCompliance.save();
    logger.info(`Recurring compliance created: ${newCompliance.title} - Due ${nextDueDate.toLocaleDateString()}`);
  }

  async getComplianceReport(businessId) {
    const total = await ComplianceTracker.countDocuments({ businessId });
    const completed = await ComplianceTracker.countDocuments({ businessId, status: 'completed' });
    const pending = await ComplianceTracker.countDocuments({ businessId, status: 'pending' });
    const overdue = await ComplianceTracker.countDocuments({ businessId, status: 'overdue' });
    const inProgress = await ComplianceTracker.countDocuments({ businessId, status: 'in-progress' });

    const byType = await ComplianceTracker.aggregate([
      { $match: { businessId: mongoose.Types.ObjectId(businessId) } },
      { $group: { _id: '$complianceType', count: { $sum: 1 } } }
    ]);

    return {
      summary: {
        total,
        completed,
        pending,
        overdue,
        inProgress,
        complianceRate: total > 0 ? ((completed / total) * 100).toFixed(2) : 0
      },
      byType
    };
  }
}

// ===========================
// EXPORTS
// ===========================

module.exports = {
  // Models
  BusinessEntity,
  BusinessBankAccount,
  FundingApplication,
  Invoice,
  Payroll,
  LegalDocument,
  ComplianceTracker,

  // Services
  BusinessEntityService,
  BankingService,
  FundingService,
  InvoiceService,
  PayrollService,
  LegalService,
  ComplianceService
};
