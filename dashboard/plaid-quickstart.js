/**
 * Plaid Quickstart JavaScript
 * Handles the complete Plaid Link flow and data display
 */

// Global state
let accessToken = null;
let itemId = null;
let linkHandler = null;

// DOM Elements
const linkButton = document.getElementById('link-button');
const statusMessage = document.getElementById('status-message');
const accountsSection = document.getElementById('accounts-section');
const transactionsSection = document.getElementById('transactions-section');
const accountsGrid = document.getElementById('accounts-grid');
const transactionsBody = document.getElementById('transactions-body');
const itemInfo = document.getElementById('item-info');
const refreshAccountsButton = document.getElementById('refresh-accounts-button');
const viewTransactionsButton = document.getElementById('view-transactions-button');
const refreshTransactionsButton = document.getElementById('refresh-transactions-button');

// Utility Functions
function showMessage(message, type = 'info') {
    statusMessage.textContent = message;
    statusMessage.className = `status-message ${type}`;
    statusMessage.style.display = 'block';
    
    // Auto-hide after 5 seconds for success messages
    if (type === 'success') {
        setTimeout(() => {
            statusMessage.style.display = 'none';
        }, 5000);
    }
}

function formatCurrency(amount, currencyCode = 'USD') {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currencyCode
    }).format(amount);
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

// API Functions
async function createLinkToken() {
    try {
        const response = await fetch('/api/plaid/create_link_token', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                userId: `user-${Date.now()}`
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.details || 'Failed to create link token');
        }

        const data = await response.json();
        return data.link_token;
    } catch (error) {
        console.error('Error creating link token:', error);
        throw error;
    }
}

async function exchangePublicToken(publicToken) {
    try {
        const response = await fetch('/api/plaid/exchange_public_token', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                public_token: publicToken
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.details || 'Failed to exchange public token');
        }

        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error exchanging public token:', error);
        throw error;
    }
}

async function getAccounts() {
    try {
        const response = await fetch('/api/plaid/accounts', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                access_token: accessToken
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.details || 'Failed to fetch accounts');
        }

        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error fetching accounts:', error);
        throw error;
    }
}

async function getTransactions() {
    try {
        // Get transactions for the last 30 days
        const endDate = new Date().toISOString().split('T')[0];
        const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

        const response = await fetch('/api/plaid/transactions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                access_token: accessToken,
                start_date: startDate,
                end_date: endDate
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.details || 'Failed to fetch transactions');
        }

        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error fetching transactions:', error);
        throw error;
    }
}

// Display Functions
function displayItemInfo(item) {
    if (!item) return;

    itemInfo.classList.remove('hidden');
    
    document.getElementById('institution-name').textContent = item.institution_id || 'Unknown';
    document.getElementById('item-id').textContent = itemId || 'N/A';
    
    const availableProducts = item.available_products || [];
    document.getElementById('available-products').textContent = 
        availableProducts.length > 0 ? availableProducts.join(', ') : 'None';
}

function displayAccounts(accounts, item) {
    accountsGrid.innerHTML = '';

    if (!accounts || accounts.length === 0) {
        accountsGrid.innerHTML = '<p>No accounts found.</p>';
        return;
    }

    accounts.forEach(account => {
        const accountCard = document.createElement('div');
        accountCard.className = 'account-card';

        const balance = account.balances.current || 0;
        const available = account.balances.available;
        const currencyCode = account.balances.iso_currency_code || 'USD';

        accountCard.innerHTML = `
            <h3>${account.name}</h3>
            <div class="balance">${formatCurrency(balance, currencyCode)}</div>
            <div class="details">
                <span><strong>Type:</strong> ${account.type} - ${account.subtype}</span>
                <span><strong>Mask:</strong> ****${account.mask || '0000'}</span>
                ${available !== null ? `<span><strong>Available:</strong> ${formatCurrency(available, currencyCode)}</span>` : ''}
                ${account.official_name ? `<span><strong>Official Name:</strong> ${account.official_name}</span>` : ''}
            </div>
        `;

        accountsGrid.appendChild(accountCard);
    });

    // Display item information
    displayItemInfo(item);

    // Show accounts section
    accountsSection.classList.remove('hidden');
}

function displayTransactions(transactions) {
    transactionsBody.innerHTML = '';

    if (!transactions || transactions.length === 0) {
        transactionsBody.innerHTML = '<tr><td colspan="4" style="text-align: center;">No transactions found.</td></tr>';
        return;
    }

    // Sort transactions by date (most recent first)
    transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

    transactions.forEach(transaction => {
        const row = document.createElement('tr');
        
        const amount = transaction.amount;
        const isPositive = amount < 0; // Plaid uses negative for money out
        const amountClass = isPositive ? 'amount-positive' : 'amount-negative';
        const displayAmount = Math.abs(amount);

        const category = transaction.category ? transaction.category.join(', ') : 'Uncategorized';

        row.innerHTML = `
            <td>${formatDate(transaction.date)}</td>
            <td>
                <strong>${transaction.name}</strong>
                ${transaction.merchant_name ? `<br><small>${transaction.merchant_name}</small>` : ''}
            </td>
            <td><small>${category}</small></td>
            <td class="${amountClass}">
                ${isPositive ? '+' : '-'}${formatCurrency(displayAmount, transaction.iso_currency_code || 'USD')}
            </td>
        `;

        transactionsBody.appendChild(row);
    });

    // Show transactions section
    transactionsSection.classList.remove('hidden');
}

// Plaid Link Handlers
async function initializePlaidLink() {
    try {
        showMessage('Creating link token...', 'info');
        linkButton.disabled = true;
        linkButton.innerHTML = '<span class="loading"></span> Loading...';

        const linkToken = await createLinkToken();

        linkHandler = Plaid.create({
            token: linkToken,
            onSuccess: async (public_token, metadata) => {
                console.log('Link success!', metadata);
                showMessage('Successfully connected! Exchanging token...', 'success');

                try {
                    // Exchange public token for access token
                    const exchangeData = await exchangePublicToken(public_token);
                    accessToken = exchangeData.access_token;
                    itemId = exchangeData.item_id;

                    showMessage('Token exchanged successfully! Loading accounts...', 'success');

                    // Fetch and display accounts
                    await loadAccounts();

                } catch (error) {
                    showMessage(`Error: ${error.message}`, 'error');
                }
            },
            onLoad: () => {
                console.log('Link loaded');
                linkButton.disabled = false;
                linkButton.textContent = 'Launch Link';
            },
            onExit: (err, metadata) => {
                console.log('Link exited', err, metadata);
                linkButton.disabled = false;
                linkButton.textContent = 'Launch Link';

                if (err != null) {
                    showMessage(`Link error: ${err.error_message || 'Unknown error'}`, 'error');
                } else {
                    showMessage('Link flow exited', 'info');
                }
            },
            onEvent: (eventName, metadata) => {
                console.log('Link event:', eventName, metadata);
            }
        });

        // Open Link immediately
        linkHandler.open();

    } catch (error) {
        showMessage(`Error: ${error.message}`, 'error');
        linkButton.disabled = false;
        linkButton.textContent = 'Launch Link';
    }
}

async function loadAccounts() {
    try {
        showMessage('Loading accounts...', 'info');
        const accountsData = await getAccounts();
        displayAccounts(accountsData.accounts, accountsData.item);
        showMessage('Accounts loaded successfully!', 'success');
    } catch (error) {
        showMessage(`Error loading accounts: ${error.message}`, 'error');
    }
}

async function loadTransactions() {
    try {
        const transactionsStatus = document.getElementById('transactions-status');
        transactionsStatus.textContent = 'Loading transactions...';
        transactionsStatus.className = 'status-message info';
        transactionsStatus.style.display = 'block';

        const transactionsData = await getTransactions();
        displayTransactions(transactionsData.transactions);

        transactionsStatus.textContent = `Loaded ${transactionsData.transactions.length} transactions`;
        transactionsStatus.className = 'status-message success';
        
        setTimeout(() => {
            transactionsStatus.style.display = 'none';
        }, 3000);
    } catch (error) {
        const transactionsStatus = document.getElementById('transactions-status');
        transactionsStatus.textContent = `Error: ${error.message}`;
        transactionsStatus.className = 'status-message error';
        transactionsStatus.style.display = 'block';
    }
}

// Event Listeners
linkButton.addEventListener('click', initializePlaidLink);

refreshAccountsButton.addEventListener('click', async () => {
    if (!accessToken) {
        showMessage('No access token available. Please connect your account first.', 'error');
        return;
    }
    await loadAccounts();
});

viewTransactionsButton.addEventListener('click', async () => {
    if (!accessToken) {
        showMessage('No access token available. Please connect your account first.', 'error');
        return;
    }
    await loadTransactions();
});

refreshTransactionsButton.addEventListener('click', async () => {
    if (!accessToken) {
        const transactionsStatus = document.getElementById('transactions-status');
        transactionsStatus.textContent = 'No access token available. Please connect your account first.';
        transactionsStatus.className = 'status-message error';
        transactionsStatus.style.display = 'block';
        return;
    }
    await loadTransactions();
});

// Initialize
console.log('Plaid Quickstart initialized');
