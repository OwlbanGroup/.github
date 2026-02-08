/**
 * J.P. Morgan Payments Developer Documentation
 * Client-side logic for product catalog, filtering, search, and guides
 */

(function () {
    'use strict';

    // State
    let allProducts = [];
    let allCategories = [];
    let currentFilter = 'all'; // 'all' = highlighted, 'all-products' = everything
    let searchQuery = '';
    let selectedCategory = '';

    // DOM references
    const productsGrid = document.getElementById('productsGrid');
    const guidesContainer = document.getElementById('guidesContainer');
    const categoriesGrid = document.getElementById('categoriesGrid');
    const productSearch = document.getElementById('productSearch');
    const categorySelect = document.getElementById('categorySelect');
    const emptyState = document.getElementById('emptyState');
    const copyCodeBtn = document.getElementById('copyCodeBtn');

    // ============================================
    // Data Fetching
    // ============================================

    async function fetchProducts() {
        try {
            const res = await fetch('/api/payments/products');
            const data = await res.json();
            allProducts = data.products || [];
            allCategories = data.categories || [];
            populateCategorySelect();
            renderProducts();
            renderCategories();
        } catch (err) {
            console.error('Failed to fetch products:', err);
            renderFallbackProducts();
        }
    }

    async function fetchGuides() {
        try {
            const res = await fetch('/api/payments/guides?featured=true');
            const data = await res.json();
            renderGuides(data.guides || []);
        } catch (err) {
            console.error('Failed to fetch guides:', err);
            renderFallbackGuides();
        }
    }

    // ============================================
    // Rendering
    // ============================================

    function renderProducts() {
        let filtered = [...allProducts];

        // Apply highlighted filter
        if (currentFilter === 'all') {
            filtered = filtered.filter(function (p) { return p.highlighted; });
        }

        // Apply category filter
        if (selectedCategory) {
            filtered = filtered.filter(function (p) {
                return p.category.toLowerCase() === selectedCategory.toLowerCase();
            });
        }

        // Apply search
        if (searchQuery) {
            var q = searchQuery.toLowerCase();
            filtered = filtered.filter(function (p) {
                return p.name.toLowerCase().indexOf(q) !== -1 ||
                    p.description.toLowerCase().indexOf(q) !== -1 ||
                    p.category.toLowerCase().indexOf(q) !== -1;
            });
        }

        if (filtered.length === 0) {
            productsGrid.innerHTML = '';
            emptyState.style.display = 'block';
            return;
        }

        emptyState.style.display = 'none';

        var html = filtered.map(function (product) {
            var badgeClass = 'product-badge-ga';
            var badgeText = '';
            if (product.status === 'Beta') {
                badgeClass = 'product-badge-beta';
                badgeText = 'Beta';
            } else if (product.status === 'Coming Soon') {
                badgeClass = 'product-badge-coming-soon';
                badgeText = 'Coming Soon';
            }

            return '<div class="product-card" data-id="' + product.id + '">' +
                '<div class="product-card-header">' +
                '<span class="product-card-name">' + escapeHtml(product.name) + '</span>' +
                (badgeText ? '<span class="product-badge ' + badgeClass + '">' + badgeText + '</span>' : '') +
                '</div>' +
                '<p class="product-card-desc">' + escapeHtml(product.description) + '</p>' +
                '<div class="product-card-footer">' +
                '<span class="product-category-tag">' + escapeHtml(product.category) + '</span>' +
                '<span class="product-card-link">View docs</span>' +
                '</div>' +
                '</div>';
        }).join('');

        productsGrid.innerHTML = html;
    }

    function renderGuides(guides) {
        if (!guides.length) {
            guidesContainer.innerHTML = '<p style="color:#9ca3af;font-size:0.875rem;">No guides available.</p>';
            return;
        }

        var html = guides.map(function (guide) {
            return '<div class="guide-card" data-id="' + guide.id + '">' +
                '<div class="guide-card-title">' + escapeHtml(guide.title) + '</div>' +
                '<div class="guide-card-desc">' + escapeHtml(guide.description) + '</div>' +
                '</div>';
        }).join('');

        guidesContainer.innerHTML = html;
    }

    function renderCategories() {
        if (!allCategories.length) return;

        var iconMap = {
            'Commerce': { cls: 'commerce', letter: 'C' },
            'Treasury': { cls: 'treasury', letter: 'T' },
            'Embedded Finance & Solutions': { cls: 'embedded', letter: 'E' },
            'Fraud Solutions': { cls: 'fraud', letter: 'F' },
            'Liquidity & Account Solutions': { cls: 'liquidity', letter: 'L' }
        };

        var html = allCategories.map(function (cat) {
            var icon = iconMap[cat.name] || { cls: 'commerce', letter: cat.name.charAt(0) };
            var subsHtml = cat.subcategories.map(function (sub) {
                return '<li>' + escapeHtml(sub) + '</li>';
            }).join('');

            return '<div class="category-card" data-category="' + escapeHtml(cat.name) + '">' +
                '<div class="category-card-icon ' + icon.cls + '">' + icon.letter + '</div>' +
                '<div class="category-card-name">' + escapeHtml(cat.name) + '</div>' +
                '<ul class="category-card-subs">' + subsHtml + '</ul>' +
                '</div>';
        }).join('');

        categoriesGrid.innerHTML = html;

        // Click handler for category cards
        var cards = categoriesGrid.querySelectorAll('.category-card');
        cards.forEach(function (card) {
            card.addEventListener('click', function () {
                var catName = this.getAttribute('data-category');
                categorySelect.value = catName;
                selectedCategory = catName;
                currentFilter = 'all-products';
                updateFilterTabs();
                renderProducts();
                document.getElementById('products').scrollIntoView({ behavior: 'smooth' });
            });
        });
    }

    function populateCategorySelect() {
        var html = '<option value="">All Categories</option>';
        allCategories.forEach(function (cat) {
            html += '<option value="' + escapeHtml(cat.name) + '">' + escapeHtml(cat.name) + '</option>';
        });
        categorySelect.innerHTML = html;
    }

    function updateFilterTabs() {
        var tabs = document.querySelectorAll('.filter-tab');
        tabs.forEach(function (tab) {
            var filter = tab.getAttribute('data-filter');
            if ((currentFilter === 'all' && filter === 'all') ||
                (currentFilter === 'all-products' && filter === 'all-products')) {
                tab.classList.add('active');
            } else {
                tab.classList.remove('active');
            }
        });
    }

    // ============================================
    // Fallback Data (when API is unavailable)
    // ============================================

    function renderFallbackProducts() {
        allProducts = [
            { id: '3d-secure', name: '3-D Secure', description: 'Prepare, perform, and monitor 3-D Secure authentications for consumer payments, offering both seamless and challenge-based experiences.', category: 'Commerce', subcategory: 'Optimization & Protection', status: 'GA', highlighted: true },
            { id: 'account-updater', name: 'Account Updater', description: 'Request and retrieve the latest card account credentials for your consumers, helping you keep stored and recurring payment information up to date.', category: 'Commerce', subcategory: 'Optimization & Protection', status: 'GA', highlighted: true },
            { id: 'blockchain-deposit-account-balances', name: 'Blockchain Deposit Account Balances', description: 'Retrieve current and historical balances for your eligible accounts, with support for pagination and flexible date range queries.', category: 'Liquidity & Account Solutions', subcategory: 'Blockchain Deposit Account Balances', status: 'GA', highlighted: true },
            { id: 'checkout', name: 'Checkout', description: 'Create and manage checkout sessions, accept payments, and generate shareable payment links, all in one streamlined interface for your commerce experience.', category: 'Commerce', subcategory: 'Online Payments', status: 'GA', highlighted: true },
            { id: 'checks', name: 'Checks', description: 'Retrieve detailed check information and images using flexible search criteria such as account number, check number, date, amount, payee, and status filters.', category: 'Treasury', subcategory: 'Checks', status: 'GA', highlighted: true },
            { id: 'consumer-profile', name: 'Consumer Profile', description: 'Create, retrieve, update, and delete consumer profiles, as well as manage associated addresses, payment methods, and communication details for each profile.', category: 'Commerce', subcategory: 'Online Payments', status: 'GA', highlighted: false },
            { id: 'embedded-payments', name: 'Embedded Payments', description: 'Integrate account management and payout services into your platform using our API resources, designed as logical components for easy ecosystem development.', category: 'Embedded Finance & Solutions', subcategory: 'Embedded Payments', status: 'GA', highlighted: false },
            { id: 'global-payments', name: 'Global Payments', description: 'Streamline global payment operations by initiating, tracking, and managing various payment types across international markets through a unified interface.', category: 'Treasury', subcategory: 'Global Payments', status: 'GA', highlighted: false },
            { id: 'global-payments-2', name: 'Global Payments 2', description: 'Initiate, track, and manage a wide range of payment types and returns across multiple currencies and geographies through a single, consistent interface.', category: 'Treasury', subcategory: 'Global Payments', status: 'Beta', highlighted: false },
            { id: 'in-store-payments', name: 'In-Store Payments', description: 'Enable card-present payments to accept physical cards and digital wallets. Benefit from encrypted card data transmission, superior fraud prevention, and fast checkout times.', category: 'Commerce', subcategory: 'In-Store Payments', status: 'GA', highlighted: false },
            { id: 'jpmorgan-concourse', name: 'J.P. Morgan Concourse\u2122', description: 'Manage global multi-currency transactions, including counterparties, users, external accounts, invoices, payables, and payment status.', category: 'Treasury', subcategory: 'Global Payments', status: 'GA', highlighted: false },
            { id: 'notifications', name: 'Notifications', description: 'Subscribe to and receive real-time notifications for important events like payments, disputes, refunds, and account updates in the form of webhooks and emails.', category: 'Commerce', subcategory: 'Optimization & Protection', status: 'GA', highlighted: false },
            { id: 'online-payments', name: 'Online Payments', description: 'Manage every step of card-not-present transactions, from payment authorization and capture to refunds, verification, and fraud checks, across a variety of payment methods and digital wallets.', category: 'Commerce', subcategory: 'Online Payments', status: 'GA', highlighted: false },
            { id: 'pay-by-bank', name: 'Pay by Bank', description: 'Initiate, track, and manage real-time payments and payouts across multiple markets using open banking, providing a unified and localized payment experience for merchants and their customers.', category: 'Treasury', subcategory: 'Pay by Bank', status: 'GA', highlighted: false },
            { id: 'reporting', name: 'Reporting', description: 'Access, customize, and download transaction-level payment reports with flexible options for report types, scheduling, and file formats.', category: 'Commerce', subcategory: 'Optimization & Protection', status: 'GA', highlighted: false },
            { id: 'request-to-pay-qr', name: 'Request to Pay via QR Code', description: 'Create, manage, and track digital payment requests, generating shareable payment links and QR codes for customers to initiate payments from their financial institutions.', category: 'Treasury', subcategory: 'Receivables', status: 'GA', highlighted: false },
            { id: 'tokenization', name: 'Tokenization', description: 'Replace sensitive card data with tokens for payment processing and lifecycle management, using both network and Safetech tokenization.', category: 'Commerce', subcategory: 'Optimization & Protection', status: 'GA', highlighted: false },
            { id: 'user-status-management', name: 'User Status Management', description: 'Control, search, and update user access across applications so you automate onboarding, offboarding, and compliance tasks directly from your systems.', category: 'Embedded Finance & Solutions', subcategory: 'Embedded Payments', status: 'GA', highlighted: false },
            { id: 'validation-services', name: 'Validation Services', description: 'Verify the identity of individuals, organizations, and bank accounts by submitting detailed entity or account information and receiving validation results from trusted data providers.', category: 'Fraud Solutions', subcategory: 'Validation Services', status: 'GA', highlighted: false },
            { id: 'wallet-decryption', name: 'Wallet Decryption', description: 'Decrypt encrypted payment data from digital wallets to provide network tokens, cryptograms, electronic commerce indicators, and other payment details needed for smooth transaction processing.', category: 'Commerce', subcategory: 'Online Payments', status: 'GA', highlighted: false }
        ];

        allCategories = [
            { id: 'commerce', name: 'Commerce', subcategories: ['Online Payments', 'In-Store Payments', 'Optimization & Protection'] },
            { id: 'treasury', name: 'Treasury', subcategories: ['Global Payments', 'Pay by Bank', 'Receivables', 'Checks'] },
            { id: 'embedded-finance', name: 'Embedded Finance & Solutions', subcategories: ['Embedded Payments', 'Fraud Solutions'] },
            { id: 'fraud-solutions', name: 'Fraud Solutions', subcategories: ['Validation Services'] },
            { id: 'liquidity', name: 'Liquidity & Account Solutions', subcategories: ['Blockchain Deposit Account Balances'] }
        ];

        populateCategorySelect();
        renderProducts();
        renderCategories();
    }

    function renderFallbackGuides() {
        var guides = [
            { id: 'drop-in-checkout', title: 'Drop-in checkout', description: 'Easily accept payments in your application with a pre-built, customizable UI.' },
            { id: 'checkout-hosted-pay-page', title: 'Checkout Hosted Pay Page', description: 'Make PCI compliance simple with a secure J.P. Morgan hosted payment page.' },
            { id: 'tokenization-guide', title: 'Tokenization', description: 'Replace sensitive card data with a unique token that retains all the essential information without compromising security.' },
            { id: 'custom-reports', title: 'Custom Reports', description: 'Customize data reports to fit your needs, run reports at any time, and follow the report generation statuses in real-time.' }
        ];
        renderGuides(guides);
    }

    // ============================================
    // Event Handlers
    // ============================================

    function setupEventListeners() {
        // Filter tabs
        var tabs = document.querySelectorAll('.filter-tab');
        tabs.forEach(function (tab) {
            tab.addEventListener('click', function () {
                var filter = this.getAttribute('data-filter');
                currentFilter = filter;
                updateFilterTabs();
                renderProducts();
            });
        });

        // Search input
        var searchTimeout;
        productSearch.addEventListener('input', function () {
            clearTimeout(searchTimeout);
            var self = this;
            searchTimeout = setTimeout(function () {
                searchQuery = self.value.trim();
                if (searchQuery && currentFilter === 'all') {
                    currentFilter = 'all-products';
                    updateFilterTabs();
                }
                renderProducts();
            }, 200);
        });

        // Category select
        categorySelect.addEventListener('change', function () {
            selectedCategory = this.value;
            if (selectedCategory && currentFilter === 'all') {
                currentFilter = 'all-products';
                updateFilterTabs();
            }
            renderProducts();
        });

        // Copy code button
        if (copyCodeBtn) {
            copyCodeBtn.addEventListener('click', function () {
                var codeText = 'curl\n --request POST "<Access token URL>"\n --user "<Client ID>:<Client secret>"\n --data grant_type=client_credentials\n --data scope=jpm:payments:sandbox';
                navigator.clipboard.writeText(codeText).then(function () {
                    copyCodeBtn.textContent = 'Copied!';
                    copyCodeBtn.classList.add('copied');
                    setTimeout(function () {
                        copyCodeBtn.textContent = 'Copy';
                        copyCodeBtn.classList.remove('copied');
                    }, 2000);
                }).catch(function () {
                    // Fallback for older browsers
                    var textarea = document.createElement('textarea');
                    textarea.value = codeText;
                    document.body.appendChild(textarea);
                    textarea.select();
                    document.execCommand('copy');
                    document.body.removeChild(textarea);
                    copyCodeBtn.textContent = 'Copied!';
                    copyCodeBtn.classList.add('copied');
                    setTimeout(function () {
                        copyCodeBtn.textContent = 'Copy';
                        copyCodeBtn.classList.remove('copied');
                    }, 2000);
                });
            });
        }
    }

    // ============================================
    // Utilities
    // ============================================

    function escapeHtml(str) {
        if (!str) return '';
        var div = document.createElement('div');
        div.appendChild(document.createTextNode(str));
        return div.innerHTML;
    }

    // ============================================
    // Initialize
    // ============================================

    document.addEventListener('DOMContentLoaded', function () {
        setupEventListeners();
        fetchProducts();
        fetchGuides();
    });

})();
