// Product Data
const products = [
    {
        category: 'ASSETS',
        title: 'ASSETS',
        subtitle: 'Point-in-time snapshots of users\' finances',
        description: 'Access detailed borrower information directly from their bank account and gather an in-depth snapshot of a borrowers\' finances.',
        status: 'REQUESTED',
        usage: '0/200'
    },
    {
        category: 'AUTH',
        title: 'AUTH',
        subtitle: 'Instantly verify bank accounts',
        description: 'Verify account ownership and share bank account information from 12K+ financial institutions in the U.S., Canada, and Europe.',
        status: 'REQUESTED',
        usage: '0/200'
    },
    {
        category: 'BALANCE',
        title: 'BALANCE',
        subtitle: 'Verify real-time account balances',
        description: 'Enables access either via the Balance endpoint, or through the Signal payments risk platform to reduce the risk of insufficient funds.',
        status: 'REQUESTED',
        usage: '0/200'
    },
    {
        category: 'CONSUMER_REPORT',
        title: 'CONSUMER REPORT - BASE',
        subtitle: 'Base report for cash flow insights',
        description: 'Fill in the gaps with real-time, consumer-permissioned reports powered by Plaid Check, a consumer reporting agency (US).',
        status: 'REQUESTED',
        addons: [
            {
                title: 'INCOME INSIGHTS (ADD ON)',
                subtitle: 'Assess financial stability with insights',
                description: 'Get details on categorized income streams along with ready-made, model-driven attributes like historical gross and net income (US).',
                status: 'REQUESTED'
            },
            {
                title: 'PARTNER INSIGHTS (ADD ON)',
                subtitle: 'View credit card and mortgage data',
                description: 'Get off-the-shelf cash flow risk scores based on de-identified deposit account data (US).',
                status: 'REQUESTED'
            }
        ]
    },
    {
        category: 'ENRICH',
        title: 'ENRICH',
        subtitle: 'Turn messy transaction data into user insights',
        description: 'Cleanse, categorize, and enhance data generated from your card products and bank accounts, or from non-Plaid sources (US, CA).',
        status: 'TRIAL',
        usage: '0/50'
    },
    {
        category: 'IDENTITY',
        title: 'IDENTITY',
        subtitle: 'Verify bank account ownership',
        description: 'Verify new user identities using bank data and reduce fraud losses and help prevent account takeover.',
        status: 'REQUESTED',
        usage: '0/200',
        addons: [
            {
                title: 'IDENTITY MATCH (ADD ON)',
                subtitle: 'Improve onboarding conversion',
                description: 'Match identity data against the owners\' identity information on connected accounts (US, CA, UK, EU).',
                status: 'REQUESTED',
                usage: '0/200'
            }
        ]
    },
    {
        category: 'IDENTITY_VERIFICATION',
        title: 'IDENTITY VERIFICATION',
        subtitle: 'Verify good users and stop bad ones in seconds',
        description: 'Prevent sophisticated attacks and reduces fraud losses with an anti-fraud engine that analyzes hundreds of risk signals.',
        status: 'REQUESTED'
    },
    {
        category: 'INCOME',
        title: 'INCOME',
        subtitle: 'Verify income and employment',
        description: 'Choose from one of three methods to securely verify income and employment: payroll, bank, or document uploaded data (US, CA, UK).',
        status: 'REQUESTED',
        usage: '0/200'
    },
    {
        category: 'INVESTMENTS',
        title: 'INVESTMENTS',
        subtitle: 'Build a holistic view of a user\'s investments',
        description: 'Gain insight into a user\'s investment accounts, including balances, holdings, and transactions that create a change in a holding (US, CA).',
        status: 'TRIAL',
        usage: '0/200',
        addons: [
            {
                title: 'INVESTMENTS REFRESH (ADD ON)',
                subtitle: 'Refresh investments data',
                description: 'Initiate an on-demand extraction to fetch the newest investment holdings and transactions (US).',
                status: 'TRIAL',
                usage: '0/200',
                dependency: 'Investments REQUIRED'
            }
        ]
    },
    {
        category: 'INVESTMENTS_MOVE',
        title: 'INVESTMENTS MOVE',
        subtitle: 'Reduce rejections with broker-sourced data',
        description: 'Streamline transfers with broker-sourced account numbers, account holder names, holdings data, and DTC codes (US, CA).',
        status: 'TRIAL',
        usage: '0/200'
    },
    {
        category: 'LIABILITIES',
        title: 'LIABILITIES',
        subtitle: 'Access debt information',
        description: 'View account information for credit cards, PayPal credit accounts, private student loans, and mortgages (US, CA).',
        status: 'REQUESTED',
        usage: '0/200'
    },
    {
        category: 'MONITOR',
        title: 'MONITOR',
        subtitle: 'Screen for fraud',
        description: 'Detect if your customers are on government watchlists, using modern APIs that reduce false positives and increase efficiency.',
        status: 'REQUESTED'
    },
    {
        category: 'SIGNAL',
        title: 'SIGNAL TRANSACTION SCORES',
        subtitle: 'ACH risk assessment and scoring',
        description: 'Enhance your risk program with two predictive scores that indicate the likelihood of an ACH return (US).',
        status: 'REQUESTED'
    },
    {
        category: 'STATEMENTS',
        title: 'STATEMENTS',
        subtitle: 'Retrieve a PDF copy of a user\'s financial statement',
        description: 'Simplify the process of collecting documents for loan verification purposes or rental application review purposes, among others (US).',
        status: 'REQUESTED'
    },
    {
        category: 'TRANSACTIONS',
        title: 'TRANSACTIONS',
        subtitle: 'View up to 24 months of transactions data',
        description: 'Use Transactions to create budgeting tools and tailored recommendations that help your users achieve their financial goals.',
        status: 'REQUESTED',
        usage: '0/200',
        addons: [
            {
                title: 'RECURRING TRANSACTIONS (ADD ON)',
                subtitle: 'Fetch recurring streams',
                description: 'Receive a summary of the recurring expenses and deposits from a user\'s checking, savings or credit card (US, CA, UK).',
                status: 'REQUESTED',
                usage: '0/200'
            },
            {
                title: 'TRANSACTIONS REFRESH (ADD ON)',
                subtitle: 'Refresh transactions data',
                description: 'Initiate an on-demand extraction to fetch the newest transactions. Notifies you proactively when new transactions are available.',
                status: 'REQUESTED',
                usage: '0/200'
            }
        ]
    },
    {
        category: 'TRANSFER',
        title: 'TRANSFER',
        subtitle: 'Transfer money safely and quickly',
        description: 'With Plaid Transfer, you can optimize for revenue at every stage of the user journey. ACH, RTP, and FedNow payment processing (US).',
        status: 'REQUESTED'
    }
];

// Render products
function renderProducts(productsToRender = products) {
    const grid = document.getElementById('productsGrid');
    grid.innerHTML = '';

    productsToRender.forEach(product => {
        const productCard = createProductCard(product);
        grid.appendChild(productCard);

        // Render addons if they exist
        if (product.addons && product.addons.length > 0) {
            product.addons.forEach(addon => {
                const addonCard = createProductCard(addon, true, product.title);
                grid.appendChild(addonCard);
            });
        }
    });
}

// Create product card element
function createProductCard(product, isAddon = false, parentProduct = null) {
    const card = document.createElement('div');
    card.className = `product-card ${isAddon ? 'product-addon' : ''}`;
    card.dataset.category = product.category || product.title;
    card.dataset.title = product.title.toLowerCase();
    card.dataset.description = product.description.toLowerCase();

    const statusClass = `status-${product.status.toLowerCase()}`;

    let usageHtml = '';
    if (product.usage) {
        usageHtml = `<div class="product-usage">${product.usage}</div>`;
    }

    let addonLabelHtml = '';
    if (isAddon) {
        if (product.dependency) {
            addonLabelHtml = `<div class="dependency-label">${product.dependency}</div>`;
        } else {
            addonLabelHtml = `<div class="addon-label">Add-on</div>`;
        }
    }

    card.innerHTML = `
        ${addonLabelHtml}
        <div class="product-header">
            <div class="product-title-section">
                <div class="product-title">${product.title}</div>
                <div class="product-subtitle">${product.subtitle}</div>
            </div>
            <div class="product-status ${statusClass}">${product.status}</div>
        </div>
        <div class="product-description">${product.description}</div>
        ${usageHtml}
    `;

    return card;
}

// Search functionality
function filterProducts(searchTerm) {
    const normalizedSearch = searchTerm.toLowerCase().trim();

    if (!normalizedSearch) {
        renderProducts(products);
        return;
    }

    const filteredProducts = products.filter(product => {
        const titleMatch = product.title.toLowerCase().includes(normalizedSearch);
        const descriptionMatch = product.description.toLowerCase().includes(normalizedSearch);
        const subtitleMatch = product.subtitle.toLowerCase().includes(normalizedSearch);

        let addonMatch = false;
        if (product.addons) {
            addonMatch = product.addons.some(addon =>
                addon.title.toLowerCase().includes(normalizedSearch) ||
                addon.description.toLowerCase().includes(normalizedSearch) ||
                addon.subtitle.toLowerCase().includes(normalizedSearch)
            );
        }

        return titleMatch || descriptionMatch || subtitleMatch || addonMatch;
    });

    renderProducts(filteredProducts);
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    // Render all products initially
    renderProducts();

    // Search input
    const searchInput = document.getElementById('searchInput');
    searchInput.addEventListener('input', (e) => {
        filterProducts(e.target.value);
    });

    // Back button
    const backButton = document.getElementById('backButton');
    backButton.addEventListener('click', () => {
        // Navigate back to main navigation
        // In a real app, this would use a router
        window.history.back();
    });

    // Refresh button
    const refreshBtn = document.querySelector('.refresh-btn');
    refreshBtn.addEventListener('click', () => {
        // Simulate refresh
        refreshBtn.style.opacity = '0.5';
        refreshBtn.disabled = true;

        setTimeout(() => {
            renderProducts();
            refreshBtn.style.opacity = '1';
            refreshBtn.disabled = false;
        }, 500);
    });

    // Filter buttons
    const filterButtons = document.querySelectorAll('.filter-btn');
    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const filter = btn.dataset.filter;
            if (filter === 'all') {
                renderProducts(products);
            } else {
                const filtered = products.filter(p => p.status === filter.toUpperCase());
                renderProducts(filtered);
            }
        });
    });

    // Product card click
    document.getElementById('productsGrid').addEventListener('click', (e) => {
        const card = e.target.closest('.product-card');
        if (card) {
            console.log('Product clicked:', card.dataset.category);
            // In a real app, this would navigate to product details
        }
    });

    // Navigation items
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            console.log('Navigation item clicked:', item.textContent.trim());
            // In a real app, this would navigate to the selected section
        });
    });
});

// Export for testing
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { products, renderProducts, filterProducts };
}
