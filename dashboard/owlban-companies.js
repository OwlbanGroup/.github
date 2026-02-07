/**
 * Owlban Group - Company Portfolio Display and Management
 * Frontend script for displaying all companies in the portfolio
 */

// Global variables for company data
let allCompanies = [];
let currentDivision = 'all';
let divisionRevenueChart = null;

// Initialize company portfolio display
async function initializeCompanyPortfolio() {
    try {
        await loadCompanyData();
        updatePortfolioOverview();
        displayCompanies('all');
        renderDivisionRevenueChart();
        setupDivisionTabs();
    } catch (error) {
        console.error('Error initializing company portfolio:', error);
    }
}

// Load company data from API
async function loadCompanyData() {
    try {
        const response = await fetch('/api/owlban/companies');
        const data = await response.json();
        allCompanies = data.companies || [];
        return data;
    } catch (error) {
        console.error('Error loading company data:', error);
        // Use fallback data if API fails
        return null;
    }
}

// Update portfolio overview metrics
function updatePortfolioOverview() {
    const totalCompanies = allCompanies.length;
    const totalEmployees = allCompanies.reduce((sum, c) => sum + (c.employees || 0), 0);
    const combinedRevenue = allCompanies.reduce((sum, c) => sum + (c.revenue || 0), 0);
    const apiEnabled = allCompanies.filter(c => c.apiIntegration).length;

    document.getElementById('totalCompanies').textContent = totalCompanies;
    document.getElementById('totalEmployees').textContent = formatNumber(totalEmployees);
    document.getElementById('combinedRevenue').textContent = formatCurrency(combinedRevenue);
    document.getElementById('apiEnabled').textContent = apiEnabled;
}

// Display companies in grid
function displayCompanies(division) {
    const grid = document.getElementById('companiesGrid');
    grid.innerHTML = '';

    const filteredCompanies = division === 'all'
        ? allCompanies
        : allCompanies.filter(c => c.division === division);

    filteredCompanies.forEach(company => {
        const card = createCompanyCard(company);
        grid.appendChild(card);
    });
}

// Create company card element
function createCompanyCard(company) {
    const card = document.createElement('div');
    card.className = 'company-card';

    const apiStatus = company.apiIntegration
        ? '<span class="api-badge active">API Enabled</span>'
        : '<span class="api-badge">No API</span>';

    const ticker = company.ticker
        ? `<div class="company-ticker">${company.ticker}</div>`
        : '';

    card.innerHTML = `
        <div class="company-header">
            <h4 class="company-name">${company.name}</h4>
            ${ticker}
        </div>
        <div class="company-type">${company.type}</div>
        <div class="company-division-label">${formatDivisionName(company.division)}</div>
        <div class="company-stats">
            <div class="stat">
                <span class="stat-label">Employees:</span>
                <span class="stat-value">${formatNumber(company.employees)}</span>
            </div>
            <div class="stat">
                <span class="stat-label">Revenue:</span>
                <span class="stat-value">${formatCurrency(company.revenue)}</span>
            </div>
            <div class="stat">
                <span class="stat-label">Founded:</span>
                <span class="stat-value">${company.founded || 'N/A'}</span>
            </div>
            <div class="stat">
                <span class="stat-label">HQ:</span>
                <span class="stat-value">${company.headquarters || 'N/A'}</span>
            </div>
        </div>
        ${apiStatus}
        <div class="company-description">${company.description}</div>
        ${company.website ? `<a href="${company.website}" target="_blank" class="company-link">Visit Website →</a>` : ''}
    `;

    // Add click handler for more details
    card.addEventListener('click', () => showCompanyDetails(company));

    return card;
}

// Show detailed company information in modal
function showCompanyDetails(company) {
    const modal = document.createElement('div');
    modal.className = 'company-modal';

    const products = company.products || company.services || [];
    const productsList = products.length > 0
        ? `<div class="company-products">
            <h4>Products & Services:</h4>
            <ul>${products.map(p => `<li>${p}</li>`).join('')}</ul>
           </div>`
        : '';

    modal.innerHTML = `
        <div class="modal-content">
            <span class="modal-close">&times;</span>
            <h2>${company.name}</h2>
            ${company.ticker ? `<div class="modal-ticker">Ticker: ${company.ticker}</div>` : ''}
            <div class="modal-section">
                <h3>Overview</h3>
                <p>${company.description}</p>
            </div>
            <div class="modal-section">
                <h3>Key Information</h3>
                <div class="modal-stats">
                    <div><strong>Type:</strong> ${company.type}</div>
                    <div><strong>Division:</strong> ${formatDivisionName(company.division)}</div>
                    <div><strong>Employees:</strong> ${formatNumber(company.employees)}</div>
                    <div><strong>Revenue:</strong> ${formatCurrency(company.revenue)}</div>
                    <div><strong>Founded:</strong> ${company.founded || 'N/A'}</div>
                    <div><strong>Headquarters:</strong> ${company.headquarters || 'N/A'}</div>
                    <div><strong>API Integration:</strong> ${company.apiIntegration ? 'Yes' : 'No'}</div>
                    <div><strong>Status:</strong> ${company.status || 'Active'}</div>
                </div>
            </div>
            ${productsList}
            ${company.website ? `<div class="modal-section"><a href="${company.website}" target="_blank" class="button">Visit Website →</a></div>` : ''}
        </div>
    `;

    document.body.appendChild(modal);

    // Close modal handlers
    modal.querySelector('.modal-close').addEventListener('click', () => {
        modal.remove();
    });

    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });
}

// Setup division tab handlers
function setupDivisionTabs() {
    const tabs = document.querySelectorAll('.division-tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            // Remove active class from all tabs
            tabs.forEach(t => t.classList.remove('active'));
            // Add active class to clicked tab
            tab.classList.add('active');
            // Display companies for selected division
            const division = tab.getAttribute('data-division');
            currentDivision = division;
            displayCompanies(division);
        });
    });
}

// Render division revenue chart
function renderDivisionRevenueChart() {
    const ctx = document.getElementById('divisionRevenueChart');
    if (!ctx) return;

    // Calculate revenue by division
    const divisionRevenue = {};
    allCompanies.forEach(company => {
        const division = company.division;
        if (!divisionRevenue[division]) {
            divisionRevenue[division] = 0;
        }
        divisionRevenue[division] += company.revenue || 0;
    });

    const labels = Object.keys(divisionRevenue).map(formatDivisionName);
    const data = Object.values(divisionRevenue);
    const colors = [
        '#3b82f6', '#10b981', '#f59e0b', '#ef4444',
        '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'
    ];

    if (divisionRevenueChart) {
        divisionRevenueChart.destroy();
    }

    divisionRevenueChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors,
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right'
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.parsed || 0;
                            return `${label}: ${formatCurrency(value)}`;
                        }
                    }
                }
            }
        }
    });
}

// Helper function to format division names
function formatDivisionName(division) {
    const names = {
        'financialServices': 'Financial Services',
        'technology': 'Technology',
        'consulting': 'Consulting',
        'aiInnovation': 'AI & Innovation',
        'automotive': 'Automotive',
        'ecommerce': 'E-Commerce',
        'cybersecurity': 'Cybersecurity'
    };
    return names[division] || division;
}

// Helper function to format numbers
function formatNumber(num) {
    if (!num) return '0';
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    return num.toLocaleString();
}

// Helper function to format currency
function formatCurrency(amount) {
    if (!amount) return '$0';
    if (amount >= 1000000000) {
        return '$' + (amount / 1000000000).toFixed(1) + 'B';
    } else if (amount >= 1000000) {
        return '$' + (amount / 1000000).toFixed(1) + 'M';
    } else if (amount >= 1000) {
        return '$' + (amount / 1000).toFixed(1) + 'K';
    }
    return '$' + amount.toLocaleString();
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeCompanyPortfolio);
} else {
    initializeCompanyPortfolio();
}
