// ============================================
// AI Agents Marketplace - Client-Side Logic
// ============================================

(function () {
  'use strict';

  // Agent icon mapping
  const AGENT_ICONS = {
    'linear-management': '&#9776;',
    'github-management': '&#128736;',
    'youtube-analyst': '&#9654;',
    'confluence-knowledge': '&#128214;',
    'crypto-tracker': '&#9401;',
    'web-search': '&#127760;',
    'news-agent': '&#128240;',
    'calendar-zoom': '&#128197;',
    'clickup-management': '&#9745;',
    'jira-management': '&#128203;',
    'reasoning-agent': '&#129504;',
    'summary-agent': '&#128221;',
    'sentiment-analysis': '&#128200;',
    'ner-agent': '&#127991;',
    'custom-agent': '&#9881;',
    'moderation-agent': '&#128737;',
    'code-review-agent': '&#128187;',
    'data-analyst-agent': '&#128202;'
  };

  // State
  let agents = [];
  let categories = [];
  let activeCategory = 'All';
  let searchQuery = '';
  let currentAgent = null;

  // DOM Elements
  const agentsGrid = document.getElementById('agentsGrid');
  const agentSearch = document.getElementById('agentSearch');
  const categoryFilters = document.getElementById('categoryFilters');
  const noResults = document.getElementById('noResults');
  const searchCount = document.getElementById('searchCount');
  const featuredCount = document.getElementById('featuredCount');
  const totalAgents = document.getElementById('totalAgents');
  const totalCategories = document.getElementById('totalCategories');

  // Modal elements
  const agentModal = document.getElementById('agentModal');
  const modalTitle = document.getElementById('modalTitle');
  const modalCategory = document.getElementById('modalCategory');
  const modalDescription = document.getElementById('modalDescription');
  const modalCapabilities = document.getElementById('modalCapabilities');
  const demoInputWrapper = document.getElementById('demoInputWrapper');
  const agentDemoForm = document.getElementById('agentDemoForm');
  const demoOutput = document.getElementById('demoOutput');
  const demoSubmit = document.getElementById('demoSubmit');
  const modalClose = document.getElementById('modalClose');

  // ---- Fetch Agents ----
  async function fetchAgents() {
    try {
      const res = await fetch('/api/agents');
      const data = await res.json();
      agents = data.agents || [];
      categories = data.categories || [];
      totalAgents.textContent = agents.length;
      totalCategories.textContent = categories.length;
      renderCategoryFilters();
      renderAgents();
    } catch (err) {
      console.error('Failed to fetch agents:', err);
      agentsGrid.innerHTML = '<p style="text-align:center;color:#94a3b8;padding:2rem;">Failed to load agents. Please try again.</p>';
    }
  }

  // ---- Category CSS class helper ----
  function getCategoryClass(category) {
    return 'cat-' + category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-+$/, '');
  }

  // ---- Render Category Filters ----
  function renderCategoryFilters() {
    const allBtn = '<button class="category-btn active" data-category="All">All</button>';
    const catBtns = categories.map(cat =>
      `<button class="category-btn" data-category="${cat}">${cat}</button>`
    ).join('');
    categoryFilters.innerHTML = allBtn + catBtns;

    categoryFilters.querySelectorAll('.category-btn').forEach(btn => {
      btn.addEventListener('click', function () {
        activeCategory = this.dataset.category;
        categoryFilters.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
        this.classList.add('active');
        renderAgents();
      });
    });
  }

  // ---- Filter Agents ----
  function getFilteredAgents() {
    let filtered = [...agents];

    if (activeCategory !== 'All') {
      filtered = filtered.filter(a => a.category === activeCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(a =>
        a.name.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        (a.capabilities && a.capabilities.some(c => c.toLowerCase().includes(q)))
      );
    }

    return filtered;
  }

  // ---- Render Agent Cards ----
  function renderAgents() {
    const filtered = getFilteredAgents();
    featuredCount.textContent = `(${filtered.length})`;

    if (filtered.length === 0) {
      agentsGrid.style.display = 'none';
      noResults.style.display = 'block';
      searchCount.textContent = '0 results';
      return;
    }

    noResults.style.display = 'none';
    agentsGrid.style.display = 'grid';
    searchCount.textContent = searchQuery ? `${filtered.length} result${filtered.length !== 1 ? 's' : ''}` : '';

    agentsGrid.innerHTML = filtered.map(agent => {
      const catClass = getCategoryClass(agent.category);
      const icon = AGENT_ICONS[agent.id] || '&#9881;';
      const capCount = agent.capabilities ? agent.capabilities.length : 0;

      return `
        <div class="agent-card ${catClass}" data-agent-id="${agent.id}">
          <div class="card-header">
            <div class="card-icon">${icon}</div>
            <span class="card-category">${agent.category}</span>
          </div>
          <h3 class="card-title">${agent.name}</h3>
          <p class="card-description">${agent.description}</p>
          <div class="card-footer">
            <span class="card-capabilities">${capCount} capabilities</span>
            <button class="card-deploy-btn" data-agent-id="${agent.id}">Deploy</button>
          </div>
        </div>
      `;
    }).join('');

    // Attach click handlers
    agentsGrid.querySelectorAll('.agent-card').forEach(card => {
      card.addEventListener('click', function (e) {
        // Don't trigger if clicking the deploy button (it has its own handler)
        if (e.target.classList.contains('card-deploy-btn')) return;
        const agentId = this.dataset.agentId;
        openAgentModal(agentId);
      });
    });

    agentsGrid.querySelectorAll('.card-deploy-btn').forEach(btn => {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const agentId = this.dataset.agentId;
        openAgentModal(agentId);
      });
    });
  }

  // ---- Open Agent Modal ----
  function openAgentModal(agentId) {
    const agent = agents.find(a => a.id === agentId);
    if (!agent) return;

    currentAgent = agent;

    modalTitle.textContent = agent.name;
    modalCategory.textContent = agent.category;

    // Apply category color to modal tag
    const catClass = getCategoryClass(agent.category);
    const tempCard = document.createElement('div');
    tempCard.className = catClass;
    const catStyles = {
      'cat-project-management': { bg: '#eff6ff', color: '#2563eb' },
      'cat-content-analysis': { bg: '#fef3c7', color: '#d97706' },
      'cat-knowledge-management': { bg: '#f0fdf4', color: '#16a34a' },
      'cat-finance': { bg: '#fdf4ff', color: '#9333ea' },
      'cat-research': { bg: '#fff7ed', color: '#ea580c' },
      'cat-productivity': { bg: '#f0f9ff', color: '#0284c7' },
      'cat-ai-analysis': { bg: '#faf5ff', color: '#7c3aed' },
      'cat-general': { bg: '#f8fafc', color: '#475569' },
      'cat-safety': { bg: '#fef2f2', color: '#dc2626' },
      'cat-development': { bg: '#ecfdf5', color: '#059669' }
    };
    const style = catStyles[catClass] || catStyles['cat-general'];
    modalCategory.style.background = style.bg;
    modalCategory.style.color = style.color;

    modalDescription.textContent = agent.fullDescription || agent.description;

    // Capabilities
    if (agent.capabilities && agent.capabilities.length > 0) {
      modalCapabilities.innerHTML = agent.capabilities.map(c => `<li>${c}</li>`).join('');
    } else {
      modalCapabilities.innerHTML = '<li>General purpose</li>';
    }

    // Demo input
    const inputType = agent.inputType || 'textarea';
    const placeholder = agent.inputPlaceholder || 'Enter your input...';

    if (inputType === 'textarea') {
      demoInputWrapper.innerHTML = `<textarea id="demoInput" placeholder="${placeholder}" rows="4"></textarea>`;
    } else {
      demoInputWrapper.innerHTML = `<input type="text" id="demoInput" placeholder="${placeholder}">`;
    }

    // Reset output
    demoOutput.className = 'demo-output';
    demoOutput.innerHTML = '<div class="output-placeholder">Agent output will appear here...</div>';

    // Show modal
    agentModal.classList.add('active');
    document.body.style.overflow = 'hidden';

    // Focus input after animation
    setTimeout(() => {
      const input = document.getElementById('demoInput');
      if (input) input.focus();
    }, 300);
  }

  // ---- Close Modal ----
  function closeModal() {
    agentModal.classList.remove('active');
    document.body.style.overflow = '';
    currentAgent = null;
  }

  // ---- Execute Agent ----
  async function executeAgent(e) {
    e.preventDefault();
    if (!currentAgent) return;

    const input = document.getElementById('demoInput');
    if (!input || !input.value.trim()) return;

    const btnText = demoSubmit.querySelector('.btn-text');
    const btnLoader = demoSubmit.querySelector('.btn-loader');

    // Show loading state
    demoSubmit.disabled = true;
    btnText.style.display = 'none';
    btnLoader.style.display = 'inline';
    demoOutput.className = 'demo-output';
    demoOutput.textContent = 'Processing your request...';

    try {
      const res = await fetch(`/api/agents/${currentAgent.id}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: input.value.trim() })
      });

      const data = await res.json();

      if (res.ok) {
        demoOutput.className = 'demo-output has-result';
        demoOutput.textContent = data.output || 'Agent completed successfully.';
      } else {
        demoOutput.className = 'demo-output has-error';
        demoOutput.textContent = `Error: ${data.error || 'Agent execution failed.'}`;
      }
    } catch (err) {
      demoOutput.className = 'demo-output has-error';
      demoOutput.textContent = `Network error: ${err.message}`;
    } finally {
      demoSubmit.disabled = false;
      btnText.style.display = 'inline';
      btnLoader.style.display = 'none';
    }
  }

  // ---- Dark Mode ----
  function initDarkMode() {
    const toggle = document.getElementById('darkModeToggle');
    const icon = toggle.querySelector('.toggle-icon');
    const saved = localStorage.getItem('agents-dark-mode');

    if (saved === 'true') {
      document.body.classList.add('dark-mode');
      icon.innerHTML = '&#9788;';
    }

    toggle.addEventListener('click', function () {
      document.body.classList.toggle('dark-mode');
      const isDark = document.body.classList.contains('dark-mode');
      localStorage.setItem('agents-dark-mode', isDark);
      icon.innerHTML = isDark ? '&#9788;' : '&#9790;';
    });
  }

  // ---- Event Listeners ----
  function initEventListeners() {
    // Search
    agentSearch.addEventListener('input', function () {
      searchQuery = this.value;
      renderAgents();
    });

    // Modal close
    modalClose.addEventListener('click', closeModal);
    agentModal.addEventListener('click', function (e) {
      if (e.target === agentModal) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && agentModal.classList.contains('active')) {
        closeModal();
      }
    });

    // Agent demo form
    agentDemoForm.addEventListener('submit', executeAgent);
  }

  // ---- Initialize ----
  function init() {
    initDarkMode();
    initEventListeners();
    fetchAgents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
