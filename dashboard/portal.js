// Portal JavaScript
const authToken = localStorage.getItem('authToken');
let currentSection = 'dashboard';

// API helper
async function apiCall(endpoint, method = 'GET', body = null) {
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
        }
    };

    if (body) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(`/api${endpoint}`, options);
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || 'API request failed');
    }

    return data;
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    loadDashboardData();
});

function initNavigation() {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => {
            const section = item.dataset.section;
            navigateToSection(section);
        });
    });
}

function navigateToSection(section) {
    // Update nav
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.section === section);
    });

    // Update sections
    document.querySelectorAll('.section').forEach(sec => {
        sec.classList.remove('active');
    });

    document.getElementById(section).classList.add('active');

    // Update title
    const titles = {
        dashboard: 'Dashboard',
        credits: 'Buy IO Credits',
        billing: 'Usage & Billing',
        support: 'Support Portal',
        workflows: 'Workflows',
        models: 'Models',
        docs: 'Documentation'
    };

    document.getElementById('pageTitle').textContent = titles[section] || section;
    currentSection = section;

    // Load section content
    loadSectionContent(section);
}

async function loadDashboardData() {
    try {
        const [billing, workflows, tickets] = await Promise.all([
            apiCall('/billing/overview').catch(() => ({ credits: { balance: 0 }, currentMonth: { credits: 0 } })),
            apiCall('/workflows?limit=100').catch(() => ({ workflows: [] })),
            apiCall('/support/tickets?status=open').catch(() => ({ tickets: [] }))
        ]);

        document.getElementById('creditBalance').textContent = billing.credits.balance.toLocaleString();
        document.getElementById('monthUsage').textContent = billing.currentMonth.credits.toLocaleString();
        document.getElementById('activeWorkflows').textContent = workflows.workflows.filter(w => w.status === 'active').length;
        document.getElementById('openTickets').textContent = tickets.tickets.length;
    } catch (error) {
        console.error('Failed to load dashboard:', error);
    }
}

async function loadSectionContent(section) {
    const container = document.getElementById(section);

    switch (section) {
        case 'credits':
            await loadCreditsSection(container);
            break;
        case 'billing':
            await loadBillingSection(container);
            break;
        case 'support':
            await loadSupportSection(container);
            break;
        case 'workflows':
            await loadWorkflowsSection(container);
            break;
        case 'models':
            loadModelsSection(container);
            break;
        case 'docs':
            loadDocsSection(container);
            break;
    }
}

async function loadCreditsSection(container) {
    try {
        const [balance, packages] = await Promise.all([
            apiCall('/credits/balance'),
            apiCall('/credits/packages')
        ]);

        container.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <h2 class="card-title">Current Balance</h2>
                </div>
                <div class="stat-value" style="color: #4a9eff;">${balance.balance.toLocaleString()} Credits</div>
                <p style="color: #888; margin-top: 10px;">Total purchased: ${balance.totalPurchased.toLocaleString()} | Total used: ${balance.totalUsed.toLocaleString()}</p>
            </div>

            <div class="card">
                <div class="card-header">
                    <h2 class="card-title">Purchase Credits</h2>
                </div>
                <div class="package-grid">
                    ${packages.packages.map(pkg => `
                        <div class="package-card" onclick="purchasePackage('${pkg._id}')">
                            <div class="package-name">${pkg.name}</div>
                            <div class="package-credits">${pkg.credits.toLocaleString()}</div>
                            <div class="package-price">$${pkg.price.toFixed(2)}</div>
                            <button class="btn btn-primary">Purchase</button>
                        </div>
                    `).join('')}
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <h2 class="card-title">Transaction History</h2>
                </div>
                <div id="transactionHistory">Loading...</div>
            </div>
        `;

        loadTransactionHistory();
    } catch (error) {
        container.innerHTML = `<div class="card"><p style="color: #dc3545;">Failed to load credits: ${error.message}</p></div>`;
    }
}

async function loadTransactionHistory() {
    try {
        const result = await apiCall('/credits/transactions?limit=10');
        const container = document.getElementById('transactionHistory');

        if (result.transactions.length === 0) {
            container.innerHTML = '<p style="color: #888;">No transactions yet</p>';
            return;
        }

        container.innerHTML = `
            <table class="table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Description</th>
                        <th>Amount</th>
                        <th>Balance</th>
                    </tr>
                </thead>
                <tbody>
                    ${result.transactions.map(tx => `
                        <tr>
                            <td>${new Date(tx.createdAt).toLocaleDateString()}</td>
                            <td><span class="badge badge-info">${tx.type}</span></td>
                            <td>${tx.description}</td>
                            <td style="color: ${tx.amount > 0 ? '#28a745' : '#dc3545'};">
                                ${tx.amount > 0 ? '+' : ''}${tx.amount.toLocaleString()}
                            </td>
                            <td>${tx.balanceAfter.toLocaleString()}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    } catch (error) {
        console.error('Failed to load transactions:', error);
    }
}

async function purchasePackage(packageId) {
    if (!confirm('Proceed with purchase?')) return;

    try {
        const result = await apiCall('/credits/purchase', 'POST', { packageId });
        alert('Credits purchased successfully!');
        navigateToSection('credits'); // Reload
    } catch (error) {
        alert('Purchase failed: ' + error.message);
    }
}

async function loadBillingSection(container) {
    try {
        const [overview, invoices, usage] = await Promise.all([
            apiCall('/billing/overview'),
            apiCall('/billing/invoices?limit=10'),
            apiCall('/billing/usage/summary')
        ]);

        container.innerHTML = `
            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-label">Credit Balance</div>
                    <div class="stat-value">${overview.credits.balance.toLocaleString()}</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">This Month Usage</div>
                    <div class="stat-value">${overview.currentMonth.credits.toLocaleString()}</div>
                    <div class="stat-change">${overview.currentMonth.requests.toLocaleString()} requests</div>
                </div>
                <div class="stat-card">
                    <div class="stat-label">Pending Amount</div>
                    <div class="stat-value">$${overview.invoices.pendingAmount.toFixed(2)}</div>
                    <div class="stat-change">${overview.invoices.pendingCount} invoices</div>
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <h2 class="card-title">Usage by Service</h2>
                </div>
                <table class="table">
                    <thead>
                        <tr>
                            <th>Service</th>
                            <th>Credits Used</th>
                            <th>Requests</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${usage.summary.map(s => `
                            <tr>
                                <td>${s._id}</td>
                                <td>${s.totalCredits.toLocaleString()}</td>
                                <td>${s.count.toLocaleString()}</td>
                            </tr>
                        `).join('') || '<tr><td colspan="3" style="text-align: center; color: #888;">No usage data</td></tr>'}
                    </tbody>
                </table>
            </div>

            <div class="card">
                <div class="card-header">
                    <h2 class="card-title">Recent Invoices</h2>
                </div>
                <table class="table">
                    <thead>
                        <tr>
                            <th>Invoice #</th>
                            <th>Period</th>
                            <th>Amount</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${invoices.invoices.map(inv => `
                            <tr>
                                <td>${inv.invoiceNumber}</td>
                                <td>${new Date(inv.period.start).toLocaleDateString()} - ${new Date(inv.period.end).toLocaleDateString()}</td>
                                <td>$${inv.total.toFixed(2)}</td>
                                <td><span class="badge badge-${inv.status === 'paid' ? 'success' : 'warning'}">${inv.status}</span></td>
                                <td>
                                    ${inv.status !== 'paid' ? `<button class="btn btn-primary" onclick="payInvoice('${inv._id}')">Pay</button>` : ''}
                                </td>
                            </tr>
                        `).join('') || '<tr><td colspan="5" style="text-align: center; color: #888;">No invoices</td></tr>'}
                    </tbody>
                </table>
            </div>
        `;
    } catch (error) {
        container.innerHTML = `<div class="card"><p style="color: #dc3545;">Failed to load billing: ${error.message}</p></div>`;
    }
}

async function payInvoice(invoiceId) {
    if (!confirm('Proceed with payment?')) return;

    try {
        await apiCall(`/billing/invoices/${invoiceId}/pay`, 'POST', {});
        alert('Payment successful!');
        navigateToSection('billing');
    } catch (error) {
        alert('Payment failed: ' + error.message);
    }
}

async function loadSupportSection(container) {
    try {
        const result = await apiCall('/support/tickets');

        container.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <h2 class="card-title">Support Tickets</h2>
                    <button class="btn btn-primary" onclick="showNewTicketModal()">New Ticket</button>
                </div>
                <table class="table">
                    <thead>
                        <tr>
                            <th>Ticket #</th>
                            <th>Subject</th>
                            <th>Category</th>
                            <th>Priority</th>
                            <th>Status</th>
                            <th>Created</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${result.tickets.map(ticket => `
                            <tr style="cursor: pointer;" onclick="viewTicket('${ticket._id}')">
                                <td>${ticket.ticketNumber}</td>
                                <td>${ticket.subject}</td>
                                <td><span class="badge badge-info">${ticket.category}</span></td>
                                <td><span class="badge badge-${ticket.priority === 'urgent' ? 'danger' : ticket.priority === 'high' ? 'warning' : 'info'}">${ticket.priority}</span></td>
                                <td><span class="badge badge-${ticket.status === 'resolved' ? 'success' : 'warning'}">${ticket.status}</span></td>
                                <td>${new Date(ticket.createdAt).toLocaleDateString()}</td>
                            </tr>
                        `).join('') || '<tr><td colspan="6" style="text-align: center; color: #888;">No tickets</td></tr>'}
                    </tbody>
                </table>
            </div>
        `;
    } catch (error) {
        container.innerHTML = `<div class="card"><p style="color: #dc3545;">Failed to load support tickets: ${error.message}</p></div>`;
    }
}

function showNewTicketModal() {
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h2 class="modal-title">New Support Ticket</h2>
                <button class="modal-close" onclick="this.closest('.modal').remove()">&times;</button>
            </div>
            <form id="newTicketForm">
                <div class="form-group">
                    <label class="form-label">Subject</label>
                    <input type="text" class="form-input" name="subject" required />
                </div>
                <div class="form-group">
                    <label class="form-label">Category</label>
                    <select class="form-select" name="category" required>
                        <option value="technical">Technical</option>
                        <option value="billing">Billing</option>
                        <option value="account">Account</option>
                        <option value="credits">Credits</option>
                        <option value="api">API</option>
                        <option value="other">Other</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Priority</label>
                    <select class="form-select" name="priority">
                        <option value="low">Low</option>
                        <option value="medium" selected>Medium</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">Description</label>
                    <textarea class="form-textarea" name="description" required></textarea>
                </div>
                <button type="submit" class="btn btn-primary">Submit Ticket</button>
            </form>
        </div>
    `;

    document.body.appendChild(modal);

    document.getElementById('newTicketForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);
        const data = Object.fromEntries(formData);

        try {
            await apiCall('/support/tickets', 'POST', data);
            modal.remove();
            alert('Ticket created successfully!');
            navigateToSection('support');
        } catch (error) {
            alert('Failed to create ticket: ' + error.message);
        }
    });
}

async function loadWorkflowsSection(container) {
    try {
        const result = await apiCall('/workflows');

        container.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <h2 class="card-title">My Workflows</h2>
                    <button class="btn btn-primary" onclick="window.location.href='/workflow-editor.html'">+ New Workflow</button>
                </div>
                <table class="table">
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Category</th>
                            <th>Status</th>
                            <th>Last Run</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${result.workflows.map(wf => `
                            <tr>
                                <td>${wf.name}</td>
                                <td><span class="badge badge-info">${wf.category}</span></td>
                                <td><span class="badge badge-${wf.status === 'active' ? 'success' : 'warning'}">${wf.status}</span></td>
                                <td>${wf.lastRunAt ? new Date(wf.lastRunAt).toLocaleDateString() : 'Never'}</td>
                                <td>
                                    <button class="btn btn-secondary" onclick="window.location.href='/workflow-editor.html?id=${wf._id}'">Edit</button>
                                </td>
                            </tr>
                        `).join('') || '<tr><td colspan="5" style="text-align: center; color: #888;">No workflows yet</td></tr>'}
                    </tbody>
                </table>
            </div>
        `;
    } catch (error) {
        container.innerHTML = `<div class="card"><p style="color: #dc3545;">Failed to load workflows: ${error.message}</p></div>`;
    }
}

function loadModelsSection(container) {
    container.innerHTML = `
        <div class="card">
            <h2 class="card-title">Available AI Models</h2>
            <p style="color: #888; margin-top: 15px;">Access to multiple AI models including OpenAI GPT-4, Google Vertex AI, Azure OpenAI, and more.</p>
            <div style="margin-top: 20px;">
                <button class="btn btn-primary" onclick="window.location.href='/'">Go to AI Dashboard</button>
            </div>
        </div>
    `;
}

function loadDocsSection(container) {
    container.innerHTML = `
        <div class="card">
            <h2 class="card-title">Documentation</h2>
            <p style="color: #888; margin-top: 15px;">Comprehensive documentation for using the AI Chevron platform.</p>
            <div style="margin-top: 20px;">
                <a href="/API.md" class="btn btn-primary" target="_blank">API Documentation</a>
            </div>
        </div>
    `;
}
