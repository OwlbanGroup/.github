/**
 * Business Management Dashboard JavaScript
 * Frontend for BLACKBOX AI Complete Business Platform
 */

let currentBusinessId = null;
let authToken = localStorage.getItem('authToken');

// Tab switching
function switchTab(tabName) {
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });

    // Remove active class from all nav tabs
    document.querySelectorAll('.nav-tab').forEach(btn => {
        btn.classList.remove('active');
    });

    // Show selected tab
    document.getElementById(tabName).classList.add('active');

    // Add active class to clicked button
    event.target.classList.add('active');

    // Load tab content
    loadTabContent(tabName);
}

function loadTabContent(tabName) {
    switch(tabName) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'banking':
            loadBanking();
            break;
        case 'funding':
            loadFundingApplications();
            break;
        case 'invoicing':
            loadInvoices();
            break;
        case 'compliance':
            loadCompliance();
            break;
        case 'analytics':
            loadAnalytics();
            break;
        case 'legal':
            loadLegalDocs();
            break;
    }
}

// API Helper
async function apiCall(endpoint, method = 'GET', data = null) {
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json'
        }
    };

    if (authToken) {
        options.headers['Authorization'] = `Bearer ${authToken}`;
    }

    if (data) {
        options.body = JSON.stringify(data);
    }

    const response = await fetch(endpoint, options);
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Request failed');
    }
    return await response.json();
}

// Load Dashboard
async function loadDashboard() {
    const container = document.getElementById('dashboardContent');

    try {
        if (!currentBusinessId) {
            // Try to get businesses
            const businesses = await apiCall('/api/business/entities');
            if (businesses && businesses.length > 0) {
                currentBusinessId = businesses[0]._id;
            } else {
                container.innerHTML = `
                    <div class="alert alert-warning">
                        <h3>Welcome to BLACKBOX AI Business Platform!</h3>
                        <p>Get started by registering your business in the "Register Business" tab.</p>
                    </div>
                `;
                return;
            }
        }

        const dashboard = await apiCall(`/api/business/${currentBusinessId}/dashboard`);

        container.innerHTML = `
            <div class="dashboard-grid">
                <div class="metric-card">
                    <h3>Business Status</h3>
                    <div class="metric-value">
                        <span class="status-badge status-${dashboard.business.status}">
                            ${dashboard.business.status.toUpperCase()}
                        </span>
                    </div>
                    <div class="metric-subtitle">${dashboard.business.businessName}</div>
                </div>

                <div class="metric-card">
                    <h3>Total Bank Balance</h3>
                    <div class="metric-value">$${dashboard.financials.totalBankBalance.toFixed(2)}</div>
                    <div class="metric-subtitle">${dashboard.financials.accounts} accounts</div>
                </div>

                <div class="metric-card">
                    <h3>Outstanding Invoices</h3>
                    <div class="metric-value">${dashboard.financials.outstandingInvoices}</div>
                    <div class="metric-subtitle">Awaiting payment</div>
                </div>

                <div class="metric-card">
                    <h3>Overdue Compliance</h3>
                    <div class="metric-value ${dashboard.compliance.overdueCount > 0 ? 'text-danger' : ''}">
                        ${dashboard.compliance.overdueCount}
                    </div>
                    <div class="metric-subtitle">${dashboard.compliance.upcoming.length} upcoming</div>
                </div>
            </div>

            <div class="grid-2">
                <div class="table-container">
                    <h3>Recent Invoices</h3>
                    <table>
                        <thead>
                            <tr>
                                <th>Invoice #</th>
                                <th>Client</th>
                                <th>Amount</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${dashboard.financials.recentInvoices.map(inv => `
                                <tr>
                                    <td>${inv.invoiceNumber}</td>
                                    <td>${inv.clientName}</td>
                                    <td>$${inv.total.toFixed(2)}</td>
                                    <td><span class="status-badge status-${inv.status}">${inv.status}</span></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>

                <div class="table-container">
                    <h3>Upcoming Compliance</h3>
                    <table>
                        <thead>
                            <tr>
                                <th>Item</th>
                                <th>Due Date</th>
                                <th>Priority</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${dashboard.compliance.upcoming.map(c => `
                                <tr>
                                    <td>${c.title}</td>
                                    <td>${new Date(c.dueDate).toLocaleDateString()}</td>
                                    <td><span class="status-badge status-${c.priority}">${c.priority}</span></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="table-container" style="margin-top: 20px;">
                <h3>Funding Applications</h3>
                <div class="metric-subtitle">Total Requested: $${dashboard.funding.totalRequested.toFixed(2)} | Total Approved: $${dashboard.funding.totalApproved.toFixed(2)}</div>
            </div>
        `;
    } catch (error) {
        container.innerHTML = `
            <div class="alert alert-danger">
                Error loading dashboard: ${error.message}
            </div>
        `;
    }
}

// Register Business Form
document.getElementById('registerBusinessForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData.entries());

    const resultDiv = document.getElementById('registerResult');
    resultDiv.innerHTML = '<div class="loading">Registering business...</div>';

    try {
        const result = await apiCall('/api/business/register', 'POST', data);
        currentBusinessId = result._id;

        resultDiv.innerHTML = `
            <div class="alert alert-success">
                <h3>Business Registered Successfully!</h3>
                <p><strong>Business ID:</strong> ${result._id}</p>
                <p><strong>Status:</strong> ${result.status}</p>
                <p>Your business "${result.businessName}" has been registered. Compliance requirements have been automatically generated.</p>
                <button class="btn" onclick="switchTab('dashboard')">Go to Dashboard</button>
            </div>
        `;
        e.target.reset();
    } catch (error) {
        resultDiv.innerHTML = `
            <div class="alert alert-danger">
                Error: ${error.message}
            </div>
        `;
    }
});

// Load Banking
async function loadBanking() {
    const container = document.getElementById('bankingContent');

    try {
        if (!currentBusinessId) {
            container.innerHTML = '<div class="alert alert-warning">Please register a business first.</div>';
            return;
        }

        const accounts = await apiCall(`/api/business/${currentBusinessId}/banking/accounts`);

        container.innerHTML = `
            <div class="dashboard-grid">
                ${accounts.map(acc => `
                    <div class="metric-card">
                        <h3>${acc.accountType.toUpperCase()}</h3>
                        <div class="metric-value">$${acc.balance.toFixed(2)}</div>
                        <div class="metric-subtitle">
                            ${acc.bankName}<br>
                            Account: ****${acc.accountNumber.slice(-4)}<br>
                            Status: <span class="status-badge status-${acc.status}">${acc.status}</span>
                        </div>
                    </div>
                `).join('')}
            </div>

            <div class="form-section">
                <h2>Open New Business Account</h2>
                <form id="createBankAccountForm">
                    <div class="grid-2">
                        <div class="form-group">
                            <label>Account Type *</label>
                            <select name="accountType" required>
                                <option value="">Select...</option>
                                <option value="checking">Checking</option>
                                <option value="savings">Savings</option>
                                <option value="merchant">Merchant Account</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Bank Name *</label>
                            <input type="text" name="bankName" required placeholder="e.g., BLACKBOX Bank">
                        </div>
                    </div>
                    <button type="submit" class="btn">Open Account</button>
                </form>
                <div id="bankAccountResult"></div>
            </div>
        `;

        // Add form handler
        document.getElementById('createBankAccountForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            const data = Object.fromEntries(formData.entries());
            const resultDiv = document.getElementById('bankAccountResult');

            try {
                const result = await apiCall(`/api/business/${currentBusinessId}/banking/accounts`, 'POST', data);
                resultDiv.innerHTML = `
                    <div class="alert alert-success">
                        Account created successfully! Account Number: ${result.accountNumber}
                    </div>
                `;
                e.target.reset();
                setTimeout(() => loadBanking(), 2000);
            } catch (error) {
                resultDiv.innerHTML = `<div class="alert alert-danger">Error: ${error.message}</div>`;
            }
        });
    } catch (error) {
        container.innerHTML = `<div class="alert alert-danger">Error: ${error.message}</div>`;
    }
}

// Funding Application Form
document.getElementById('fundingApplicationForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentBusinessId) {
        alert('Please register a business first');
        return;
    }

    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData.entries());
    data.amountRequested = parseFloat(data.amountRequested);

    const resultDiv = document.getElementById('fundingResult');
    resultDiv.innerHTML = '<div class="loading">Submitting application...</div>';

    try {
        const result = await apiCall(`/api/business/${currentBusinessId}/funding/apply`, 'POST', data);

        resultDiv.innerHTML = `
            <div class="alert alert-success">
                <h3>Funding Application Submitted!</h3>
                <p><strong>Application ID:</strong> ${result._id}</p>
                <p><strong>Amount:</strong> $${result.amountRequested.toFixed(2)}</p>
                <p><strong>Status:</strong> ${result.status}</p>
                ${result.aiRecommendation ? `
                    <div style="margin-top: 15px; padding: 15px; background: #f8f9fa; border-radius: 5px;">
                        <h4>AI Analysis</h4>
                        <p><strong>Score:</strong> ${result.aiRecommendation.score}/100</p>
                        <p><strong>Recommendation:</strong> ${result.aiRecommendation.recommendation}</p>
                        <p><strong>Factors:</strong></p>
                        <ul>
                            ${result.aiRecommendation.factors.map(f => `<li>${f}</li>`).join('')}
                        </ul>
                    </div>
                ` : ''}
            </div>
        `;
        e.target.reset();
        loadFundingApplications();
    } catch (error) {
        resultDiv.innerHTML = `<div class="alert alert-danger">Error: ${error.message}</div>`;
    }
});

// Load Funding Applications
async function loadFundingApplications() {
    if (!currentBusinessId) return;

    try {
        const applications = await apiCall(`/api/business/${currentBusinessId}/funding/applications`);
        const container = document.getElementById('fundingApplicationsList');

        container.innerHTML = `
            <div class="table-container">
                <h3>Your Funding Applications</h3>
                <table>
                    <thead>
                        <tr>
                            <th>Type</th>
                            <th>Amount Requested</th>
                            <th>Status</th>
                            <th>Applied Date</th>
                            <th>AI Score</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${applications.map(app => `
                            <tr>
                                <td>${app.fundingType}</td>
                                <td>$${app.amountRequested.toFixed(2)}</td>
                                <td><span class="status-badge status-${app.status}">${app.status}</span></td>
                                <td>${new Date(app.applicationDate).toLocaleDateString()}</td>
                                <td>${app.aiRecommendation ? app.aiRecommendation.score : 'N/A'}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    } catch (error) {
        console.error('Error loading funding applications:', error);
    }
}

// Create Invoice Form
document.getElementById('createInvoiceForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentBusinessId) {
        alert('Please register a business first');
        return;
    }

    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData.entries());
    data.subtotal = parseFloat(data.subtotal);
    data.tax = parseFloat(data.tax);
    data.total = data.subtotal + data.tax;

    const resultDiv = document.getElementById('invoiceResult');
    resultDiv.innerHTML = '<div class="loading">Creating invoice...</div>';

    try {
        const result = await apiCall(`/api/business/${currentBusinessId}/invoicing/create`, 'POST', data);

        resultDiv.innerHTML = `
            <div class="alert alert-success">
                <h3>Invoice Created!</h3>
                <p><strong>Invoice Number:</strong> ${result.invoiceNumber}</p>
                <p><strong>Total:</strong> $${result.total.toFixed(2)}</p>
                <p><strong>Due Date:</strong> ${new Date(result.dueDate).toLocaleDateString()}</p>
            </div>
        `;
        e.target.reset();
        loadInvoices();
    } catch (error) {
        resultDiv.innerHTML = `<div class="alert alert-danger">Error: ${error.message}</div>`;
    }
});

// Load Invoices
async function loadInvoices() {
    if (!currentBusinessId) return;

    try {
        const invoices = await apiCall(`/api/business/${currentBusinessId}/invoicing/list`);
        const container = document.getElementById('invoicesList');

        container.innerHTML = `
            <div class="table-container">
                <h3>Your Invoices</h3>
                <table>
                    <thead>
                        <tr>
                            <th>Invoice #</th>
                            <th>Client</th>
                            <th>Amount</th>
                            <th>Due Date</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${invoices.map(inv => `
                            <tr>
                                <td>${inv.invoiceNumber}</td>
                                <td>${inv.clientName}</td>
                                <td>$${inv.total.toFixed(2)}</td>
                                <td>${new Date(inv.dueDate).toLocaleDateString()}</td>
                                <td><span class="status-badge status-${inv.status}">${inv.status}</span></td>
                                <td>
                                    ${inv.status === 'draft' ? `<button class="btn btn-secondary" onclick="sendInvoice('${inv._id}')">Send</button>` : ''}
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    } catch (error) {
        console.error('Error loading invoices:', error);
    }
}

// Send Invoice
async function sendInvoice(invoiceId) {
    try {
        await apiCall(`/api/business/${currentBusinessId}/invoicing/${invoiceId}/send`, 'POST');
        alert('Invoice sent successfully!');
        loadInvoices();
    } catch (error) {
        alert('Error sending invoice: ' + error.message);
    }
}

// Generate Legal Document Form
document.getElementById('generateLegalDocForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentBusinessId) {
        alert('Please register a business first');
        return;
    }

    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData.entries());

    const resultDiv = document.getElementById('legalResult');
    resultDiv.innerHTML = '<div class="loading">Generating document...</div>';

    try {
        const result = await apiCall(`/api/business/${currentBusinessId}/legal/generate`, 'POST', data);

        resultDiv.innerHTML = `
            <div class="alert alert-success">
                <h3>Document Generated!</h3>
                <p><strong>Title:</strong> ${result.title}</p>
                <p><strong>Type:</strong> ${result.documentType}</p>
                <div style="margin-top: 15px; padding: 15px; background: #f8f9fa; border-radius: 5px; max-height: 400px; overflow-y: auto;">
                    <h4>Document Preview:</h4>
                    <pre style="white-space: pre-wrap;">${result.content}</pre>
                </div>
            </div>
        `;
        e.target.reset();
        loadLegalDocs();
    } catch (error) {
        resultDiv.innerHTML = `<div class="alert alert-danger">Error: ${error.message}</div>`;
    }
});

// Load Legal Documents
async function loadLegalDocs() {
    if (!currentBusinessId) return;

    try {
        const docs = await apiCall(`/api/business/${currentBusinessId}/legal/documents`);
        const container = document.getElementById('legalDocsList');

        container.innerHTML = `
            <div class="table-container">
                <h3>Your Legal Documents</h3>
                <table>
                    <thead>
                        <tr>
                            <th>Title</th>
                            <th>Type</th>
                            <th>Status</th>
                            <th>Created</th>
                            <th>AI Generated</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${docs.map(doc => `
                            <tr>
                                <td>${doc.title}</td>
                                <td>${doc.documentType}</td>
                                <td><span class="status-badge status-${doc.status}">${doc.status}</span></td>
                                <td>${new Date(doc.createdDate).toLocaleDateString()}</td>
                                <td>${doc.aiGenerated ? '✅ Yes' : '❌ No'}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    } catch (error) {
        console.error('Error loading legal documents:', error);
    }
}

// Load Compliance
async function loadCompliance() {
    const container = document.getElementById('complianceContent');

    try {
        if (!currentBusinessId) {
            container.innerHTML = '<div class="alert alert-warning">Please register a business first.</div>';
            return;
        }

        const compliance = await apiCall(`/api/business/${currentBusinessId}/compliance/report`);

        container.innerHTML = `
            <div class="dashboard-grid">
                <div class="metric-card">
                    <h3>Compliance Score</h3>
                    <div class="metric-value">${compliance.summary.complianceRate}%</div>
                    <div class="metric-subtitle">${compliance.summary.completed}/${compliance.summary.total} completed</div>
                </div>
                <div class="metric-card">
                    <h3>Pending Items</h3>
                    <div class="metric-value">${compliance.summary.pending}</div>
                    <div class="metric-subtitle">In Progress: ${compliance.summary.inProgress}</div>
                </div>
                <div class="metric-card">
                    <h3>Overdue Items</h3>
                    <div class="metric-value ${compliance.summary.overdue > 0 ? 'text-danger' : ''}">${compliance.summary.overdue}</div>
                    <div class="metric-subtitle">${compliance.summary.overdue > 0 ? 'Action Required!' : 'All current'}</div>
                </div>
            </div>

            ${compliance.summary.overdue > 0 ? `
                <div class="alert alert-danger">
                    <strong>Warning:</strong> You have ${compliance.summary.overdue} overdue compliance items. Please address these immediately to avoid penalties.
                </div>
            ` : ''}
        `;

        const upcoming = await apiCall(`/api/business/${currentBusinessId}/compliance/upcoming`);

        if (upcoming.length > 0) {
            container.innerHTML += `
                <div class="table-container">
                    <h3>Upcoming Compliance Deadlines</h3>
                    <table>
                        <thead>
                            <tr>
                                <th>Item</th>
                                <th>Type</th>
                                <th>Due Date</th>
                                <th>Priority</th>
                                <th>Jurisdiction</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${upcoming.map(item => `
                                <tr>
                                    <td>${item.title}</td>
                                    <td>${item.complianceType}</td>
                                    <td>${new Date(item.dueDate).toLocaleDateString()}</td>
                                    <td><span class="status-badge status-${item.priority}">${item.priority}</span></td>
                                    <td>${item.jurisdiction}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        }
    } catch (error) {
        container.innerHTML = `<div class="alert alert-danger">Error: ${error.message}</div>`;
    }
}

// Load Analytics
async function loadAnalytics() {
    const container = document.getElementById('analyticsContent');

    try {
        if (!currentBusinessId) {
            container.innerHTML = '<div class="alert alert-warning">Please register a business first.</div>';
            return;
        }

        const analytics = await apiCall(`/api/business/${currentBusinessId}/analytics/metrics`);
        const summary = await apiCall(`/api/business/${currentBusinessId}/analytics/summary`);

        container.innerHTML = `
            <div class="form-section">
                <h2>Business Health Score</h2>
                <div class="metric-value" style="font-size: 3em; text-align: center; color: ${analytics.predictions.healthScore.score >= 70 ? '#38ef7d' : analytics.predictions.healthScore.score >= 50 ? '#f5576c' : '#dc3545'}">
                    ${analytics.predictions.healthScore.score}/100
                </div>
                <div class="metric-subtitle" style="text-align: center; font-size: 1.5em; margin-bottom: 20px;">
                    ${analytics.predictions.healthScore.rating}
                </div>
                <p style="font-size: 1.1em; line-height: 1.6; padding: 20px; background: #f8f9fa; border-radius: 5px;">
                    ${summary.executiveSummary}
                </p>
            </div>

            <div class="dashboard-grid">
                <div class="metric-card">
                    <h3>Revenue (30 days)</h3>
                    <div class="metric-value">$${analytics.financials.revenue.total.toFixed(2)}</div>
                    <div class="metric-subtitle">Growth: ${analytics.financials.revenue.growth}%</div>
                </div>
                <div class="metric-card">
                    <h3>Profit Margin</h3>
                    <div class="metric-value">${analytics.financials.profitMargin}%</div>
                    <div class="metric-subtitle">Last 30 days</div>
                </div>
                <div class="metric-card">
                    <h3>Cash Runway</h3>
                    <div class="metric-value">${analytics.financials.cashFlow.runway}</div>
                    <div class="metric-subtitle">${typeof analytics.financials.cashFlow.runway === 'number' ? 'months' : ''}</div>
                </div>
                <div class="metric-card">
                    <h3>Collection Rate</h3>
                    <div class="metric-value">${analytics.invoices.collectionRate}%</div>
                    <div class="metric-subtitle">Invoice collection</div>
                </div>
            </div>

            <div class="form-section">
                <h2>Revenue Forecast</h2>
                <div class="grid-2">
                    <div class="metric-card">
                        <h3>Next Month Prediction</h3>
                        <div class="metric-value">$${analytics.predictions.revenueForecast.nextMonth.toFixed(2)}</div>
                        <div class="metric-subtitle">Trend: ${analytics.predictions.revenueForecast.trend}</div>
                    </div>
                    <div class="metric-card">
                        <h3>Next 3 Months Prediction</h3>
                        <div class="metric-value">$${analytics.predictions.revenueForecast.next3Months.toFixed(2)}</div>
                        <div class="metric-subtitle">Confidence: ${analytics.predictions.revenueForecast.confidence}</div>
                    </div>
                </div>
            </div>

            <div class="recommendations-list">
                <h2>AI-Powered Recommendations</h2>
                ${analytics.predictions.recommendations.map(rec => `
                    <div class="recommendation-item">
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <h4>${rec.title}</h4>
                            <span class="status-badge status-${rec.priority}">${rec.priority}</span>
                        </div>
                        <p><strong>Category:</strong> ${rec.category}</p>
                        <p>${rec.description}</p>
                        <p><strong>Action Items:</strong></p>
                        <ul>
                            ${rec.actionItems.map(item => `<li>${item}</li>`).join('')}
                        </ul>
                    </div>
                `).join('')}
            </div>
        `;
    } catch (error) {
        container.innerHTML = `<div class="alert alert-danger">Error: ${error.message}</div>`;
    }
}

// Initialize
window.addEventListener('DOMContentLoaded', () => {
    loadDashboard();
});
