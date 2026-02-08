// Products Dashboard - Client-side logic
(function () {
    'use strict';

    // State
    let allProducts = [];
    let activeFilter = 'all';
    let searchQuery = '';

    // DOM references
    const productsContainer = document.getElementById('productsContainer');
    const searchInput = document.getElementById('searchProductsInput');
    const sidebarSearchInput = document.getElementById('sidebarSearchInput');
    const refreshBtn = document.getElementById('refreshBtn');
    const filterTabs = document.querySelectorAll('.filter-tab');
    const productCountEl = document.getElementById('productCount');
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const sidebar = document.getElementById('sidebar');
    const sidebarOverlay = document.getElementById('sidebarOverlay');

    // Fetch products from API
    async function fetchProducts() {
        showLoadingSkeleton();
        try {
            const params = new URLSearchParams();
            if (searchQuery) params.set('search', searchQuery);
            const url = '/api/products' + (params.toString() ? '?' + params.toString() : '');
            const response = await fetch(url);
            if (!response.ok) throw new Error('Failed to fetch products');
            const data = await response.json();
            allProducts = data.products || [];
            renderProducts();
        } catch (error) {
            console.error('Error fetching products:', error);
            productsContainer.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-title">Unable to load products</div>
                    <div class="empty-state-description">${error.message}. Please try again.</div>
                </div>
            `;
        }
    }

    // Filter products based on active filter
    function getFilteredProducts() {
        let filtered = allProducts;

        if (activeFilter !== 'all') {
            filtered = filtered.filter(p => p.status === activeFilter);
        }

        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            filtered = filtered.filter(p =>
                p.name.toLowerCase().includes(q) ||
                p.description.toLowerCase().includes(q) ||
                p.category.toLowerCase().includes(q)
            );
        }

        return filtered;
    }

    // Render product cards
    function renderProducts() {
        const filtered = getFilteredProducts();
        productCountEl.textContent = filtered.length;

        if (filtered.length === 0) {
            productsContainer.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-title">No products found</div>
                    <div class="empty-state-description">Try adjusting your search or filter criteria.</div>
                </div>
            `;
            return;
        }

        productsContainer.innerHTML = filtered.map(product => {
            const badgeClass = product.status === 'trial' ? 'trial' : 'requested';
            const badgeLabel = product.status === 'trial' ? 'TRIAL' : 'REQUESTED';

            const usageHtml = product.usage
                ? `<div class="product-usage">${product.usage.current}/${product.usage.limit}</div>`
                : '';

            const prerequisiteHtml = product.prerequisite
                ? `<span class="product-prerequisite">${product.prerequisite}</span>`
                : '';

            return `
                <div class="product-card" data-product-id="${product.id}">
                    <div class="product-card-left">
                        <div class="product-card-header">
                            <span class="product-category">${escapeHtml(product.category)}</span>
                        </div>
                        <div class="product-card-header">
                            <span class="product-badge ${badgeClass}">${badgeLabel}</span>
                            ${prerequisiteHtml}
                        </div>
                        <div class="product-title">${escapeHtml(product.name)}</div>
                        <div class="product-description">${escapeHtml(product.description)}</div>
                    </div>
                    <div class="product-card-right">
                        ${usageHtml}
                    </div>
                </div>
            `;
        }).join('');
    }

    // Show loading skeleton
    function showLoadingSkeleton() {
        const skeletons = Array.from({ length: 6 }, () => `
            <div class="skeleton-card">
                <div class="loading-skeleton skeleton-line short"></div>
                <div class="loading-skeleton skeleton-line medium"></div>
                <div class="loading-skeleton skeleton-line long"></div>
            </div>
        `).join('');
        productsContainer.innerHTML = skeletons;
    }

    // Escape HTML to prevent XSS
    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // Debounce utility
    function debounce(fn, delay) {
        let timer;
        return function (...args) {
            clearTimeout(timer);
            timer = setTimeout(() => fn.apply(this, args), delay);
        };
    }

    // Event: Search input
    const handleSearch = debounce(function (e) {
        searchQuery = e.target.value.trim();
        renderProducts();
    }, 250);

    if (searchInput) {
        searchInput.addEventListener('input', handleSearch);
    }

    // Event: Filter tabs
    filterTabs.forEach(tab => {
        tab.addEventListener('click', function () {
            filterTabs.forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            activeFilter = this.dataset.filter;
            renderProducts();
        });
    });

    // Event: Refresh button
    if (refreshBtn) {
        refreshBtn.addEventListener('click', function () {
            this.classList.add('spinning');
            fetchProducts().finally(() => {
                setTimeout(() => this.classList.remove('spinning'), 600);
            });
        });
    }

    // Event: Mobile menu toggle
    if (mobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', function () {
            sidebar.classList.toggle('open');
            sidebarOverlay.classList.toggle('visible');
        });
    }

    if (sidebarOverlay) {
        sidebarOverlay.addEventListener('click', function () {
            sidebar.classList.remove('open');
            sidebarOverlay.classList.remove('visible');
        });
    }

    // Event: Keyboard shortcut for search (/)
    document.addEventListener('keydown', function (e) {
        if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
            e.preventDefault();
            if (searchInput) searchInput.focus();
        }
        if (e.key === 'Escape') {
            if (sidebar.classList.contains('open')) {
                sidebar.classList.remove('open');
                sidebarOverlay.classList.remove('visible');
            }
        }
    });

    // Sidebar nav item active state
    const navItems = document.querySelectorAll('.nav-item[data-page]');
    navItems.forEach(item => {
        item.addEventListener('click', function () {
            navItems.forEach(n => n.classList.remove('active'));
            this.classList.add('active');
        });
    });

    // Initialize
    document.addEventListener('DOMContentLoaded', function () {
        fetchProducts();
    });

    // If DOM already loaded
    if (document.readyState !== 'loading') {
        fetchProducts();
    }
})();
