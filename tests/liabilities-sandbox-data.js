/**
 * Sandbox Test Data for Liabilities Product
 *
 * This file contains sample data for testing Liabilities functionality
 * Based on Plaid's Liabilities API response format
 */

// Sample Credit Card Liabilities
const sampleCreditCards = [
  {
    account_id: "dVzbVMLjrxTnLjX4G66XUp5GLklm4oiZy88yK",
    aprs: [
      {
        apr_percentage: 15.24,
        apr_type: "balance_transfer_apr",
        balance_subject_to_apr: 1562.32,
        interest_charge_amount: 130.22
      },
      {
        apr_percentage: 27.95,
        apr_type: "cash_apr",
        balance_subject_to_apr: 56.22,
        interest_charge_amount: 14.81
      },
      {
        apr_percentage: 12.5,
        apr_type: "purchase_apr",
        balance_subject_to_apr: 157.01,
        interest_charge_amount: 25.66
      },
      {
        apr_percentage: 0,
        apr_type: "special",
        balance_subject_to_apr: 1000,
        interest_charge_amount: 0
      }
    ],
    is_overdue: false,
    last_payment_amount: 168.25,
    last_payment_date: "2019-05-22",
    last_statement_issue_date: "2019-05-28",
    last_statement_balance: 1708.77,
    minimum_payment_amount: 20,
    next_payment_due_date: "2020-05-28"
  },
  {
    account_id: "cc_test_account_2",
    aprs: [
      {
        apr_percentage: 18.99,
        apr_type: "purchase_apr",
        balance_subject_to_apr: 2500.00,
        interest_charge_amount: 39.58
      }
    ],
    is_overdue: true,
    last_payment_amount: 50.00,
    last_payment_date: "2024-01-15",
    last_statement_issue_date: "2024-01-30",
    last_statement_balance: 2500.00,
    minimum_payment_amount: 75.00,
    next_payment_due_date: "2024-02-15"
  }
];

// Sample Student Loan Liabilities
const sampleStudentLoans = [
  {
    account_id: "Pp1Vpkl9w8sajvK6oEEKtr7vZxBnGpf7LxxLE",
    account_number: "4277075694",
    disbursement_dates: ["2002-08-28"],
    expected_payoff_date: "2032-07-28",
    guarantor: "DEPT OF ED",
    interest_rate_percentage: 5.25,
    is_overdue: false,
    last_payment_amount: 138.05,
    last_payment_date: "2019-04-22",
    last_statement_issue_date: "2019-04-28",
    loan_name: "Consolidation",
    loan_status: {
      type: "repayment",
      end_date: "2032-07-28"
    },
    minimum_payment_amount: 25,
    next_payment_due_date: "2019-05-28",
    origination_date: "2002-08-28",
    origination_principal_amount: 25000,
    outstanding_interest_amount: 6227.36,
    payment_reference_number: "4277075694",
    pslf_status: {
      estimated_eligibility_date: "2021-01-01",
      payments_made: 200,
      payments_remaining: 160
    },
    repayment_plan: {
      type: "standard",
      description: "Standard Repayment"
    },
    sequence_number: "1",
    servicer_address: {
      city: "San Matias",
      country: "US",
      postal_code: "99415",
      region: "CA",
      street: "123 Relaxation Road"
    },
    ytd_interest_paid: 280.55,
    ytd_principal_paid: 271.65
  },
  {
    account_id: "sl_test_account_2",
    account_number: "8765432109",
    disbursement_dates: ["2015-08-15", "2016-08-15", "2017-08-15"],
    expected_payoff_date: "2035-08-15",
    guarantor: "NAVIENT",
    interest_rate_percentage: 6.8,
    is_overdue: false,
    last_payment_amount: 245.00,
    last_payment_date: "2024-01-10",
    last_statement_issue_date: "2024-01-01",
    loan_name: "Private Student Loan",
    loan_status: {
      type: "repayment",
      end_date: "2035-08-15"
    },
    minimum_payment_amount: 245.00,
    next_payment_due_date: "2024-02-10",
    origination_date: "2015-08-15",
    origination_principal_amount: 45000,
    outstanding_interest_amount: 12500.00,
    payment_reference_number: "8765432109",
    pslf_status: null,
    repayment_plan: {
      type: "graduated",
      description: "Graduated Repayment"
    },
    sequence_number: "1",
    servicer_address: {
      city: "Wilmington",
      country: "US",
      postal_code: "19801",
      region: "DE",
      street: "123 Student Loan Way"
    },
    ytd_interest_paid: 1840.00,
    ytd_principal_paid: 1100.00
  }
];

// Sample Mortgage Liabilities
const sampleMortgages = [
  {
    account_id: "BxBXxLj1m4HMXBm9WZJyUg9XLd4rKEhw8Pb1J",
    account_number: "3120194154",
    current_late_fee: 25.0,
    escrow_balance: 3141.54,
    has_pmi: true,
    has_prepayment_penalty: true,
    interest_rate: {
      percentage: 3.99,
      type: "fixed"
    },
    last_payment_amount: 3141.54,
    last_payment_date: "2019-08-01",
    loan_term: "30 year",
    loan_type_description: "conventional",
    maturity_date: "2045-07-31",
    next_monthly_payment: 3141.54,
    next_payment_due_date: "2019-11-15",
    origination_date: "2015-08-01",
    origination_principal_amount: 425000,
    past_due_amount: 2304,
    property_address: {
      city: "Malakoff",
      country: "US",
      postal_code: "14236",
      region: "NY",
      street: "2992 Cameron Road"
    },
    ytd_interest_paid: 12300.4,
    ytd_principal_paid: 12340.5
  },
  {
    account_id: "mort_test_account_2",
    account_number: "9988776655",
    current_late_fee: 0,
    escrow_balance: 4200.00,
    has_pmi: false,
    has_prepayment_penalty: false,
    interest_rate: {
      percentage: 2.75,
      type: "fixed"
    },
    last_payment_amount: 2850.00,
    last_payment_date: "2024-01-01",
    loan_term: "15 year",
    loan_type_description: "fha",
    maturity_date: "2032-06-30",
    next_monthly_payment: 2850.00,
    next_payment_due_date: "2024-02-01",
    origination_date: "2017-07-01",
    origination_principal_amount: 325000,
    past_due_amount: 0,
    property_address: {
      city: "San Francisco",
      country: "US",
      postal_code: "94102",
      region: "CA",
      street: "456 Market Street"
    },
    ytd_interest_paid: 725.00,
    ytd_principal_paid: 9350.00
  }
];

// Complete Liabilities Response
const sampleLiabilitiesResponse = {
  accounts: [
    {
      account_id: "dVzbVMLjrxTnLjX4G66XUp5GLklm4oiZy88yK",
      balances: {
        available: null,
        current: 1708.77,
        limit: 5000,
        iso_currency_code: "USD"
      },
      mask: "3000",
      name: "Plaid Credit Card",
      official_name: "Plaid Diamond 12.5% APR Interest Credit Card",
      subtype: "credit card",
      type: "credit"
    },
    {
      account_id: "Pp1Vpkl9w8sajvK6oEEKtr7vZxBnGpf7LxxLE",
      balances: {
        available: null,
        current: 25000,
        limit: null,
        iso_currency_code: "USD"
      },
      mask: "5694",
      name: "Plaid Student Loan",
      official_name: "Consolidation Student Loan",
      subtype: "student",
      type: "loan"
    },
    {
      account_id: "BxBXxLj1m4HMXBm9WZJyUg9XLd4rKEhw8Pb1J",
      balances: {
        available: null,
        current: 425000,
        limit: null,
        iso_currency_code: "USD"
      },
      mask: "4154",
      name: "Plaid Mortgage",
      official_name: "Conventional 30-Year Fixed Mortgage",
      subtype: "mortgage",
      type: "loan"
    }
  ],
  item: {
    available_products: ["balance", "identity", "investments"],
    billed_products: ["assets", "auth", "liabilities", "transactions"],
    consent_expiration_time: null,
    error: null,
    institution_id: "ins_109508",
    item_id: "Ed6bjNrRLJfGvZWrYXPzSPlbvqd4Mn6QgqARv",
    update_type: "background",
    webhook: "https://example.com/api/webhooks/plaid"
  },
  liabilities: {
    credit: sampleCreditCards,
    student: sampleStudentLoans,
    mortgage: sampleMortgages
  },
  request_id: "m8MDnv9okwxFNBV"
};

module.exports = {
  sampleCreditCards,
  sampleStudentLoans,
  sampleMortgages,
  sampleLiabilitiesResponse
};
