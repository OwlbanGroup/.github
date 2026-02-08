/**
 * Banking & Financial Control Dashboard - Frontend JavaScript
 * Handles real-time data updates, visualization, and user interactions
 */

// Global state
let authToken = localStorage.getItem('authToken') || null;
let currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
let socket = null;
let dashboardData = {};
let charts = {};

// Initialize dashboard
document.addEventListener('DOMContentLoaded', () => {
    initializeAuth();
    initializeSocket();
    initializeNavigation();
    initializeModals();
    initializeCharts();
    loadDashboardData();

    // Start real-time updates
    setInterval(updateLiveData, 10000); // Update every 10 seconds
});

// Authentication
function initializeAuth() {
    const userName = document.getElementById('userName');
    const logoutBtn = document.getElementById('logoutBtn');

    if (!authToken) {
        // Redirect to login or show login modal
        console.log('No auth token found');
        userName.textContent = 'Guest User';
    } else {
        userName.textContent = currentUser?.username || 'User';
    }

    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('authToken');
        localStorage.removeItem('currentUser');
        window.location.reload();
    });
}

// WebSocket Connection
function initializeSocket() {
    socket = io();

    socket.on('connect', () => {
        console.log('Connected to server');
        updateLiveIndicator(true);
    });

    socket.on('disconnect', () => {
        console.log('Disconnected from server');
        updateLiveIndicator(false);
    });

    socket.on('financial-update', (data) => {
        updateFinancialData(data);
    });

    socket.on('portfolio-update', (data) => {
        updatePortfolioData(data);
    });

    socket.on('alert-triggered', (alert) => {
        showNotification(alert.message, 'warning');
    });
}

function updateLiveIndicator(isLive) {
    const statusDot = document.querySelector('.status-dot');
    statusDot.classList.toggle('active', isLive);
}

// Navigation
function initializeNavigation() {
    const navButtons = document.querySelectorAll('.nav-btn');
    const sections = document.querySelectorAll('.dashboard-section');

    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetSection = btn.dataset.section;

            // Update active nav button
            navButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            // Update active section
            sections.forEach(s => s.classList.remove('active'));
            document.getElementById(targetSection).classList.add('active');

            // Load section-specific data
            loadSectionData(targetSection);
        });
    });
}

// Modals
function initializeModals() {
    // Create Goal Modal
    const createGoalBtn = document.getElementById('createGoalBtn');
    const createGoalModal = document.getElementById('createGoalModal');
    const createGoalForm = document.getElementById('createGoalForm');

    createGoalBtn.addEventListener('click', () => {
        createGoalModal.style.display = 'block';
    });

    createGoalForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await createFinancialGoal();
    });

    // Create Alert Modal
    const createAlertBtn = document.getElementById('createAlertBtn');
    const createAlertModal = document.getElementById('createAlertModal');
    const createAlertForm = document.getElementById('createAlertForm');

    createAlertBtn.addEventListener('click', () => {
        createAlertModal.style.display = 'block';
    });

    createAlertForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await createAlert();
    });

    // Close modals
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', () => {
            closeBtn.closest('.modal').style.display = 'none';
        });
    });

    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            e.target.style.display = 'none';
        }
    });
}

// Load Dashboard Data
async function loadDashboardData() {
    try {
        showLoading();

        const response = await fetch('/api/banking/dashboard', {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });

        if (!response.ok) throw new Error('Failed to fetch dashboard data');

        dashboardData = await response.json();
        updateOverviewMetrics(dashboardData);
        hideLoading();
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        showNotification('Failed to load dashboard data', 'error');
        hideLoading();
    }
}

// Update Overview Metrics
function updateOverviewMetrics(data) {
    const formatter = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    });

    // Update metric cards
    document.getElementById('netWorth').textContent = formatter.format(data.netWorth || 0);
    document.getElementById('totalCash').textContent = formatter.format(data.accounts?.total || 0);
    document.getElementById('totalInvestments').textContent = formatter.format(data.portfolios?.totalValue || 0);
    document.getElementById('monthlyCashflow').textContent = formatter.format(data.cashflow?.monthly || 0);

    // Update charts
    updateAccountsChart(data.accounts);
    updatePortfolioChart(data.portfolios);
    updateCashflowChart(data.cashflow);
    updateGoalsProgress(data.goals);
}

// Charts Initialization
function initializeCharts() {
    const chartOptions = {
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
            legend: {
                position: 'bottom'
            }
        }
    };

    // Initialize all charts with default data
    charts.accounts = new Chart(document.getElementById('accountsChart'), {
        type: 'doughnut',
        data: {
            labels: ['Checking', 'Savings', 'Investment', 'Credit'],
            datasets: [{
                data: [0, 0, 0, 0],
                backgroundColor: ['#4CAF50', '#2196F3', '#FF9800', '#F44336']
            }]
        },
        options: chartOptions
    });

    charts.portfolio = new Chart(document.getElementById('portfolioChart'), {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Portfolio Value',
                data: [],
                borderColor: '#4CAF50',
                tension: 0.4
            }]
        },
        options: chartOptions
    });

    charts.cashflow = new Chart(document.getElementById('cashflowChart'), {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'Cash Flow',
                data: [],
                backgroundColor: '#2196F3'
            }]
        },
        options: chartOptions
    });
}

// Update Charts
function updateAccountsChart(accountsData) {
    if (!accountsData || !charts.accounts) return;

    charts.accounts.data.datasets[0].data = [
        accountsData.checking || 0,
        accountsData.savings || 0,
        accountsData.investment || 0,
        Math.abs(accountsData.credit || 0)
    ];
    charts.accounts.update();
}

function updatePortfolioChart(portfolioData) {
    if (!portfolioData || !charts.portfolio) return;

    // Mock historical data - in production, fetch from API
    const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    const data = labels.map((_, i) => portfolioData.totalValue * (0.9 + (i * 0.02)));

    charts.portfolio.data.labels = labels;
    charts.portfolio.data.datasets[0].data = data;
    charts.portfolio.update();
}

function updateCashflowChart(cashflowData) {
    if (!cashflowData || !charts.cashflow) return;

    // Mock data - in production, fetch from API
    const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    const data = labels.map(() => Math.random() * 5000 + 2000);

    charts.cashflow.data.labels = labels;
    charts.cashflow.data.datasets[0].data = data;
    charts.cashflow.update();
}

function updateGoalsProgress(goalsData) {
    const container = document.getElementById('goalsProgress');
    if (!goalsData || !container) return;

    container.innerHTML = '';

    if (goalsData.progress && goalsData.progress.length > 0) {
        goalsData.progress.forEach(goal => {
            const goalDiv = document.createElement('div');
            goalDiv.className = 'goal-progress-item';
            goalDiv.innerHTML = `
                <div class="goal-header">
                    <span class="goal-name">${goal.name}</span>
                    <span class="goal-percentage">${goal.progress.toFixed(1)}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${Math.min(goal.progress, 100)}%"></div>
                </div>
                <div class="goal-footer">
                    <span class="goal-remaining">$${goal.remaining.toLocaleString()} remaining</span>
                    <span class="goal-priority priority-${goal.priority}">${goal.priority}</span>
                </div>
            `;
            container.appendChild(goalDiv);
        });
    } else {
        container.innerHTML = '<p class="empty-state">No active goals. Create one to get started!</p>';
    }
}

// Load Section Data
async function loadSectionData(section) {
    switch (section) {
        case 'portfolio':
            await loadPortfolios();
            break;
        case 'transactions':
            await loadTransactions();
            break;
        case 'goals':
            await loadGoals();
            break;
        case 'alerts':
            await loadAlerts();
            break;
        case 'analytics':
            await loadAnalytics();
            break;
        case 'investments':
            await loadInvestmentRecommendations();
            break;
    }
}

// Portfolio Functions
async function loadPortfolios() {
    try {
        const response = await fetch('/api/banking/portfolios', {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (!response.ok) throw new Error('Failed to fetch portfolios');

        const portfolios = await response.json();
        updatePortfolioSelect(portfolios);
    } catch (error) {
        console.error('Error loading portfolios:', error);
    }
}

function updatePortfolioSelect(portfolios) {
    const select = document.getElementById('portfolioSelect');
    select.innerHTML = '<option value="">Select a portfolio...</option>';

    portfolios.forEach(portfolio => {
        const option = document.createElement('option');
        option.value = portfolio._id;
        option.textContent = portfolio.name;
        select.appendChild(option);
    });

    select.addEventListener('change', async (e) => {
        if (e.target.value) {
            await loadPortfolioDetails(e.target.value);
        }
    });
}

async function loadPortfolioDetails(portfolioId) {
    try {
        const response = await fetch(`/api/banking/portfolio/${portfolioId}`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (!response.ok) throw new Error('Failed to fetch portfolio details');

        const portfolio = await response.json();
        displayPortfolioDetails(portfolio);
    } catch (error) {
        console.error('Error loading portfolio details:', error);
    }
}

function displayPortfolioDetails(portfolio) {
    const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

    document.getElementById('portfolioValue').textContent = formatter.format(portfolio.current.totalValue);
    document.getElementById('portfolioGainLoss').textContent = formatter.format(portfolio.current.totalGainLoss);
    document.getElementById('portfolioGainLossPercent').textContent =
        `${portfolio.current.totalGainLossPercent.toFixed(2)}%`;
    document.getElementById('portfolioCash').textContent = formatter.format(portfolio.allocation.cash);

    // Update holdings table
    const holdingsTable = document.getElementById('holdingsTable');
    holdingsTable.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Symbol</th>
                    <th>Shares</th>
                    <th>Price</th>
                    <th>Market Value</th>
                    <th>Gain/Loss</th>
                    <th>Weight</th>
                </tr>
            </thead>
            <tbody>
                ${portfolio.holdings.map(h => `
                    <tr>
                        <td>${h.symbol}</td>
                        <td>${h.shares}</td>
                        <td>${formatter.format(h.currentPrice)}</td>
                        <td>${formatter.format(h.marketValue)}</td>
                        <td class="${h.unrealizedGainLoss >= 0 ? 'positive' : 'negative'}">
                            ${formatter.format(h.unrealizedGainLoss)}
                        </td>
                        <td>${h.weight.toFixed(2)}%</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;

    // Update allocation chart
    updateAllocationChart(portfolio.holdings, portfolio.allocation.cash);
}

function updateAllocationChart(holdings, cash) {
    const ctx = document.getElementById('allocationChart');
    if (charts.allocation) {
        charts.allocation.destroy();
    }

    const labels = holdings.map(h => h.symbol);
    labels.push('Cash');

    const data = holdings.map(h => h.marketValue);
    data.push(cash);

    charts.allocation = new Chart(ctx, {
        type: 'pie',
        data: {
            labels,
            datasets: [{
                data,
                backgroundColor: generateColors(labels.length)
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'right' }
            }
        }
    });
}

// Transactions Functions
async function loadTransactions() {
    try {
        const startDate = document.getElementById('startDate').value || getDefaultStartDate();
        const endDate = document.getElementById('endDate').value || getDefaultEndDate();

        const response = await fetch(`/api/banking/transactions?startDate=${startDate}&endDate=${endDate}`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (!response.ok) throw new Error('Failed to fetch transactions');

        const data = await response.json();
        displayTransactions(data);
    } catch (error) {
        console.error('Error loading transactions:', error);
    }
}

function displayTransactions(data) {
    const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

    // Update analytics
    document.getElementById('totalIncome').textContent = formatter.format(data.analytics?.totalIncome || 0);
    document.getElementById('totalExpenses').textContent = formatter.format(data.analytics?.totalExpenses || 0);
    document.getElementById('netCashFlow').textContent = formatter.format(data.analytics?.netCashFlow || 0);

    // Update transactions table
    const table = document.getElementById('transactionsTable');
    table.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Category</th>
                    <th>Amount</th>
                </tr>
            </thead>
            <tbody>
                ${(data.transactions || []).map(tx => `
                    <tr>
                        <td>${new Date(tx.date).toLocaleDateString()}</td>
                        <td>${tx.description}</td>
                        <td><span class="category-tag ${tx.category}">${tx.category}</span></td>
                        <td class="${tx.amount >= 0 ? 'positive' : 'negative'}">
                            ${formatter.format(tx.amount)}
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

// Goals Functions
async function loadGoals() {
    try {
        const response = await fetch('/api/banking/goals', {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (!response.ok) throw new Error('Failed to fetch goals');

        const goals = await response.json();
        displayGoals(goals);
    } catch (error) {
        console.error('Error loading goals:', error);
    }
}

function displayGoals(goals) {
    const container = document.getElementById('goalsGrid');
    const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

    container.innerHTML = goals.map(goal => `
        <div class="goal-card priority-${goal.priority}">
            <h3>${goal.name}</h3>
            <p class="goal-type">${goal.type.replace('_', ' ')}</p>
            <div class="goal-progress">
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${Math.min(goal.progress.percentage, 100)}%"></div>
                </div>
                <span>${goal.progress.percentage.toFixed(1)}%</span>
            </div>
            <div class="goal-amounts">
                <div>
                    <span class="label">Current:</span>
                    <span class="value">${formatter.format(goal.currentAmount)}</span>
                </div>
                <div>
                    <span class="label">Target:</span>
                    <span class="value">${formatter.format(goal.targetAmount)}</span>
                </div>
            </div>
            <div class="goal-footer">
                <span>${new Date(goal.targetDate).toLocaleDateString()}</span>
                <button class="btn-secondary" onclick="addContribution('${goal._id}')">Add Contribution</button>
            </div>
        </div>
    `).join('');
}

async function createFinancialGoal() {
    const goalData = {
        name: document.getElementById('goalName').value,
        type: document.getElementById('goalType').value,
        targetAmount: parseFloat(document.getElementById('targetAmount').value),
        currentAmount: parseFloat(document.getElementById('currentAmount').value),
        targetDate: document.getElementById('targetDate').value,
        priority: document.getElementById('priority').value,
        description: document.getElementById('goalDescription').value
    };

    try {
        const response = await fetch('/api/banking/goals', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(goalData)
        });

        if (!response.ok) throw new Error('Failed to create goal');

        showNotification('Goal created successfully!', 'success');
        document.getElementById('createGoalModal').style.display = 'none';
        document.getElementById('createGoalForm').reset();
        await loadGoals();
    } catch (error) {
        console.error('Error creating goal:', error);
        showNotification('Failed to create goal', 'error');
    }
}

// Alerts Functions
async function createAlert() {
    const alertData = {
        type: document.getElementById('alertType').value,
        symbol: document.getElementById('alertSymbol').value,
        condition: {
            operator: document.getElementById('alertCondition').value,
            value: parseFloat(document.getElementById('alertValue').value)
        },
        message: document.getElementById('alertMessage').value
    };

    try {
        const response = await fetch('/api/banking/alerts', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(alertData)
        });

        if (!response.ok) throw new Error('Failed to create alert');

        showNotification('Alert created successfully!', 'success');
        document.getElementById('createAlertModal').style.display = 'none';
        document.getElementById('createAlertForm').reset();
        await loadAlerts();
    } catch (error) {
        console.error('Error creating alert:', error);
        showNotification('Failed to create alert', 'error');
    }
}

async function loadAlerts() {
    try {
        const response = await fetch('/api/banking/alerts', {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (!response.ok) throw new Error('Failed to fetch alerts');

        const alerts = await response.json();
        displayAlerts(alerts);
    } catch (error) {
        console.error('Error loading alerts:', error);
    }
}

function displayAlerts(alerts) {
    const activeContainer = document.getElementById('activeAlerts');
    const triggeredContainer = document.getElementById('triggeredAlerts');

    const activeAlerts = alerts.filter(a => a.isActive);
    const triggeredAlerts = alerts.filter(a => !a.isActive && a.triggeredAt);

    activeContainer.innerHTML = activeAlerts.length > 0 ? activeAlerts.map(alert => `
        <div class="alert-item">
            <div class="alert-header">
                <span class="alert-type">${alert.type}</span>
                ${alert.symbol ? `<span class="alert-symbol">${alert.symbol}</span>` : ''}
            </div>
            <p class="alert-message">${alert.message}</p>
            <div class="alert-condition">
                ${alert.condition.operator} ${alert.condition.value}
            </div>
        </div>
    `).join('') : '<p class="empty-state">No active alerts</p>';

    triggeredContainer.innerHTML = triggeredAlerts.length > 0 ? triggeredAlerts.map(alert => `
        <div class="alert-item triggered">
            <div class="alert-header">
                <span class="alert-type">${alert.type}</span>
                ${alert.symbol ? `<span class="alert-symbol">${alert.symbol}</span>` : ''}
                <span class="alert-date">${new Date(alert.triggeredAt).toLocaleDateString()}</span>
            </div>
            <p class="alert-message">${alert.message}</p>
        </div>
    `).join('') : '<p class="empty-state">No triggered alerts</p>';
}

// Investment Recommendations
async function loadInvestmentRecommendations() {
    try {
        const riskTolerance = document.getElementById('riskTolerance').value;
        const response = await fetch(`/api/banking/investment-recommendations?risk=${riskTolerance}`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
        });

        if (!response.ok) throw new Error('Failed to fetch recommendations');

        const data = await response.json();
        displayRecommendations(data.recommendations);
        await loadMarketIndices();
    } catch (error) {
        console.error('Error loading recommendations:', error);
    }
}

function displayRecommendations(recommendations) {
    const container = document.getElementById('recommendationsGrid');
    const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

    container.innerHTML = recommendations.map(rec => `
        <div class="recommendation-card recommendation-${rec.recommendation}">
            <div class="rec-header">
                <h4>${rec.symbol}</h4>
                <span class="rec-badge ${rec.recommendation}">${rec.recommendation.toUpperCase()}</span>
            </div>
            <p class="company-name">${rec.companyName}</p>
            <div class="rec-price">
                <span class="price">${formatter.format(rec.currentPrice)}</span>
                <span class="change ${rec.changePercent >= 0 ? 'positive' : 'negative'}">
                    ${rec.changePercent >= 0 ? '+' : ''}${rec.changePercent.toFixed(2)}%
                </span>
            </div>
            <div class="rec-metrics">
                <div><label>P/E:</label><span>${rec.peRatio?.toFixed(2) || 'N/A'}</span></div>
                <div><label>ROE:</label><span>${rec.metrics.roe?.toFixed(2)}%</span></div>
                <div><label>Debt/Eq:</label><span>${rec.metrics.debtToEquity?.toFixed(2)}</span></div>
            </div>
            <div class="rec-score">Score: ${rec.score}/6</div>
        </div>
    `).join('');
}

async function loadMarketIndices() {
    // Load major market indices
    const indices = [
        { symbol: '^GSPC', element: 'sp500', changeElement: 'sp500Change' },
        { symbol: '^IXIC', element: 'nasdaq', changeElement: 'nasdaqChange' },
        { symbol: '^DJI', element: 'dow', changeElement: 'dowChange' }
    ];

    for (const index of indices) {
        try {
            const response = await fetch(`/api/financial/stock/${index.symbol}`);
            const data = await response.json();

            document.getElementById(index.element).textContent = data.price.current.toFixed(2);
            document.getElementById(index.changeElement).textContent =
                `${data.price.changePercent >= 0 ? '+' : ''}${data.price.changePercent.toFixed(2)}%`;
            document.getElementById(index.changeElement).classList.add(
                data.price.changePercent >= 0 ? 'positive' : 'negative'
            );
        } catch (error) {
            console.error(`Error loading ${index.symbol}:`, error);
        }
    }
}

// Utility Functions
function getDefaultStartDate() {
    const date = new Date();
    date.setMonth(date.getMonth() - 1);
    return date.toISOString().split('T')[0];
}

function getDefaultEndDate() {
    return new Date().toISOString().split('T')[0];
}

function generateColors(count) {
    const colors = [
        '#4CAF50', '#2196F3', '#FF9800', '#F44336', '#9C27B0',
        '#00BCD4', '#FFEB3B', '#795548', '#607D8B', '#E91E63'
    ];
    return colors.slice(0, count);
}

function updateLiveData() {
    // Refresh current section data
    const activeSection = document.querySelector('.nav-btn.active')?.dataset.section;
    if (activeSection) {
        loadSectionData(activeSection);
    }
}

function showNotification(message, type = 'info') {
    // Simple notification system
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.classList.add('show');
    }, 10);

    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

function showLoading() {
    document.body.classList.add('loading');
}

function hideLoading() {
    document.body.classList.remove('loading');
}

function updateFinancialData(data) {
    console.log('Financial update received:', data);
    // Update relevant UI elements with real-time data
}

function updatePortfolioData(data) {
    console.log('Portfolio update received:', data);
    // Update portfolio display with real-time data
}

// Export functions for use in HTML
window.addContribution = async function(goalId) {
    const amount = prompt('Enter contribution amount:');
    if (amount && !isNaN(amount)) {
        try {
            const response = await fetch(`/api/banking/goals/${goalId}/contribution`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${authToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ amount: parseFloat(amount), description: 'Manual contribution' })
            });

            if (!response.ok) throw new Error('Failed to add contribution');

            showNotification('Contribution added successfully!', 'success');
            await loadGoals();
        } catch (error) {
            console.error('Error adding contribution:', error);
            showNotification('Failed to add contribution', 'error');
        }
    }
};
