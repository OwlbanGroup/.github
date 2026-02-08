/**
 * Banking & Financial Services Control Dashboard
 * Frontend logic — API integration, Chart.js charts, Socket.IO real-time
 */

// ─── Configuration ───────────────────────────────────────────────────

const API_BASE = '/api/banking';
const token = localStorage.getItem('token') || '';

function apiHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

async function apiFetch(path, options = {}) {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: apiHeaders(),
      ...options
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || err.details || `HTTP ${res.status}`);
    }
    return await res.json();
  } catch (error) {
    console.error(`API Error [${path}]:`, error.message);
    throw error;
  }
}

// ─── Chart Instances ─────────────────────────────────────────────────

let overviewPerformanceChart = null;
let overviewAllocationChart = null;
let categoryChart = null;
let monthlyTrendsChart = null;
let loanAmortizationChart = null;
let riskDistributionChart = null;

const chartColors = [
  '#4f6cff', '#00d68f', '#ff4d6a', '#ffb547', '#a855f7',
  '#22d3ee', '#6b83ff', '#ff8c00', '#e63e58', '#00b87a'
];

// ─── Navigation ──────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  // Nav item click handlers
  document.querySelectorAll('.nav-item[data-section]').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const section = item.dataset.section;
      navigateTo(section);
    });
  });

  // Menu toggle for mobile
  const menuToggle = document.getElementById('menuToggle');
  if (menuToggle) {
    menuToggle.addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('open');
    });
  }

  // Refresh button
  document.getElementById('refreshBtn').addEventListener('click', () => {
    const activeSection = document.querySelector('.section.active');
    if (activeSection) {
      const sectionId = activeSection.id.replace('section-', '');
      loadSectionData(sectionId);
    }
  });

  // Check responsive
  checkResponsive();
  window.addEventListener('resize', checkResponsive);

  // Initial load
  loadDashboardSummary();
  loadMarketTicker();
  initSocket();
});

function checkResponsive() {
  const menuToggle = document.getElementById('menuToggle');
  if (window.innerWidth <= 768) {
    menuToggle.style.display = 'block';
  } else {
    menuToggle.style.display = 'none';
    document.getElementById('sidebar').classList.remove('open');
  }
}

function navigateTo(section) {
  // Update nav
  document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
  const navItem = document.querySelector(`.nav-item[data-section="${section}"]`);
  if (navItem) navItem.classList.add('active');

  // Show section
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  const sectionEl = document.getElementById(`section-${section}`);
  if (sectionEl) sectionEl.classList.add('active');

  // Close mobile sidebar
  document.getElementById('sidebar').classList.remove('open');

  // Load data
  loadSectionData(section);
}

function loadSectionData(section) {
  switch (section) {
    case 'overview': loadDashboardSummary(); break;
    case 'accounts': loadAccountOverview(); break;
    case 'portfolios': loadPortfolios(); break;
    case 'market': loadMarketOverview(); break;
    case 'screener': break; // User-triggered
    case 'transactions': loadTransactionAnalytics(); break;
    case 'goals': loadGoals(); break;
    case 'loans': break; // User-triggered
    case 'alerts': loadAlerts(); break;
    case 'risk': loadRiskDashboard(); break;
  }
}

// ─── Socket.IO ───────────────────────────────────────────────────────

let socket = null;

function initSocket() {
  try {
    socket = io({ transports: ['websocket', 'polling'] });

    socket.on('connect', () => {
      document.getElementById('statusDot').style.background = 'var(--accent-green)';
      document.getElementById('connectionLabel').textContent = 'Connected';
    });

    socket.on('disconnect', () => {
      document.getElementById('statusDot').style.background = 'var(--accent-red)';
      document.getElementById('connectionLabel').textContent = 'Disconnected';
    });

    socket.on('financial-update', (data) => {
      updateTickerItem(data.symbol, data.data);
    });

    // Subscribe to major symbols
    socket.emit('subscribe-financial', {
      symbols: ['AAPL', 'MSFT', 'GOOGL', 'JPM', 'BAC'],
      updateInterval: 30000
    });
  } catch (e) {
    console.warn('Socket.IO not available:', e.message);
  }
}

// ─── Market Ticker ───────────────────────────────────────────────────

const tickerData = {
  AAPL: { price: 178.50, change: 2.35, changePercent: 1.33 },
  MSFT: { price: 378.25, change: -1.50, changePercent: -0.40 },
  GOOGL: { price: 141.80, change: 0.95, changePercent: 0.67 },
  JPM: { price: 195.40, change: 3.20, changePercent: 1.66 },
  BAC: { price: 35.60, change: -0.45, changePercent: -1.25 },
  AMZN: { price: 185.30, change: 1.80, changePercent: 0.98 },
  META: { price: 505.20, change: 4.10, changePercent: 0.82 }
};

function loadMarketTicker() {
  const ticker = document.getElementById('marketTicker');
  ticker.innerHTML = Object.entries(tickerData).map(([symbol, data]) => `
    <div class="ticker-item" id="ticker-${symbol}">
      <span class="ticker-symbol">${symbol}</span>
      <span class="ticker-price">$${data.price.toFixed(2)}</span>
      <span class="ticker-change ${data.changePercent >= 0 ? 'positive' : 'negative'}">
        ${data.changePercent >= 0 ? '+' : ''}${data.changePercent.toFixed(2)}%
      </span>
    </div>
  `).join('');
}

function updateTickerItem(symbol, data) {
  const el = document.getElementById(`ticker-${symbol}`);
  if (!el || !data?.price) return;
  const price = data.price.current || data.price;
  const change = data.price.changePercent || 0;
  el.querySelector('.ticker-price').textContent = `$${parseFloat(price).toFixed(2)}`;
  const changeEl = el.querySelector('.ticker-change');
  changeEl.textContent = `${change >= 0 ? '+' : ''}${parseFloat(change).toFixed(2)}%`;
  changeEl.className = `ticker-change ${change >= 0 ? 'positive' : 'negative'}`;
}

// ─── Formatting Helpers ──────────────────────────────────────────────

function formatCurrency(val) {
  if (val === null || val === undefined) return '$0.00';
  const num = parseFloat(val);
  if (Math.abs(num) >= 1e9) return `$${(num / 1e9).toFixed(2)}B`;
  if (Math.abs(num) >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
  if (Math.abs(num) >= 1e3) return `$${(num / 1e3).toFixed(1)}K`;
  return `$${num.toFixed(2)}`;
}

function formatDate(dateStr) {
  if (!dateStr) return '--';
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatPercent(val) {
  if (val === null || val === undefined) return '0.00%';
  return `${parseFloat(val).toFixed(2)}%`;
}

// ─── Dashboard Summary (Overview) ────────────────────────────────────

async function loadDashboardSummary() {
  try {
    // Try authenticated endpoint first, fall back to public
    let data;
    try {
      data = await apiFetch('/dashboard/summary');
    } catch {
      const res = await fetch('/api/public/banking/summary');
      data = await res.json();
    }

    document.getElementById('statPortfolios').textContent = data.stats.activePortfolios;
    document.getElementById('statGoals').textContent = data.stats.activeGoals;
    document.getElementById('statAlerts').textContent = data.stats.activeAlerts;
    document.getElementById('alertBadge').textContent = data.stats.activeAlerts;

    // Market snapshot for overview
    if (data.marketSnapshot && data.marketSnapshot.length > 0) {
      const totalValue = data.marketSnapshot.reduce((sum, q) => sum + (q.price || 0), 0);
      document.getElementById('statTotalValue').textContent = formatCurrency(totalValue * 100);
    }

    // Build overview charts
    buildOverviewPerformanceChart(data.marketSnapshot || []);
    buildOverviewAllocationChart(data.marketSnapshot || []);

    // Load recent transactions and news for overview
    loadOverviewTransactions();
    loadOverviewNews();
  } catch (error) {
    console.error('Dashboard summary error:', error);
    // Show fallback data
    buildOverviewPerformanceChart([]);
    buildOverviewAllocationChart([]);
  }
}

function buildOverviewPerformanceChart(snapshot) {
  const ctx = document.getElementById('overviewPerformanceChart');
  if (!ctx) return;

  if (overviewPerformanceChart) overviewPerformanceChart.destroy();

  const labels = snapshot.length > 0
    ? snapshot.map(q => q.symbol)
    : ['AAPL', 'MSFT', 'GOOGL', 'JPM', 'BAC'];
  const prices = snapshot.length > 0
    ? snapshot.map(q => q.price || 0)
    : [178.5, 378.25, 141.8, 195.4, 35.6];
  const changes = snapshot.length > 0
    ? snapshot.map(q => q.changePercent || 0)
    : [1.33, -0.4, 0.67, 1.66, -1.25];

  overviewPerformanceChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Price ($)',
        data: prices,
        backgroundColor: prices.map((_, i) => chartColors[i % chartColors.length] + '80'),
        borderColor: prices.map((_, i) => chartColors[i % chartColors.length]),
        borderWidth: 2,
        borderRadius: 6,
        yAxisID: 'y'
      }, {
        label: 'Change %',
        data: changes,
        type: 'line',
        borderColor: '#ffb547',
        backgroundColor: 'rgba(255, 181, 71, 0.1)',
        borderWidth: 2,
        pointRadius: 4,
        pointBackgroundColor: '#ffb547',
        fill: true,
        yAxisID: 'y1'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#8b92c5', font: { family: 'Inter' } } }
      },
      scales: {
        x: { ticks: { color: '#5a6199' }, grid: { color: 'rgba(99,115,255,0.06)' } },
        y: {
          position: 'left',
          ticks: { color: '#5a6199', callback: v => '$' + v },
          grid: { color: 'rgba(99,115,255,0.06)' }
        },
        y1: {
          position: 'right',
          ticks: { color: '#ffb547', callback: v => v + '%' },
          grid: { display: false }
        }
      }
    }
  });
}

function buildOverviewAllocationChart(snapshot) {
  const ctx = document.getElementById('overviewAllocationChart');
  if (!ctx) return;

  if (overviewAllocationChart) overviewAllocationChart.destroy();

  const labels = snapshot.length > 0
    ? snapshot.map(q => q.symbol)
    : ['AAPL', 'MSFT', 'GOOGL', 'JPM', 'BAC'];
  const values = snapshot.length > 0
    ? snapshot.map(q => q.price || 1)
    : [178.5, 378.25, 141.8, 195.4, 35.6];

  overviewAllocationChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: chartColors.slice(0, labels.length),
        borderColor: '#161b40',
        borderWidth: 3,
        hoverOffset: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: {
          position: 'right',
          labels: { color: '#8b92c5', font: { family: 'Inter', size: 11 }, padding: 12 }
        }
      }
    }
  });
}

async function loadOverviewTransactions() {
  try {
    const data = await apiFetch('/transactions/analytics');
    const container = document.getElementById('overviewTransactions');
    const txns = data.recentTransactions || [];

    if (txns.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-title">No transactions yet</div>
          <div class="empty-state-text">Transaction data will appear here once available</div>
        </div>`;
      return;
    }

    container.innerHTML = txns.slice(0, 5).map(t => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:0.6rem 0;border-bottom:1px solid rgba(99,115,255,0.06);">
        <div>
          <div style="font-size:0.85rem;font-weight:500;">${t.description || 'Transaction'}</div>
          <div style="font-size:0.7rem;color:var(--text-muted);">${formatDate(t.date)}</div>
        </div>
        <div style="font-weight:600;color:${t.amount >= 0 ? 'var(--accent-green)' : 'var(--accent-red)'};">
          ${t.amount >= 0 ? '+' : ''}${formatCurrency(t.amount)}
        </div>
      </div>
    `).join('');
  } catch (e) {
    document.getElementById('overviewTransactions').innerHTML =
      '<div class="empty-state"><div class="empty-state-title">No transaction data</div></div>';
  }
}

async function loadOverviewNews() {
  try {
    const data = await apiFetch('/news?limit=5');
    const container = document.getElementById('overviewNews');
    const news = data.news || [];

    if (news.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-title">No news available</div>
          <div class="empty-state-text">Market news will appear here</div>
        </div>`;
      return;
    }

    container.innerHTML = news.map(n => `
      <div class="news-item">
        <div class="news-meta">
          <span class="news-source">${n.source || 'Market'}</span>
          <span>${formatDate(n.publishedAt)}</span>
          ${n.importance ? `<span class="badge badge-${n.importance === 'high' ? 'red' : n.importance === 'medium' ? 'yellow' : 'blue'}">${n.importance}</span>` : ''}
        </div>
        <div class="news-title">${n.title}</div>
        ${n.summary ? `<div class="news-summary">${n.summary}</div>` : ''}
      </div>
    `).join('');
  } catch (e) {
    document.getElementById('overviewNews').innerHTML =
      '<div class="empty-state"><div class="empty-state-title">No news data</div></div>';
  }
}

// ─── Account Overview ────────────────────────────────────────────────

async function loadAccountOverview() {
  try {
    const data = await apiFetch('/accounts/overview');

    document.getElementById('accountTotalAssets').textContent = formatCurrency(data.portfolios.totalValue);
    document.getElementById('accountGoalProgress').textContent = formatPercent(data.goals.overallProgress);
    document.getElementById('accountTransactions').textContent = data.recentActivity?.length || 0;

    // Portfolio list
    const portfolioContainer = document.getElementById('accountPortfolioList');
    if (data.portfolios.items.length === 0) {
      portfolioContainer.innerHTML = '<div class="empty-state"><div class="empty-state-title">No portfolios</div></div>';
    } else {
      portfolioContainer.innerHTML = data.portfolios.items.map(p => `
        <div style="display:flex;justify-content:space-between;padding:0.6rem 0;border-bottom:1px solid rgba(99,115,255,0.06);">
          <div>
            <div style="font-weight:600;">${p.name}</div>
            <div style="font-size:0.75rem;color:var(--text-muted);">${p.holdings?.length || 0} holdings</div>
          </div>
          <div style="text-align:right;">
            <div style="font-weight:600;color:var(--accent-green);">${formatCurrency(p.totalValue)}</div>
          </div>
        </div>
      `).join('');
    }

    // Goals list
    const goalsContainer = document.getElementById('accountGoalsList');
    if (data.goals.items.length === 0) {
      goalsContainer.innerHTML = '<div class="empty-state"><div class="empty-state-title">No active goals</div></div>';
    } else {
      goalsContainer.innerHTML = data.goals.items.map(g => {
        const progress = g.targetAmount > 0 ? ((g.currentAmount || 0) / g.targetAmount * 100) : 0;
        return `
          <div style="padding:0.6rem 0;border-bottom:1px solid rgba(99,115,255,0.06);">
            <div style="display:flex;justify-content:space-between;margin-bottom:0.3rem;">
              <span style="font-weight:600;">${g.name}</span>
              <span style="font-size:0.8rem;color:var(--accent-blue-light);">${progress.toFixed(0)}%</span>
            </div>
            <div class="progress-bar"><div class="progress-fill green" style="width:${Math.min(progress, 100)}%"></div></div>
          </div>
        `;
      }).join('');
    }
  } catch (e) {
    console.error('Account overview error:', e);
  }
}

// ─── Portfolios ──────────────────────────────────────────────────────

function showCreatePortfolioForm() { document.getElementById('createPortfolioForm').style.display = 'block'; }
function hideCreatePortfolioForm() { document.getElementById('createPortfolioForm').style.display = 'none'; }

async function loadPortfolios() {
  try {
    const data = await apiFetch('/portfolios');
    const container = document.getElementById('portfoliosList');

    if (!data.portfolios || data.portfolios.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">&#9650;</div>
          <div class="empty-state-title">No portfolios yet</div>
          <div class="empty-state-text">Create your first portfolio to start tracking investments</div>
          <button class="btn btn-primary" onclick="showCreatePortfolioForm()">Create Portfolio</button>
        </div>`;
      return;
    }

    container.innerHTML = data.portfolios.map(p => {
      const metrics = p.calculatedMetrics || {};
      const risk = p.riskAnalysis || {};
      const holdings = metrics.holdings || p.holdings || [];

      return `
        <div class="card mb-2">
          <div class="card-header">
            <div>
              <span class="card-title">${p.name}</span>
              ${p.description ? `<div style="font-size:0.75rem;color:var(--text-muted);margin-top:0.2rem;">${p.description}</div>` : ''}
            </div>
            <div class="btn-group">
              <span class="badge ${p.isActive ? 'badge-green' : 'badge-red'}">${p.isActive ? 'Active' : 'Inactive'}</span>
              <button class="btn btn-danger btn-sm" onclick="deletePortfolio('${p._id}')">Delete</button>
            </div>
          </div>

          <div class="stats-grid" style="margin-bottom:1rem;">
            <div class="stat-card">
              <div class="stat-label">Total Value</div>
              <div class="stat-value green" style="font-size:1.2rem;">${formatCurrency(metrics.totalValue || p.totalValue)}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Gain/Loss</div>
              <div class="stat-value ${(metrics.totalGainLoss || 0) >= 0 ? 'green' : 'red'}" style="font-size:1.2rem;">
                ${formatCurrency(metrics.totalGainLoss || p.totalGainLoss)}
              </div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Return</div>
              <div class="stat-value ${(metrics.totalGainLossPercent || 0) >= 0 ? 'green' : 'red'}" style="font-size:1.2rem;">
                ${formatPercent(metrics.totalGainLossPercent || p.totalGainLossPercent)}
              </div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Risk Level</div>
              <div class="stat-value ${risk.concentrationRisk === 'high' ? 'red' : risk.concentrationRisk === 'medium' ? 'yellow' : 'green'}" style="font-size:1.2rem;">
                ${(risk.concentrationRisk || 'low').toUpperCase()}
              </div>
            </div>
          </div>

          ${holdings.length > 0 ? `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>Shares</th>
                  <th>Avg Cost</th>
                  <th>Current</th>
                  <th>Value</th>
                  <th>Gain/Loss</th>
                  <th>Weight</th>
                </tr>
              </thead>
              <tbody>
                ${holdings.map(h => `
                  <tr>
                    <td style="font-weight:600;color:var(--text-primary);">${h.symbol}</td>
                    <td>${h.shares}</td>
                    <td>${formatCurrency(h.averageCost)}</td>
                    <td>${formatCurrency(h.currentPrice)}</td>
                    <td>${formatCurrency(h.marketValue)}</td>
                    <td class="${(h.unrealizedGainLoss || 0) >= 0 ? 'table-positive' : 'table-negative'}">
                      ${formatCurrency(h.unrealizedGainLoss)} (${formatPercent(h.gainLossPercent)})
                    </td>
                    <td>${formatPercent(h.weight)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          ` : '<div class="text-center text-muted" style="padding:1rem;">No holdings</div>'}
        </div>
      `;
    }).join('');
  } catch (e) {
    document.getElementById('portfoliosList').innerHTML =
      '<div class="empty-state"><div class="empty-state-title">Could not load portfolios</div><div class="empty-state-text">' + e.message + '</div></div>';
  }
}

async function createPortfolio() {
  try {
    const name = document.getElementById('portfolioName').value.trim();
    if (!name) return alert('Portfolio name is required');

    let holdings = [];
    const holdingsStr = document.getElementById('portfolioHoldings').value.trim();
    if (holdingsStr) {
      try { holdings = JSON.parse(holdingsStr); } catch { alert('Invalid holdings JSON'); return; }
    }

    await apiFetch('/portfolios', {
      method: 'POST',
      body: JSON.stringify({
        name,
        description: document.getElementById('portfolioDesc').value.trim(),
        cashPosition: parseFloat(document.getElementById('portfolioCash').value) || 0,
        holdings
      })
    });

    hideCreatePortfolioForm();
    document.getElementById('portfolioName').value = '';
    document.getElementById('portfolioDesc').value = '';
    document.getElementById('portfolioHoldings').value = '';
    loadPortfolios();
  } catch (e) {
    alert('Failed to create portfolio: ' + e.message);
  }
}

async function deletePortfolio(id) {
  if (!confirm('Delete this portfolio?')) return;
  try {
    await apiFetch(`/portfolios/${id}`, { method: 'DELETE' });
    loadPortfolios();
  } catch (e) {
    alert('Failed to delete: ' + e.message);
  }
}

// ─── Market Watch ────────────────────────────────────────────────────

async function loadMarketOverview() {
  try {
    const data = await apiFetch('/market/overview');

    // Quotes table
    const tbody = document.getElementById('marketQuotesBody');
    if (data.quotes && data.quotes.length > 0) {
      tbody.innerHTML = data.quotes.map(q => `
        <tr>
          <td style="font-weight:600;color:var(--text-primary);">${q.symbol}</td>
          <td class="font-mono">${formatCurrency(q.price)}</td>
          <td class="${(q.change || 0) >= 0 ? 'table-positive' : 'table-negative'} font-mono">
            ${(q.change || 0) >= 0 ? '+' : ''}${(q.change || 0).toFixed(2)}
          </td>
          <td class="${(q.changePercent || 0) >= 0 ? 'table-positive' : 'table-negative'} font-mono">
            ${(q.changePercent || 0) >= 0 ? '+' : ''}${(q.changePercent || 0).toFixed(2)}%
          </td>
          <td class="font-mono">${q.volume ? (q.volume / 1e6).toFixed(1) + 'M' : '--'}</td>
        </tr>
      `).join('');
    } else {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No market data available</td></tr>';
    }

    // Top gainers/losers
    const gainersEl = document.getElementById('topGainers');
    const losersEl = document.getElementById('topLosers');

    if (data.topGainers && data.topGainers.length > 0) {
      gainersEl.innerHTML = data.topGainers.map(g => `
        <div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px solid rgba(99,115,255,0.06);">
          <span style="font-weight:600;">${g.symbol}</span>
          <span class="text-green font-mono">+${(g.changePercent || 0).toFixed(2)}%</span>
        </div>
      `).join('');
    } else {
      gainersEl.innerHTML = '<div class="text-center text-muted" style="padding:1rem;">No data</div>';
    }

    if (data.topLosers && data.topLosers.length > 0) {
      losersEl.innerHTML = data.topLosers.map(l => `
        <div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px solid rgba(99,115,255,0.06);">
          <span style="font-weight:600;">${l.symbol}</span>
          <span class="text-red font-mono">${(l.changePercent || 0).toFixed(2)}%</span>
        </div>
      `).join('');
    } else {
      losersEl.innerHTML = '<div class="text-center text-muted" style="padding:1rem;">No data</div>';
    }

    // News feed
    const newsContainer = document.getElementById('marketNewsFeed');
    if (data.news && data.news.length > 0) {
      newsContainer.innerHTML = data.news.map(n => `
        <div class="news-item">
          <div class="news-meta">
            <span class="news-source">${n.source || 'Market'}</span>
            <span>${formatDate(n.publishedAt)}</span>
            ${n.sentiment?.label ? `<span class="badge badge-${n.sentiment.label === 'positive' ? 'green' : n.sentiment.label === 'negative' ? 'red' : 'blue'}">${n.sentiment.label}</span>` : ''}
            ${n.importance ? `<span class="badge badge-${n.importance === 'high' ? 'red' : 'yellow'}">${n.importance}</span>` : ''}
          </div>
          <div class="news-title">${n.title}</div>
          ${n.summary ? `<div class="news-summary">${n.summary}</div>` : ''}
          ${n.symbols && n.symbols.length > 0 ? `
            <div class="news-symbols">
              ${n.symbols.map(s => `<span class="news-symbol-tag">${s}</span>`).join('')}
            </div>
          ` : ''}
        </div>
      `).join('');
    } else {
      newsContainer.innerHTML = '<div class="empty-state"><div class="empty-state-title">No news available</div></div>';
    }
  } catch (e) {
    console.error('Market overview error:', e);
    document.getElementById('marketQuotesBody').innerHTML =
      '<tr><td colspan="5" class="text-center text-muted">Failed to load market data</td></tr>';
  }
}

// ─── Stock Screener ──────────────────────────────────────────────────

async function runScreener() {
  try {
    const params = new URLSearchParams();
    const minCap = document.getElementById('screenerMinCap').value;
    const maxPE = document.getElementById('screenerMaxPE').value;
    const minDiv = document.getElementById('screenerMinDividend').value;
    const exchange = document.getElementById('screenerExchange').value;

    if (minCap) params.set('minMarketCap', minCap);
    if (maxPE) params.set('maxPeRatio', maxPE);
    if (minDiv) params.set('minDividendYield', minDiv);
    if (exchange) params.set('exchange', exchange);

    const data = await apiFetch(`/tools/screener?${params.toString()}`);
    const tbody = document.getElementById('screenerResults');
    document.getElementById('screenerCount').textContent = data.count;

    if (data.results && data.results.length > 0) {
      tbody.innerHTML = data.results.map(s => `
        <tr>
          <td style="font-weight:600;color:var(--text-primary);">${s.symbol}</td>
          <td>${s.companyName || '--'}</td>
          <td class="font-mono">${formatCurrency(s.price)}</td>
          <td class="${(s.changePercent || 0) >= 0 ? 'table-positive' : 'table-negative'} font-mono">
            ${(s.changePercent || 0) >= 0 ? '+' : ''}${(s.changePercent || 0).toFixed(2)}%
          </td>
          <td class="font-mono">${s.marketCap ? formatCurrency(s.marketCap) : '--'}</td>
          <td class="font-mono">${s.peRatio ? s.peRatio.toFixed(1) : '--'}</td>
          <td class="font-mono">${s.dividendYield ? s.dividendYield.toFixed(2) + '%' : '--'}</td>
        </tr>
      `).join('');
    } else {
      tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">No stocks match your criteria</td></tr>';
    }
  } catch (e) {
    document.getElementById('screenerResults').innerHTML =
      `<tr><td colspan="7" class="text-center text-muted">Error: ${e.message}</td></tr>`;
  }
}

// ─── Transactions ────────────────────────────────────────────────────

async function loadTransactionAnalytics() {
  try {
    const data = await apiFetch('/transactions/analytics');
    const summary = data.summary || {};

    document.getElementById('txTotalIncome').textContent = formatCurrency(summary.totalIncome);
    document.getElementById('txTotalExpenses').textContent = formatCurrency(summary.totalExpenses);
    document.getElementById('txNetCashFlow').textContent = formatCurrency(summary.netCashFlow);
    document.getElementById('txSavingsRate').textContent = formatPercent(summary.savingsRate);

    // Category chart
    buildCategoryChart(data.categoryBreakdown || {});

    // Monthly trends chart
    buildMonthlyTrendsChart(data.monthlyTrends || {});

    // Transaction table
    const tbody = document.getElementById('transactionTableBody');
    const txns = data.recentTransactions || [];
    if (txns.length > 0) {
      tbody.innerHTML = txns.map(t => `
        <tr>
          <td>${formatDate(t.date)}</td>
          <td>${t.description || '--'}</td>
          <td><span class="badge badge-blue">${t.category || 'other'}</span></td>
          <td>${t.merchantName || '--'}</td>
          <td class="text-right font-mono ${t.amount >= 0 ? 'table-positive' : 'table-negative'}">
            ${t.amount >= 0 ? '+' : ''}${formatCurrency(t.amount)}
          </td>
        </tr>
      `).join('');
    } else {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No transactions found</td></tr>';
    }
  } catch (e) {
    console.error('Transaction analytics error:', e);
  }
}

function buildCategoryChart(breakdown) {
  const ctx = document.getElementById('categoryChart');
  if (!ctx) return;
  if (categoryChart) categoryChart.destroy();

  const labels = Object.keys(breakdown);
  const values = labels.map(k => breakdown[k].total || 0);

  if (labels.length === 0) {
    labels.push('No Data');
    values.push(1);
  }

  categoryChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: chartColors.slice(0, labels.length),
        borderColor: '#161b40',
        borderWidth: 3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '60%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: '#8b92c5', font: { family: 'Inter', size: 11 }, padding: 10 }
        }
      }
    }
  });
}

function buildMonthlyTrendsChart(monthly) {
  const ctx = document.getElementById('monthlyTrendsChart');
  if (!ctx) return;
  if (monthlyTrendsChart) monthlyTrendsChart.destroy();

  const labels = Object.keys(monthly).sort();
  const income = labels.map(k => monthly[k].income || 0);
  const expenses = labels.map(k => monthly[k].expenses || 0);

  if (labels.length === 0) {
    labels.push('No Data');
    income.push(0);
    expenses.push(0);
  }

  monthlyTrendsChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Income',
          data: income,
          backgroundColor: '#00d68f80',
          borderColor: '#00d68f',
          borderWidth: 2,
          borderRadius: 4
        },
        {
          label: 'Expenses',
          data: expenses,
          backgroundColor: '#ff4d6a80',
          borderColor: '#ff4d6a',
          borderWidth: 2,
          borderRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#8b92c5', font: { family: 'Inter' } } }
      },
      scales: {
        x: { ticks: { color: '#5a6199' }, grid: { color: 'rgba(99,115,255,0.06)' } },
        y: {
          ticks: { color: '#5a6199', callback: v => formatCurrency(v) },
          grid: { color: 'rgba(99,115,255,0.06)' }
        }
      }
    }
  });
}

// ─── Financial Goals ─────────────────────────────────────────────────

function showCreateGoalForm() { document.getElementById('createGoalForm').style.display = 'block'; }
function hideCreateGoalForm() { document.getElementById('createGoalForm').style.display = 'none'; }

async function loadGoals() {
  try {
    const data = await apiFetch('/goals');
    const container = document.getElementById('goalsList');

    if (!data.goals || data.goals.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">&#9673;</div>
          <div class="empty-state-title">No financial goals</div>
          <div class="empty-state-text">Set your first financial goal to start tracking progress</div>
          <button class="btn btn-primary" onclick="showCreateGoalForm()">Create Goal</button>
        </div>`;
      return;
    }

    container.innerHTML = `<div class="grid-2">${data.goals.map(g => {
      const proj = g.projection || {};
      const progress = proj.progress || 0;
      const progressColor = progress >= 75 ? 'green' : progress >= 40 ? 'yellow' : 'red';
      const priorityBadge = g.priority === 'high' ? 'badge-red' : g.priority === 'medium' ? 'badge-yellow' : 'badge-blue';
      const typeBadge = 'badge-purple';

      return `
        <div class="goal-card">
          <div class="goal-header">
            <span class="goal-name">${g.name}</span>
            <div style="display:flex;gap:0.3rem;">
              <span class="badge ${typeBadge}">${g.type}</span>
              <span class="badge ${priorityBadge}">${g.priority}</span>
            </div>
          </div>
          <div class="goal-amounts">
            <span class="goal-current">${formatCurrency(g.currentAmount)}</span>
            <span class="goal-target">of ${formatCurrency(g.targetAmount)}</span>
          </div>
          <div class="progress-bar">
            <div class="progress-fill ${progressColor}" style="width:${Math.min(progress, 100)}%"></div>
          </div>
          <div class="goal-footer">
            <span>${progress.toFixed(1)}% complete</span>
            ${proj.monthsRemaining ? `<span>${proj.monthsRemaining} months left</span>` : ''}
            ${proj.requiredMonthlyContribution ? `<span>${formatCurrency(proj.requiredMonthlyContribution)}/mo needed</span>` : ''}
          </div>
          <div style="margin-top:0.75rem;display:flex;gap:0.5rem;">
            <button class="btn btn-outline btn-sm" onclick="deleteGoal('${g._id}')">Delete</button>
          </div>
        </div>
      `;
    }).join('')}</div>`;
  } catch (e) {
    document.getElementById('goalsList').innerHTML =
      '<div class="empty-state"><div class="empty-state-title">Could not load goals</div></div>';
  }
}

async function createGoal() {
  try {
    const name = document.getElementById('goalName').value.trim();
    if (!name) return alert('Goal name is required');

    const targetAmount = parseFloat(document.getElementById('goalTarget').value);
    if (!targetAmount || targetAmount <= 0) return alert('Valid target amount required');

    await apiFetch('/goals', {
      method: 'POST',
      body: JSON.stringify({
        name,
        type: document.getElementById('goalType').value,
        targetAmount,
        currentAmount: parseFloat(document.getElementById('goalCurrent').value) || 0,
        targetDate: document.getElementById('goalDate').value || undefined,
        priority: document.getElementById('goalPriority').value
      })
    });

    hideCreateGoalForm();
    document.getElementById('goalName').value = '';
    document.getElementById('goalTarget').value = '';
    document.getElementById('goalCurrent').value = '0';
    loadGoals();
  } catch (e) {
    alert('Failed to create goal: ' + e.message);
  }
}

async function deleteGoal(id) {
  if (!confirm('Delete this goal?')) return;
  try {
    await apiFetch(`/goals/${id}`, { method: 'DELETE' });
    loadGoals();
  } catch (e) {
    alert('Failed to delete: ' + e.message);
  }
}

// ─── Loan Calculator ─────────────────────────────────────────────────

async function calculateLoan() {
  try {
    const principal = parseFloat(document.getElementById('loanPrincipal').value);
    const annualRate = parseFloat(document.getElementById('loanRate').value);
    const termMonths = parseInt(document.getElementById('loanTerm').value);
    const type = document.getElementById('loanType').value;

    if (!principal || !annualRate || !termMonths) return alert('All fields are required');

    const data = await apiFetch('/tools/loan-calculator', {
      method: 'POST',
      body: JSON.stringify({ principal, annualRate, termMonths, type })
    });

    // Results
    const resultsEl = document.getElementById('loanResults');
    resultsEl.innerHTML = `
      <div class="loan-summary">
        <div class="loan-stat">
          <div class="loan-stat-label">Monthly Payment</div>
          <div class="loan-stat-value">${formatCurrency(data.monthlyPayment)}</div>
        </div>
        <div class="loan-stat">
          <div class="loan-stat-label">Total Payment</div>
          <div class="loan-stat-value">${formatCurrency(data.totalPayment)}</div>
        </div>
        <div class="loan-stat">
          <div class="loan-stat-label">Total Interest</div>
          <div class="loan-stat-value" style="color:var(--accent-red);">${formatCurrency(data.totalInterest)}</div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:0.8rem;color:var(--text-muted);">
        <span>Principal: ${formatCurrency(data.principal)}</span>
        <span>Rate: ${data.annualRate}%</span>
        <span>Term: ${data.termMonths} months</span>
      </div>
    `;

    // Amortization chart
    if (data.schedule && data.schedule.length > 0) {
      document.getElementById('loanChartCard').style.display = 'block';
      buildLoanChart(data.schedule);
    }
  } catch (e) {
    alert('Calculation failed: ' + e.message);
  }
}

function buildLoanChart(schedule) {
  const ctx = document.getElementById('loanAmortizationChart');
  if (!ctx) return;
  if (loanAmortizationChart) loanAmortizationChart.destroy();

  loanAmortizationChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: schedule.map(s => `Mo ${s.month}`),
      datasets: [
        {
          label: 'Balance',
          data: schedule.map(s => s.balance),
          borderColor: '#4f6cff',
          backgroundColor: 'rgba(79, 108, 255, 0.1)',
          fill: true,
          borderWidth: 2,
          tension: 0.3
        },
        {
          label: 'Principal',
          data: schedule.map(s => s.principal),
          borderColor: '#00d68f',
          borderWidth: 2,
          tension: 0.3
        },
        {
          label: 'Interest',
          data: schedule.map(s => s.interest),
          borderColor: '#ff4d6a',
          borderWidth: 2,
          tension: 0.3
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#8b92c5', font: { family: 'Inter' } } }
      },
      scales: {
        x: { ticks: { color: '#5a6199', maxTicksLimit: 15 }, grid: { color: 'rgba(99,115,255,0.06)' } },
        y: {
          ticks: { color: '#5a6199', callback: v => formatCurrency(v) },
          grid: { color: 'rgba(99,115,255,0.06)' }
        }
      }
    }
  });
}

// ─── Alerts ──────────────────────────────────────────────────────────

function showCreateAlertForm() { document.getElementById('createAlertForm').style.display = 'block'; }
function hideCreateAlertForm() { document.getElementById('createAlertForm').style.display = 'none'; }

async function loadAlerts() {
  try {
    const data = await apiFetch('/alerts');
    const container = document.getElementById('alertsList');

    if (!data.alerts || data.alerts.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">&#9888;</div>
          <div class="empty-state-title">No alerts configured</div>
          <div class="empty-state-text">Create alerts to monitor price changes and portfolio events</div>
          <button class="btn btn-primary" onclick="showCreateAlertForm()">Create Alert</button>
        </div>`;
      return;
    }

    container.innerHTML = data.alerts.map(a => {
      const iconClass = a.type === 'price' ? 'price' : a.type === 'volume' ? 'volume' : a.type === 'news' ? 'news' : 'portfolio';
      const iconChar = a.type === 'price' ? '$' : a.type === 'volume' ? 'V' : a.type === 'news' ? 'N' : 'P';

      return `
        <div class="alert-item">
          <div class="alert-icon ${iconClass}">${iconChar}</div>
          <div class="alert-info">
            <div class="alert-title">${a.symbol || a.type} — ${a.condition?.operator?.replace(/_/g, ' ') || 'alert'}</div>
            <div class="alert-detail">
              ${a.condition?.field || ''} ${a.condition?.operator?.replace(/_/g, ' ') || ''} ${a.condition?.value || ''}
              ${a.message ? ` — ${a.message}` : ''}
            </div>
          </div>
          <span class="badge ${a.isActive ? 'badge-green' : 'badge-red'}">${a.isActive ? 'Active' : 'Triggered'}</span>
          <div class="alert-actions">
            <button class="btn btn-danger btn-sm" onclick="deleteAlert('${a._id}')">Delete</button>
          </div>
        </div>
      `;
    }).join('');
  } catch (e) {
    document.getElementById('alertsList').innerHTML =
      '<div class="empty-state"><div class="empty-state-title">Could not load alerts</div></div>';
  }
}

async function createAlert() {
  try {
    const type = document.getElementById('alertType').value;
    const symbol = document.getElementById('alertSymbol').value.trim();
    const operator = document.getElementById('alertOperator').value;
    const value = parseFloat(document.getElementById('alertValue').value);
    const field = document.getElementById('alertField').value;
    const message = document.getElementById('alertMessage').value.trim();

    if (!type) return alert('Alert type is required');

    await apiFetch('/alerts', {
      method: 'POST',
      body: JSON.stringify({
        type,
        symbol: symbol || undefined,
        condition: { operator, value: value || 0, field },
        message: message || undefined
      })
    });

    hideCreateAlertForm();
    loadAlerts();
  } catch (e) {
    alert('Failed to create alert: ' + e.message);
  }
}

async function deleteAlert(id) {
  if (!confirm('Delete this alert?')) return;
  try {
    await apiFetch(`/alerts/${id}`, { method: 'DELETE' });
    loadAlerts();
  } catch (e) {
    alert('Failed to delete: ' + e.message);
  }
}

async function evaluateAlerts() {
  try {
    const data = await apiFetch('/alerts/evaluate', { method: 'POST' });
    if (data.count > 0) {
      alert(`${data.count} alert(s) triggered!`);
    } else {
      alert('No alerts triggered.');
    }
    loadAlerts();
  } catch (e) {
    alert('Evaluation failed: ' + e.message);
  }
}

// ─── Risk Dashboard ──────────────────────────────────────────────────

async function loadRiskDashboard() {
  try {
    const data = await apiFetch('/portfolios');
    const portfolios = data.portfolios || [];

    if (portfolios.length === 0) {
      document.getElementById('riskBeta').textContent = '--';
      document.getElementById('riskSharpe').textContent = '--';
      document.getElementById('riskVolatility').textContent = '--';
      document.getElementById('riskDrawdown').textContent = '--';
      document.getElementById('riskScoreValue').textContent = '--';
      document.getElementById('riskDiversification').textContent = '--';
      document.getElementById('riskConcentration').textContent = '--';
      document.getElementById('riskHoldings').textContent = '--';
      return;
    }

    // Aggregate risk from all portfolios
    let totalBeta = 0, totalSharpe = 0, totalVol = 0, totalDrawdown = 0;
    let totalDiversification = 0, totalHoldings = 0;
    let worstConcentration = 'low';

    portfolios.forEach(p => {
      const risk = p.riskAnalysis || {};
      totalBeta += risk.beta || 0;
      totalSharpe += risk.sharpeRatio || 0;
      totalVol += risk.volatility || 0;
      totalDrawdown += risk.maxDrawdown || 0;
      totalDiversification += risk.diversificationScore || 0;
      totalHoldings += risk.numberOfHoldings || 0;
      if (risk.concentrationRisk === 'high') worstConcentration = 'high';
      else if (risk.concentrationRisk === 'medium' && worstConcentration !== 'high') worstConcentration = 'medium';
    });

    const n = portfolios.length;
    const avgBeta = (totalBeta / n).toFixed(2);
    const avgSharpe = (totalSharpe / n).toFixed(2);
    const avgVol = (totalVol / n).toFixed(1);
    const avgDrawdown = (totalDrawdown / n).toFixed(1);
    const avgDiversification = Math.round(totalDiversification / n);

    document.getElementById('riskBeta').textContent = avgBeta;
    document.getElementById('riskSharpe').textContent = avgSharpe;
    document.getElementById('riskVolatility').textContent = avgVol + '%';
    document.getElementById('riskDrawdown').textContent = avgDrawdown + '%';

    // Risk score (0-100, lower is better)
    const riskScore = Math.min(100, Math.round(avgVol * 2 + parseFloat(avgDrawdown)));
    document.getElementById('riskScoreValue').textContent = riskScore;
    document.getElementById('riskDiversification').textContent = avgDiversification + '%';
    document.getElementById('riskConcentration').textContent = worstConcentration.toUpperCase();
    document.getElementById('riskHoldings').textContent = totalHoldings;

    // Risk distribution chart
    buildRiskDistributionChart(portfolios);
  } catch (e) {
    console.error('Risk dashboard error:', e);
  }
}

function buildRiskDistributionChart(portfolios) {
  const ctx = document.getElementById('riskDistributionChart');
  if (!ctx) return;
  if (riskDistributionChart) riskDistributionChart.destroy();

  const labels = portfolios.map(p => p.name || 'Portfolio');
  const volatility = portfolios.map(p => p.riskAnalysis?.volatility || 0);
  const diversification = portfolios.map(p => p.riskAnalysis?.diversificationScore || 0);

  riskDistributionChart = new Chart(ctx, {
    type: 'radar',
    data: {
      labels: ['Volatility', 'Beta', 'Sharpe', 'Drawdown', 'Diversification'],
      datasets: portfolios.slice(0, 3).map((p, i) => ({
        label: p.name || `Portfolio ${i + 1}`,
        data: [
          p.riskAnalysis?.volatility || 0,
          (p.riskAnalysis?.beta || 0) * 20,
          (p.riskAnalysis?.sharpeRatio || 0) * 30,
          p.riskAnalysis?.maxDrawdown || 0,
          p.riskAnalysis?.diversificationScore || 0
        ],
        borderColor: chartColors[i],
        backgroundColor: chartColors[i] + '20',
        borderWidth: 2,
        pointBackgroundColor: chartColors[i]
      }))
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#8b92c5', font: { family: 'Inter' } } }
      },
      scales: {
        r: {
          ticks: { color: '#5a6199', backdropColor: 'transparent' },
          grid: { color: 'rgba(99,115,255,0.1)' },
          angleLines: { color: 'rgba(99,115,255,0.1)' },
          pointLabels: { color: '#8b92c5', font: { family: 'Inter', size: 11 } }
        }
      }
    }
  });
}
