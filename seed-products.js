// Seed script to populate the database with JPMorgan payment products
// Run this script with: node seed-products.js

const productsData = [
    {
        name: "3D Secure",
        description: "Prepare, perform, and monitor 3-D Secure authentications for consumer payments, offering both seamless and challenge-based experiences.",
        category: "Payment Security",
        docsUrl: "https://developer.payments.jpmorgan.com/products/3d-secure",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/3d-secure",
        features: ["Authentication", "Fraud Prevention", "PCI Compliance", "Consumer Protection"]
    },
    {
        name: "Account Balances",
        description: "Retrieve balances for one or more accounts by date range or relative day using account IDs in your request.",
        category: "Account Management",
        docsUrl: "https://developer.payments.jpmorgan.com/products/account-balances",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/account-balances",
        features: ["Real-time Balances", "Historical Data", "Multi-Account Support"]
    },
    {
        name: "Account Updater API",
        description: "Request and retrieve the latest card account credentials for your consumers, helping you keep stored and recurring payment information up to date.",
        category: "Account Management",
        docsUrl: "https://developer.payments.jpmorgan.com/products/account-updater",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/account-updater",
        features: ["Automatic Updates", "Recurring Payments", "Card Credentials Management"]
    },
    {
        name: "Blockchain Deposit Account Balances",
        description: "Retrieve current and historical balances for your eligible J.P. Morgan accounts, with support for pagination and flexible date range queries.",
        category: "Blockchain Solutions",
        docsUrl: "https://developer.payments.jpmorgan.com/products/blockchain-balances",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/blockchain-balances",
        features: ["Blockchain Integration", "Historical Records", "Pagination Support"]
    },
    {
        name: "Boleto",
        description: "Register boletos in real time with us in Brazil, allowing for immediate issuance and management of payment slips through a direct API integration.",
        category: "Regional Payments",
        docsUrl: "https://developer.payments.jpmorgan.com/products/boleto",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/boleto",
        features: ["Brazil Payments", "Real-time Registration", "Payment Slips"]
    },
    {
        name: "Checkout",
        description: "Create and manage checkout sessions, accept payments, and generate shareable payment links, all in one streamlined interface for your commerce experience.",
        category: "Payment Processing",
        docsUrl: "https://developer.payments.jpmorgan.com/products/checkout",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/checkout",
        features: ["Session Management", "Payment Links", "Multi-Payment Methods"]
    },
    {
        name: "Checks",
        description: "Streamline the entire check lifecycle with the Checks API by enabling check inquiry for status tracking, providing image retrieval for verification, and facilitating check issuance and cancellation submissions.",
        category: "Payment Processing",
        docsUrl: "https://developer.payments.jpmorgan.com/products/checks",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/checks",
        features: ["Check Issuance", "Status Tracking", "Image Retrieval", "Cancellation"]
    },
    {
        name: "Consumer Profile Management",
        description: "Create, retrieve, update, and delete consumer profiles, as well as manage associated addresses, payment methods, and communication details for each profile.",
        category: "Customer Management",
        docsUrl: "https://developer.payments.jpmorgan.com/products/consumer-profile",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/consumer-profile",
        features: ["Profile Management", "Address Management", "Payment Methods", "CRUD Operations"]
    },
    {
        name: "Corporate Quick Pay",
        description: "Send, edit, view, and cancel payments to individuals or businesses using Zelle, ACH, RTP, or check, leveraging either an email address or bank account information for the payee.",
        category: "Corporate Payments",
        docsUrl: "https://developer.payments.jpmorgan.com/products/corporate-quick-pay",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/corporate-quick-pay",
        features: ["Zelle", "ACH", "RTP", "Check Payments", "Multi-Method Support"]
    },
    {
        name: "Digital Onboarding",
        description: "Streamlines and automates the end-to-end onboarding process for you and your related parties, including document management, identity verification, and due diligence, all through secure, programmatic integration.",
        category: "Onboarding",
        docsUrl: "https://developer.payments.jpmorgan.com/products/digital-onboarding",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/digital-onboarding",
        features: ["KYC/AML", "Document Management", "Identity Verification", "Automated Workflows"]
    },
    {
        name: "ACH Payments",
        description: "Process Automated Clearing House (ACH) transactions for both credits and debits with comprehensive support for same-day and next-day processing.",
        category: "Payment Processing",
        docsUrl: "https://developer.payments.jpmorgan.com/products/ach",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/ach",
        features: ["Same-Day ACH", "Direct Debit", "Direct Credit", "Bulk Processing"]
    },
    {
        name: "Wire Transfers",
        description: "Execute domestic and international wire transfers with real-time status tracking and comprehensive compliance checks.",
        category: "Payment Processing",
        docsUrl: "https://developer.payments.jpmorgan.com/products/wire-transfers",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/wire-transfers",
        features: ["Domestic Wires", "International Wires", "Real-time Tracking", "SWIFT Integration"]
    },
    {
        name: "Real-Time Payments (RTP)",
        description: "Send and receive instant payments 24/7/365 through The Clearing House's RTP network with immediate funds availability.",
        category: "Payment Processing",
        docsUrl: "https://developer.payments.jpmorgan.com/products/rtp",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/rtp",
        features: ["Instant Settlement", "24/7 Availability", "Request for Payment", "Rich Data"]
    },
    {
        name: "Virtual Card Services",
        description: "Generate single-use or multi-use virtual card numbers for secure B2B payments with customizable controls and spending limits.",
        category: "Card Services",
        docsUrl: "https://developer.payments.jpmorgan.com/products/virtual-cards",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/virtual-cards",
        features: ["Single-Use Cards", "Spending Controls", "Real-time Authorization", "Tokenization"]
    },
    {
        name: "Payment Tokenization",
        description: "Secure sensitive payment data by replacing card numbers with unique tokens for recurring and stored credential transactions.",
        category: "Payment Security",
        docsUrl: "https://developer.payments.jpmorgan.com/products/tokenization",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/tokenization",
        features: ["Network Tokens", "PCI Compliance", "Token Lifecycle Management", "Multi-Card Support"]
    },
    {
        name: "Fraud Detection Services",
        description: "Advanced machine learning-based fraud detection and prevention for all payment types with real-time decision making.",
        category: "Payment Security",
        docsUrl: "https://developer.payments.jpmorgan.com/products/fraud-detection",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/fraud-detection",
        features: ["ML-Based Detection", "Real-time Scoring", "Rule Engine", "Risk Analytics"]
    },
    {
        name: "Transaction Reporting",
        description: "Comprehensive reporting and analytics for all payment transactions with customizable views and export capabilities.",
        category: "Reporting & Analytics",
        docsUrl: "https://developer.payments.jpmorgan.com/products/reporting",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/reporting",
        features: ["Custom Reports", "Real-time Data", "Export Capabilities", "Dashboard Analytics"]
    },
    {
        name: "Reconciliation Services",
        description: "Automated reconciliation of payments and accounts receivable with intelligent matching and exception handling.",
        category: "Reporting & Analytics",
        docsUrl: "https://developer.payments.jpmorgan.com/products/reconciliation",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/reconciliation",
        features: ["Automated Matching", "Exception Management", "Multi-Format Support", "Audit Trail"]
    },
    {
        name: "FX Services",
        description: "Access foreign exchange capabilities for multi-currency payments with competitive rates and real-time conversion.",
        category: "International Payments",
        docsUrl: "https://developer.payments.jpmorgan.com/products/fx-services",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/fx-services",
        features: ["Multi-Currency", "Real-time Rates", "Forward Contracts", "Spot Conversion"]
    },
    {
        name: "Payment Gateway",
        description: "Full-featured payment gateway supporting multiple payment methods, currencies, and global acquiring capabilities.",
        category: "Payment Processing",
        docsUrl: "https://developer.payments.jpmorgan.com/products/payment-gateway",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/payment-gateway",
        features: ["Multi-Method Support", "Global Acquiring", "Hosted Payment Page", "Mobile SDK"]
    },
    {
        name: "Merchant Services",
        description: "Complete merchant acquiring services with support for card-present and card-not-present transactions.",
        category: "Merchant Solutions",
        docsUrl: "https://developer.payments.jpmorgan.com/products/merchant-services",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/merchant-services",
        features: ["POS Integration", "E-commerce", "Mobile Payments", "EMV Support"]
    },
    {
        name: "Subscription Billing",
        description: "Manage recurring billing and subscription lifecycle with automated retry logic and dunning management.",
        category: "Billing Solutions",
        docsUrl: "https://developer.payments.jpmorgan.com/products/subscription-billing",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/subscription-billing",
        features: ["Recurring Billing", "Plan Management", "Dunning", "Usage-Based Billing"]
    },
    {
        name: "Invoice Management",
        description: "Create, send, and track invoices with integrated payment acceptance and automated reminders.",
        category: "Billing Solutions",
        docsUrl: "https://developer.payments.jpmorgan.com/products/invoice-management",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/invoice-management",
        features: ["Invoice Generation", "Payment Tracking", "Automated Reminders", "Multi-Currency"]
    },
    {
        name: "Dispute Management",
        description: "Handle chargebacks and disputes with automated workflows, evidence submission, and case tracking.",
        category: "Risk Management",
        docsUrl: "https://developer.payments.jpmorgan.com/products/dispute-management",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/dispute-management",
        features: ["Chargeback Handling", "Evidence Management", "Automated Workflows", "Analytics"]
    },
    {
        name: "Payment Links",
        description: "Generate shareable payment links for quick and easy payment collection without a full checkout integration.",
        category: "Payment Processing",
        docsUrl: "https://developer.payments.jpmorgan.com/products/payment-links",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/payment-links",
        features: ["Link Generation", "Customizable Pages", "Expiration Control", "Multi-Use Links"]
    },
    {
        name: "Payout Services",
        description: "Distribute funds to multiple recipients efficiently through various payout methods including ACH, wire, and card.",
        category: "Disbursement",
        docsUrl: "https://developer.payments.jpmorgan.com/products/payout-services",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/payout-services",
        features: ["Bulk Payouts", "Multi-Method", "Recipient Management", "Status Tracking"]
    },
    {
        name: "Embedded Banking",
        description: "Integrate banking services directly into your application with white-label account opening and management.",
        category: "Banking-as-a-Service",
        docsUrl: "https://developer.payments.jpmorgan.com/products/embedded-banking",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/embedded-banking",
        features: ["Account Opening", "White Label", "Card Issuance", "Compliance Built-in"]
    },
    {
        name: "Treasury Management",
        description: "Corporate treasury services including cash concentration, notional pooling, and liquidity management.",
        category: "Treasury Solutions",
        docsUrl: "https://developer.payments.jpmorgan.com/products/treasury-management",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/treasury-management",
        features: ["Cash Management", "Liquidity Analysis", "Investment Sweep", "Multi-Bank Connectivity"]
    },
    {
        name: "Escrow Services",
        description: "Secure escrow account management for holding and releasing funds based on predefined conditions.",
        category: "Specialized Services",
        docsUrl: "https://developer.payments.jpmorgan.com/products/escrow",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/escrow",
        features: ["Secure Holding", "Conditional Release", "Multi-Party Support", "Audit Trail"]
    },
    {
        name: "Instant Account Verification",
        description: "Real-time bank account verification for ACH payments using instant account authentication.",
        category: "Verification Services",
        docsUrl: "https://developer.payments.jpmorgan.com/products/account-verification",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/account-verification",
        features: ["Instant Verification", "Account Ownership", "Balance Checks", "Bank Connectivity"]
    },
    {
        name: "Payment Orchestration",
        description: "Intelligent payment routing across multiple processors and payment methods with smart retry logic.",
        category: "Payment Infrastructure",
        docsUrl: "https://developer.payments.jpmorgan.com/products/payment-orchestration",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/payment-orchestration",
        features: ["Smart Routing", "Multi-Processor", "Cascading", "Performance Optimization"]
    },
    {
        name: "Compliance Services",
        description: "Automated compliance checks including sanctions screening, AML monitoring, and regulatory reporting.",
        category: "Compliance",
        docsUrl: "https://developer.payments.jpmorgan.com/products/compliance",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/compliance",
        features: ["Sanctions Screening", "AML/KYC", "Regulatory Reporting", "Watchlist Monitoring"]
    },
    {
        name: "Digital Wallet Integration",
        description: "Accept payments from popular digital wallets including Apple Pay, Google Pay, and PayPal.",
        category: "Payment Methods",
        docsUrl: "https://developer.payments.jpmorgan.com/products/digital-wallets",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/digital-wallets",
        features: ["Apple Pay", "Google Pay", "PayPal", "Click to Pay"]
    },
    {
        name: "Buy Now Pay Later (BNPL)",
        description: "Offer flexible installment payment options at checkout with integrated BNPL provider networks.",
        category: "Alternative Payments",
        docsUrl: "https://developer.payments.jpmorgan.com/products/bnpl",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/bnpl",
        features: ["Installment Plans", "Multi-Provider", "Credit Decisioning", "Consumer Financing"]
    },
    {
        name: "Cryptocurrency Services",
        description: "Accept and process cryptocurrency payments with automatic conversion to fiat currency.",
        category: "Alternative Payments",
        docsUrl: "https://developer.payments.jpmorgan.com/products/cryptocurrency",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/cryptocurrency",
        features: ["Multi-Coin Support", "Instant Conversion", "Wallet Integration", "Settlement"]
    },
    {
        name: "Payment Analytics",
        description: "Advanced analytics and business intelligence for payment data with machine learning insights.",
        category: "Analytics & Intelligence",
        docsUrl: "https://developer.payments.jpmorgan.com/products/analytics",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/analytics",
        features: ["ML Insights", "Predictive Analytics", "Custom Dashboards", "Data Visualization"]
    },
    {
        name: "Webhook Management",
        description: "Configure and manage webhooks for real-time event notifications across all payment services.",
        category: "Developer Tools",
        docsUrl: "https://developer.payments.jpmorgan.com/products/webhooks",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/webhooks",
        features: ["Event Streaming", "Retry Logic", "Signature Verification", "Custom Endpoints"]
    },
    {
        name: "API Security Services",
        description: "Comprehensive API security including OAuth 2.0, API keys, rate limiting, and threat detection.",
        category: "Security & Infrastructure",
        docsUrl: "https://developer.payments.jpmorgan.com/products/api-security",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/api-security",
        features: ["OAuth 2.0", "Rate Limiting", "Threat Detection", "Encryption"]
    },
    {
        name: "Sandbox Environment",
        description: "Full-featured testing environment with synthetic data generation and scenario simulation.",
        category: "Developer Tools",
        docsUrl: "https://developer.payments.jpmorgan.com/products/sandbox",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/sandbox",
        features: ["Test Data Generation", "Scenario Simulation", "Mock Services", "Developer Portal"]
    },
    {
        name: "Payment Request API",
        description: "Standardized payment request interface supporting W3C Payment Request API for seamless checkout experiences.",
        category: "Payment Processing",
        docsUrl: "https://developer.payments.jpmorgan.com/products/payment-request",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/payment-request",
        features: ["W3C Standard", "Browser Integration", "Mobile Optimized", "Auto-fill Support"]
    },
    {
        name: "Global Tax Services",
        description: "Automated tax calculation, reporting, and remittance for global transactions across multiple jurisdictions.",
        category: "Tax & Compliance",
        docsUrl: "https://developer.payments.jpmorgan.com/products/tax-services",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/tax-services",
        features: ["Multi-Jurisdiction", "VAT/GST", "Tax Reporting", "Automated Calculation"]
    },
    {
        name: "Smart Contracts Integration",
        description: "Execute programmable payments and automated financial agreements using blockchain smart contracts.",
        category: "Blockchain Solutions",
        docsUrl: "https://developer.payments.jpmorgan.com/products/smart-contracts",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/smart-contracts",
        features: ["Automated Execution", "Multi-Chain Support", "Conditional Payments", "Oracle Integration"]
    },
    {
        name: "Risk Scoring Engine",
        description: "Real-time transaction risk assessment using machine learning models and behavioral analytics.",
        category: "Risk Management",
        docsUrl: "https://developer.payments.jpmorgan.com/products/risk-scoring",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/risk-scoring",
        features: ["ML Risk Models", "Behavioral Analysis", "Custom Rules", "Real-time Decisions"]
    },
    {
        name: "Identity Verification",
        description: "Multi-factor identity verification including document verification, biometrics, and liveness detection.",
        category: "Verification Services",
        docsUrl: "https://developer.payments.jpmorgan.com/products/identity-verification",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/identity-verification",
        features: ["Document Verification", "Biometric Auth", "Liveness Detection", "Global Coverage"]
    },
    {
        name: "Payment Automation Platform",
        description: "No-code/low-code platform for creating automated payment workflows and approval processes.",
        category: "Automation",
        docsUrl: "https://developer.payments.jpmorgan.com/products/automation-platform",
        apiRefUrl: "https://developer.payments.jpmorgan.com/api/automation-platform",
        features: ["Workflow Builder", "Approval Routing", "Scheduled Payments", "Integration Hub"]
    }
];

// Export the products data
if (typeof module !== 'undefined' && module.exports) {
    module.exports = productsData;
}
