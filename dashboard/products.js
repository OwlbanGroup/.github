// Global state
let authToken = localStorage.getItem('authToken') || null;
let currentUser = localStorage.getItem('currentUser') || null;
let currentPage = 1;
let productsPerPage = 10;

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
});

// Check authentication status
function checkAuth() {
    if (authToken && currentUser) {
        showLoggedIn();
        loadProducts();
    } else {
        showLogin();
    }
}

// Show login form
function showLogin() {
    document.getElementById('loginForm').style.display = 'block';
    document.getElementById('loggedInSection').style.display = 'none';
    document.getElementById('contentSection').style.display = 'none';
}

// Show logged in state
function showLoggedIn() {
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('loggedInSection').style.display = 'block';
    document.getElementById('currentUser').textContent = currentUser;
    document.getElementById('contentSection').style.display = 'block';
}

// Register user
async function register() {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    if (!username || !password) {
        alert('Please enter username and password');
        return;
    }

    try {
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok) {
            alert('Registration successful! Please login.');
            document.getElementById('password').value = '';
        } else {
            alert('Registration failed: ' + (data.error || 'Unknown error'));
        }
    } catch (error) {
        console.error('Registration error:', error);
        alert('Registration failed: ' + error.message);
    }
}

// Login user
async function login() {
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    if (!username || !password) {
        alert('Please enter username and password');
        return;
    }

    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok && data.token) {
            authToken = data.token;
            currentUser = username;
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', currentUser);
            showLoggedIn();
            loadProducts();
        } else {
            alert('Login failed: ' + (data.error || 'Invalid credentials'));
        }
    } catch (error) {
        console.error('Login error:', error);
        alert('Login failed: ' + error.message);
    }
}

// Logout user
function logout() {
    authToken = null;
    currentUser = null;
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    showLogin();
}

// Load products from API
async function loadProducts(page = 1, search = '', category = '') {
    const productsContent = document.getElementById('productsContent');
    productsContent.innerHTML = '<div class="loading">Loading products...</div>';

    try {
        const queryParams = new URLSearchParams({
            page: page.toString(),
            limit: productsPerPage.toString()
        });

        if (search) queryParams.append('search', search);
        if (category) queryParams.append('category', category);

        const response = await fetch(`/api/products?${queryParams.toString()}`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });

        if (response.status === 401 || response.status === 403) {
            logout();
            alert('Session expired. Please login again.');
            return;
        }

        const data = await response.json();

        if (response.ok) {
            displayProducts(data.products);
            updatePagination(data.pagination);
            updateStats(data.pagination);
            currentPage = page;
        } else {
            productsContent.innerHTML = `<div class="error">Failed to load products: ${data.error || 'Unknown error'}</div>`;
        }
    } catch (error) {
        console.error('Error loading products:', error);
        productsContent.innerHTML = `<div class="error">Failed to load products: ${error.message}</div>`;
    }
}

// Display products in grid
function displayProducts(products) {
    const productsContent = document.getElementById('productsContent');

    if (!products || products.length === 0) {
        productsContent.innerHTML = '<div class="loading">No products found.</div>';
        return;
    }

    const productsGrid = document.createElement('div');
    productsGrid.className = 'products-grid';

    products.forEach(product => {
        const card = document.createElement('div');
        card.className = 'product-card';

        card.innerHTML = `
            <div class="product-category">${product.category || 'Payment Solutions'}</div>
            <div class="product-name">${product.name}</div>
            <div class="product-description">${product.description}</div>
            ${product.features && product.features.length > 0 ? `
                <div class="product-features">
                    ${product.features.slice(0, 3).map(f => `<span class="feature-tag">${f}</span>`).join('')}
                </div>
            ` : ''}
            <div class="product-links">
                ${product.docsUrl ? `<a href="${product.docsUrl}" class="product-link" target="_blank">Docs</a>` : ''}
                ${product.apiRefUrl ? `<a href="${product.apiRefUrl}" class="product-link" target="_blank">API Ref</a>` : ''}
            </div>
        `;

        productsGrid.appendChild(card);
    });

    productsContent.innerHTML = '';
    productsContent.appendChild(productsGrid);
}

// Update pagination controls
function updatePagination(pagination) {
    const paginationControls = document.getElementById('paginationControls');
    paginationControls.innerHTML = '';

    const prevButton = document.createElement('button');
    prevButton.textContent = 'Previous';
    prevButton.disabled = pagination.page <= 1;
    prevButton.onclick = () => loadProducts(pagination.page - 1, getSearchValue(), getCategoryValue());

    const currentPageDiv = document.createElement('div');
    currentPageDiv.className = 'current-page';
    currentPageDiv.textContent = `Page ${pagination.page} of ${pagination.totalPages}`;

    const nextButton = document.createElement('button');
    nextButton.textContent = 'Next';
    nextButton.disabled = pagination.page >= pagination.totalPages;
    nextButton.onclick = () => loadProducts(pagination.page + 1, getSearchValue(), getCategoryValue());

    paginationControls.appendChild(prevButton);
    paginationControls.appendChild(currentPageDiv);
    paginationControls.appendChild(nextButton);
}

// Update stats bar
function updateStats(pagination) {
    document.getElementById('totalProducts').textContent = pagination.total;
    document.getElementById('currentPageStat').textContent = pagination.page;
    document.getElementById('totalPagesStat').textContent = pagination.totalPages;
}

// Search products
function searchProducts() {
    const search = getSearchValue();
    const category = getCategoryValue();
    loadProducts(1, search, category);
}

// Get search value
function getSearchValue() {
    return document.getElementById('searchBox')?.value || '';
}

// Get category value
function getCategoryValue() {
    return document.getElementById('categoryFilter')?.value || '';
}

// Add event listeners for search on Enter key
document.addEventListener('DOMContentLoaded', () => {
    const searchBox = document.getElementById('searchBox');
    if (searchBox) {
        searchBox.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                searchProducts();
            }
        });
    }

    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');

    if (usernameInput) {
        usernameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                login();
            }
        });
    }

    if (passwordInput) {
        passwordInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                login();
            }
        });
    }
});
