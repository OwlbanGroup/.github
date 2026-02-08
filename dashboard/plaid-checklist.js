/**
 * Plaid Production Launch Checklist Frontend
 */

// Global state
let checklistData = null;
let categories = [];
let authToken = null;

// Get auth token from localStorage
function getAuthToken() {
    const token = localStorage.getItem('authToken');
    if (!token) {
        window.location.href = 'index.html';
        return null;
    }
    return token;
}

// API calls
async function apiCall(endpoint, method = 'GET', body = null) {
    const token = getAuthToken();
    if (!token) return null;

    try {
        const options = {
            method,
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        };

        if (body) {
            options.body = JSON.stringify(body);
        }

        const response = await fetch(endpoint, options);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'API request failed');
        }

        return data;
    } catch (error) {
        console.error('API Error:', error);
        showError(error.message);
        return null;
    }
}

// Load checklist from API
async function loadChecklist() {
    showLoading(true);
    const result = await apiCall('/api/plaid-checklist');
    showLoading(false);

    if (result && result.success) {
        checklistData = result.data;
        renderChecklist();
        updateProgress();
    }
}

// Load categories
async function loadCategories() {
    const result = await apiCall('/api/plaid-checklist/categories');
    if (result && result.success) {
        categories = result.data;
        populateCategoryFilter();
    }
}

// Populate category filter dropdown
function populateCategoryFilter() {
    const categoryFilter = document.getElementById('categoryFilter');
    categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category.id;
        option.textContent = `${category.icon} ${category.name}`;
        categoryFilter.appendChild(option);
    });
}

// Render checklist items
function renderChecklist() {
    if (!checklistData) return;

    const container = document.getElementById('checklistItems');
    container.innerHTML = '';

    // Get filter values
    const categoryFilter = document.getElementById('categoryFilter').value;
    const priorityFilter = document.getElementById('priorityFilter').value;
    const statusFilter = document.getElementById('statusFilter').value;

    // Group items by category
    const groupedItems = {};
    checklistData.items.forEach(item => {
        // Apply filters
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return;
        if (priorityFilter !== 'all' && item.priority !== priorityFilter) return;
        if (statusFilter === 'completed' && !item.completed) return;
        if (statusFilter === 'pending' && item.completed) return;

        if (!groupedItems[item.category]) {
            groupedItems[item.category] = [];
        }
        groupedItems[item.category].push(item);
    });

    // Render each category
    Object.keys(groupedItems).forEach(categoryId => {
        const category = categories.find(c => c.id === categoryId);
        const categoryItems = groupedItems[categoryId];

        const categorySection = document.createElement('div');
        categorySection.className = 'category-section';

        const categoryHeader = document.createElement('div');
        categoryHeader.className = 'category-header';
        categoryHeader.innerHTML = `
            <h3>${category ? category.icon : ''} ${getCategoryName(categoryId)}</h3>
            <span class="category-progress">${categoryItems.filter(i => i.completed).length}/${categoryItems.length} completed</span>
        `;
        categorySection.appendChild(categoryHeader);

        const itemsList = document.createElement('div');
        itemsList.className = 'items-list';

        categoryItems.forEach(item => {
            const itemElement = createChecklistItem(item);
            itemsList.appendChild(itemElement);
        });

        categorySection.appendChild(itemsList);
        container.appendChild(categorySection);
    });
}

// Create individual checklist item element
function createChecklistItem(item) {
    const itemDiv = document.createElement('div');
    itemDiv.className = `checklist-item ${item.completed ? 'completed' : ''} priority-${item.priority}`;
    itemDiv.dataset.itemId = item.id;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'item-checkbox';
    checkbox.checked = item.completed;
    checkbox.id = `item-${item.id}`;
    checkbox.addEventListener('change', () => toggleItemCompletion(item.id, checkbox.checked));

    const content = document.createElement('div');
    content.className = 'item-content';

    const header = document.createElement('div');
    header.className = 'item-header';

    const label = document.createElement('label');
    label.htmlFor = `item-${item.id}`;
    label.className = 'item-title';
    label.textContent = item.title;

    const priorityBadge = document.createElement('span');
    priorityBadge.className = `priority-badge priority-${item.priority}`;
    priorityBadge.textContent = item.priority;

    header.appendChild(label);
    header.appendChild(priorityBadge);

    const description = document.createElement('p');
    description.className = 'item-description';
    description.textContent = item.description;

    content.appendChild(header);
    content.appendChild(description);

    if (item.documentationUrl) {
        const docLink = document.createElement('a');
        docLink.href = item.documentationUrl;
        docLink.target = '_blank';
        docLink.className = 'doc-link';
        docLink.textContent = 'View Documentation';
        content.appendChild(docLink);
    }

    if (item.productSpecific && item.productSpecific.length > 0 && !item.productSpecific.includes('all')) {
        const productsTag = document.createElement('div');
        productsTag.className = 'product-tags';
        productsTag.textContent = `Products: ${item.productSpecific.join(', ')}`;
        content.appendChild(productsTag);
    }

    // Notes section
    const notesSection = document.createElement('div');
    notesSection.className = 'item-notes';

    const notesTextarea = document.createElement('textarea');
    notesTextarea.className = 'notes-input';
    notesTextarea.placeholder = 'Add notes...';
    notesTextarea.value = item.notes || '';
    notesTextarea.addEventListener('blur', () => saveItemNotes(item.id, notesTextarea.value));

    notesSection.appendChild(notesTextarea);
    content.appendChild(notesSection);

    if (item.completed && item.completedAt) {
        const completedDate = document.createElement('div');
        completedDate.className = 'completed-date';
        completedDate.textContent = `Completed: ${new Date(item.completedAt).toLocaleDateString()}`;
        content.appendChild(completedDate);
    }

    itemDiv.appendChild(checkbox);
    itemDiv.appendChild(content);

    return itemDiv;
}

// Get category name by ID
function getCategoryName(categoryId) {
    const category = categories.find(c => c.id === categoryId);
    return category ? category.name : categoryId;
}

// Toggle item completion
async function toggleItemCompletion(itemId, completed) {
    const result = await apiCall(`/api/plaid-checklist/items/${itemId}`, 'PATCH', { completed });

    if (result && result.success) {
        checklistData = result.data;
        renderChecklist();
        updateProgress();
    }
}

// Save item notes
async function saveItemNotes(itemId, notes) {
    await apiCall(`/api/plaid-checklist/items/${itemId}`, 'PATCH', { notes });
}

// Update progress display
function updateProgress() {
    if (!checklistData) return;

    const totalItems = checklistData.items.length;
    const completedItems = checklistData.items.filter(i => i.completed).length;
    const requiredItems = checklistData.items.filter(i => i.priority === 'required').length;
    const requiredCompleted = checklistData.items.filter(i => i.priority === 'required' && i.completed).length;
    const overallProgress = checklistData.overallProgress || 0;

    // Update progress bar
    const progressBar = document.getElementById('overallProgressBar');
    const progressText = document.getElementById('overallProgressText');
    progressBar.style.width = `${overallProgress}%`;
    progressText.textContent = `${overallProgress}%`;

    // Update stats
    document.getElementById('totalItems').textContent = totalItems;
    document.getElementById('completedItems').textContent = completedItems;
    document.getElementById('requiredItems').textContent = requiredItems;
    document.getElementById('requiredCompleted').textContent = requiredCompleted;

    // Update settings
    document.getElementById('projectName').value = checklistData.projectName || '';
    document.getElementById('environment').value = checklistData.environment || 'sandbox';

    // Update product checkboxes
    const productCheckboxes = document.querySelectorAll('input[name="products"]');
    productCheckboxes.forEach(checkbox => {
        checkbox.checked = checklistData.plaidProducts.includes(checkbox.value);
    });
}

// Save settings
async function saveSettings() {
    const projectName = document.getElementById('projectName').value;
    const environment = document.getElementById('environment').value;

    const plaidProducts = Array.from(document.querySelectorAll('input[name="products"]:checked'))
        .map(cb => cb.value);

    const result = await apiCall('/api/plaid-checklist/settings', 'PATCH', {
        projectName,
        environment,
        plaidProducts
    });

    if (result && result.success) {
        checklistData = result.data;
        showSuccess('Settings saved successfully!');
    }
}

// Show loading spinner
function showLoading(show) {
    const spinner = document.getElementById('loadingSpinner');
    spinner.style.display = show ? 'flex' : 'none';
}

// Show error message
function showError(message) {
    const errorDiv = document.getElementById('errorMessage');
    errorDiv.querySelector('p').textContent = message;
    errorDiv.style.display = 'block';
    setTimeout(() => {
        errorDiv.style.display = 'none';
    }, 5000);
}

// Show success message
function showSuccess(message) {
    const successDiv = document.createElement('div');
    successDiv.className = 'success-message';
    successDiv.innerHTML = `<p>${message}</p>`;
    document.body.appendChild(successDiv);
    setTimeout(() => {
        successDiv.remove();
    }, 3000);
}

// Event listeners
document.addEventListener('DOMContentLoaded', () => {
    authToken = getAuthToken();
    if (!authToken) return;

    // Load data
    loadCategories();
    loadChecklist();

    // Save settings button
    document.getElementById('saveSettings').addEventListener('click', saveSettings);

    // Filter change events
    document.getElementById('categoryFilter').addEventListener('change', renderChecklist);
    document.getElementById('priorityFilter').addEventListener('change', renderChecklist);
    document.getElementById('statusFilter').addEventListener('change', renderChecklist);
});
