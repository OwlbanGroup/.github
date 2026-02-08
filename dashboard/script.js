// Chart instances
let operationsChart, bankingChart, gpuChart, aiAnalyticsChart;

// Function to create Operations Chart
async function createOperationsChart() {
    try {
        const response = await fetch('/api/operations');
        const data = await response.json();
        const operationsCtx = document.getElementById('operationsChart').getContext('2d');
        operationsChart = new Chart(operationsCtx, {
            type: 'bar',
            data: {
                labels: data.labels,
                datasets: [{
                    label: 'Performance Score (%)',
                    data: data.data,
                    backgroundColor: 'rgba(0, 123, 255, 0.5)',
                    borderColor: 'rgba(0, 123, 255, 1)',
                    borderWidth: 1
                }]
            },
            options: {
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100
                    }
                }
            }
        });
    } catch (error) {
        console.error('Error fetching operations data:', error);
    }
}

// Function to create Banking Chart
async function createBankingChart() {
    try {
        const response = await fetch('/api/banking');
        const data = await response.json();
        const bankingCtx = document.getElementById('bankingChart').getContext('2d');
        bankingChart = new Chart(bankingCtx, {
            type: 'line',
            data: {
                labels: data.labels,
                datasets: [{
                    label: 'Revenue (in millions)',
                    data: data.data,
                    backgroundColor: 'rgba(40, 167, 69, 0.2)',
                    borderColor: 'rgba(40, 167, 69, 1)',
                    borderWidth: 2,
                    fill: true
                }]
            },
            options: {
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });
    } catch (error) {
        console.error('Error fetching banking data:', error);
    }
}

// Function to create GPU Chart
async function createGPUChart() {
    try {
        await nvidiaIntegration.initialize();
        const metrics = await nvidiaIntegration.getGPUMetrics();
        const gpuCtx = document.getElementById('gpuChart').getContext('2d');
        gpuChart = new Chart(gpuCtx, {
            type: 'bar',
            data: {
                labels: ['Utilization (%)', 'Temperature (°C)', 'Memory Used (GB)'],
                datasets: [{
                    label: 'GPU Metrics',
                    data: [metrics.utilization, metrics.temperature, metrics.memory.used / (1024 * 1024 * 1024)],
                    backgroundColor: ['rgba(255, 99, 132, 0.5)', 'rgba(54, 162, 235, 0.5)', 'rgba(255, 205, 86, 0.5)'],
                    borderColor: ['rgba(255, 99, 132, 1)', 'rgba(54, 162, 235, 1)', 'rgba(255, 205, 86, 1)'],
                    borderWidth: 1
                }]
            },
            options: {
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });
    } catch (error) {
        console.error('Error creating GPU chart:', error);
    }
}

// Function to update GPU Chart
async function updateGPUChart() {
    try {
        const metrics = await nvidiaIntegration.getGPUMetrics();
        gpuChart.data.datasets[0].data = [metrics.utilization, metrics.temperature, metrics.memory.used / (1024 * 1024 * 1024)];
        gpuChart.update();
    } catch (error) {
        console.error('Error updating GPU chart:', error);
    }
}

// Function to update Operations Chart (mock dynamic data)
async function updateOperationsChart() {
    try {
        // For demo, slightly vary the data
        operationsChart.data.datasets[0].data = operationsChart.data.datasets[0].data.map(val => Math.max(0, Math.min(100, val + (Math.random() - 0.5) * 10)));
        operationsChart.update();
    } catch (error) {
        console.error('Error updating operations chart:', error);
    }
}

// Function to update Banking Chart (mock dynamic data)
async function updateBankingChart() {
    try {
        // For demo, slightly vary the data
        bankingChart.data.datasets[0].data = bankingChart.data.datasets[0].data.map(val => val + (Math.random() - 0.5) * 5);
        bankingChart.update();
    } catch (error) {
        console.error('Error updating banking chart:', error);
    }
}

// AI Inference Handler
async function handleAIInference(event) {
    event.preventDefault();
    const input = document.getElementById('aiInput').value.trim();
    if (!input) return;

    const outputDiv = document.getElementById('aiOutput');
    outputDiv.textContent = 'Processing...';

    try {
        const result = await nvidiaIntegration.runAIInference('advanced-model', input);
        outputDiv.textContent = `AI Response: ${result.output || 'Mock response: This is a simulated response from the advanced AI model.'}`;
    } catch (error) {
        outputDiv.textContent = `Error: ${error.message}`;
    }
}

// Blackbox AI Inference Handler
async function handleBlackboxAIInference(event) {
    event.preventDefault();
    const input = document.getElementById('blackboxAiInput').value.trim();
    if (!input) return;

    const outputDiv = document.getElementById('blackboxAiOutput');
    outputDiv.textContent = 'Processing...';

    try {
        const result = await nvidiaIntegration.runAIInference('blackbox-ai', input);
        outputDiv.textContent = `Blackbox AI Response: ${result.output || 'Mock response: This is a simulated response from the Blackbox AI model on NVIDIA Grace Blackwell.'}`;
    } catch (error) {
        outputDiv.textContent = `Error: ${error.message}`;
    }
}

// Image Generation Handler
async function handleImageGeneration(event) {
    event.preventDefault();
    const input = document.getElementById('imageGenInput').value.trim();
    if (!input) return;

    const outputDiv = document.getElementById('imageGenOutput');
    outputDiv.innerHTML = 'Generating image...';

    try {
        const response = await fetch('/api/ai/image-generation', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: input })
        });
        if (response.ok) {
            const blob = await response.blob();
            const imgUrl = URL.createObjectURL(blob);
            outputDiv.innerHTML = `<img src="${imgUrl}" alt="Generated Image" style="max-width:100%;">`;
        } else {
            outputDiv.textContent = 'Image generation failed.';
        }
    } catch (error) {
        outputDiv.textContent = `Error: ${error.message}`;
    }
}

// Code Completion Handler
async function handleCodeCompletion(event) {
    event.preventDefault();
    const input = document.getElementById('codeCompInput').value.trim();
    if (!input) return;

    const outputDiv = document.getElementById('codeCompOutput');
    outputDiv.textContent = 'Completing code...';

    try {
        const response = await fetch('/api/ai/code-completion', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: input })
        });
        const data = await response.json();
        outputDiv.textContent = data.output || 'No completion available.';
    } catch (error) {
        outputDiv.textContent = `Error: ${error.message}`;
    }
}

// Sentiment Analysis Handler
async function handleSentimentAnalysis(event) {
    event.preventDefault();
    const input = document.getElementById('sentimentInput').value.trim();
    if (!input) return;

    const outputDiv = document.getElementById('sentimentOutput');
    outputDiv.textContent = 'Analyzing sentiment...';

    try {
        const response = await fetch('/api/ai/sentiment-analysis', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: input })
        });
        const data = await response.json();
        const sentiment = data.sentiment[0].label;
        outputDiv.textContent = `Sentiment: ${sentiment}`;
    } catch (error) {
        outputDiv.textContent = `Error: ${error.message}`;
    }
}

// Voice Input Handler
function handleVoiceInput() {
    const recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        document.getElementById('voiceOutput').textContent = `You said: ${transcript}`;
        document.getElementById('voiceAiInput').value = transcript;
        document.getElementById('voiceAiForm').style.display = 'block';
    };

    recognition.onerror = (event) => {
        document.getElementById('voiceOutput').textContent = `Error: ${event.error}`;
    };

    recognition.start();
}

// Voice AI Inference Handler
async function handleVoiceAIInference(event) {
    event.preventDefault();
    const input = document.getElementById('voiceAiInput').value.trim();
    if (!input) return;

    const outputDiv = document.getElementById('voiceAiOutput');
    outputDiv.textContent = 'Processing...';

    try {
        const result = await nvidiaIntegration.runAIInference('text-generation', input);
        outputDiv.textContent = `AI Response: ${result.output}`;
    } catch (error) {
        outputDiv.textContent = `Error: ${error.message}`;
    }
}

// Create AI Analytics Chart
async function createAIAnalyticsChart() {
    const ctx = document.getElementById('aiAnalyticsChart').getContext('2d');
    aiAnalyticsChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
            datasets: [{
                label: 'Predicted Revenue',
                data: [100, 120, 110, 130, 125, 140],
                borderColor: 'rgba(255, 193, 7, 1)',
                backgroundColor: 'rgba(255, 193, 7, 0.2)',
                fill: true
            }]
        },
        options: {
            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });
}

// Update AI Analytics with predictions
function updateAIAnalytics() {
    // Simple prediction: average + trend
    const data = aiAnalyticsChart.data.datasets[0].data;
    const newVal = data[data.length - 1] + (Math.random() - 0.5) * 10;
    data.push(newVal);
    data.shift();
    aiAnalyticsChart.update();
    document.getElementById('aiPredictions').textContent = `Next prediction: ${Math.round(newVal + 5)}`;
}

// OpenAI Chat Handler
async function handleOpenAIChat(event) {
    event.preventDefault();
    const input = document.getElementById('openaiInput').value.trim();
    if (!input) return;

    const chatHistory = document.getElementById('chatHistory');
    chatHistory.innerHTML += `<p><strong>You:</strong> ${input}</p>`;
    document.getElementById('openaiInput').value = '';

    try {
        const response = await fetch('/api/ai/openai-chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ messages: [{ role: 'user', content: input }] })
        });
        const data = await response.json();
        chatHistory.innerHTML += `<p><strong>GPT-4:</strong> ${data.response}</p>`;
    } catch (error) {
        chatHistory.innerHTML += `<p><strong>Error:</strong> ${error.message}</p>`;
    }
}

// OpenAI Image Handler
async function handleOpenAIImage(event) {
    event.preventDefault();
    const input = document.getElementById('openaiImageInput').value.trim();
    if (!input) return;

    const outputDiv = document.getElementById('openaiImageOutput');
    outputDiv.innerHTML = 'Generating image...';

    try {
        const response = await fetch('/api/ai/openai-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: input })
        });
        const data = await response.json();
        outputDiv.innerHTML = `<img src="${data.imageUrl}" alt="Generated Image" style="max-width:100%;">`;
    } catch (error) {
        outputDiv.textContent = `Error: ${error.message}`;
    }
}

// Function to create Profits Chart
async function createProfitsChart() {
    try {
        const response = await fetch('/api/profits');
        const data = await response.json();
        const profitsCtx = document.getElementById('profitsChart').getContext('2d');
        profitsChart = new Chart(profitsCtx, {
            type: 'line',
            data: {
                labels: data.charts.labels,
                datasets: [{
                    label: 'Revenue ($M)',
                    data: data.charts.revenue.map(val => val / 1000000),
                    borderColor: 'rgba(40, 167, 69, 1)',
                    backgroundColor: 'rgba(40, 167, 69, 0.1)',
                    fill: true,
                    yAxisID: 'y'
                }, {
                    label: 'Profit ($M)',
                    data: data.charts.profit.map(val => val / 1000000),
                    borderColor: 'rgba(0, 123, 255, 1)',
                    backgroundColor: 'rgba(0, 123, 255, 0.1)',
                    fill: true,
                    yAxisID: 'y'
                }]
            },
            options: {
                scales: {
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        title: {
                            display: true,
                            text: 'Amount ($M)'
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('Error fetching profits data:', error);
    }
}

// Function to update profits metrics
async function updateProfitsMetrics() {
    try {
        const response = await fetch('/api/profits');
        const data = await response.json();

        // Update metric cards
        document.getElementById('totalRevenue').textContent = `$${(data.metrics.totalRevenue / 1000000).toFixed(1)}M`;
        document.getElementById('netProfit').textContent = `$${(data.metrics.netProfit / 1000000).toFixed(1)}M`;
        document.getElementById('profitMargin').textContent = `${data.metrics.profitMargin}%`;
        document.getElementById('roi').textContent = `${data.metrics.roi}%`;

        // Update change indicators
        document.getElementById('revenueChange').textContent = `${data.metrics.revenueChange >= 0 ? '+' : ''}${data.metrics.revenueChange}%`;
        document.getElementById('profitChange').textContent = `${data.metrics.profitChange >= 0 ? '+' : ''}${data.metrics.profitChange}%`;
        document.getElementById('marginChange').textContent = `${data.metrics.marginChange >= 0 ? '+' : ''}${data.metrics.marginChange}%`;
        document.getElementById('roiChange').textContent = `${data.metrics.roiChange >= 0 ? '+' : ''}${data.metrics.roiChange}%`;

        // Update change colors
        document.getElementById('revenueChange').className = `metric-change ${data.metrics.revenueChange >= 0 ? 'positive' : 'negative'}`;
        document.getElementById('profitChange').className = `metric-change ${data.metrics.profitChange >= 0 ? 'positive' : 'negative'}`;
        document.getElementById('marginChange').className = `metric-change ${data.metrics.marginChange >= 0 ? 'positive' : 'negative'}`;
        document.getElementById('roiChange').className = `metric-change ${data.metrics.roiChange >= 0 ? 'positive' : 'negative'}`;

        // Update revenue breakdown
        const breakdownDiv = document.getElementById('revenueBreakdown');
        const regionBreakdown = data.breakdown.byRegion.map(item =>
            `<div class="breakdown-item">
                <span>${item.region}</span>
                <span>$${(item.revenue / 1000000).toFixed(1)}M (${((item.revenue / data.metrics.totalRevenue) * 100).toFixed(1)}%)</span>
            </div>`
        ).join('');

        const productBreakdown = data.breakdown.byProduct.map(item =>
            `<div class="breakdown-item">
                <span>${item.product}</span>
                <span>$${(item.revenue / 1000000).toFixed(1)}M (${((item.revenue / data.metrics.totalRevenue) * 100).toFixed(1)}%)</span>
            </div>`
        ).join('');

        breakdownDiv.innerHTML = `
            <h4>By Region</h4>
            ${regionBreakdown}
            <h4>By Product</h4>
            ${productBreakdown}
        `;

    } catch (error) {
        console.error('Error updating profits metrics:', error);
    }
}

// Initialize charts on page load
document.addEventListener('DOMContentLoaded', () => {
    createOperationsChart();
    createBankingChart();
    createGPUChart();
    createAIAnalyticsChart();
    createProfitsChart();
    updateProfitsMetrics();

    // Add AI form handlers
    const aiForm = document.getElementById('aiForm');
    aiForm.addEventListener('submit', handleAIInference);

    const blackboxAiForm = document.getElementById('blackboxAiForm');
    blackboxAiForm.addEventListener('submit', handleBlackboxAIInference);

    const imageGenForm = document.getElementById('imageGenForm');
    imageGenForm.addEventListener('submit', handleImageGeneration);

    const codeCompForm = document.getElementById('codeCompForm');
    codeCompForm.addEventListener('submit', handleCodeCompletion);

    const sentimentForm = document.getElementById('sentimentForm');
    sentimentForm.addEventListener('submit', handleSentimentAnalysis);

    const voiceStartBtn = document.getElementById('voiceStart');
    voiceStartBtn.addEventListener('click', handleVoiceInput);

    const voiceAiForm = document.getElementById('voiceAiForm');
    voiceAiForm.addEventListener('submit', handleVoiceAIInference);

    // OpenAI handlers
    const openaiChatForm = document.getElementById('openaiChatForm');
    openaiChatForm.addEventListener('submit', handleOpenAIChat);

    const openaiImageForm = document.getElementById('openaiImageForm');
    openaiImageForm.addEventListener('submit', handleOpenAIImage);

    // Set up real-time updates every 5 seconds
    setInterval(() => {
        updateOperationsChart();
        updateBankingChart();
        updateGPUChart();
        updateAIAnalytics();
    }, 5000);
});

// NVIDIA Cloud Integration Functions

// Load NVIDIA Models
async function loadNvidiaModels() {
    try {
        const response = await fetch('/api/nvidia/models', {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        const data = await response.json();
        const select = document.getElementById('nvidiaModelSelect');
        select.innerHTML = '<option value="">Select a model...</option>';

        if (data.models) {
            data.models.forEach(model => {
                const option = document.createElement('option');
                option.value = model.id;
                option.textContent = model.name;
                select.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Error loading NVIDIA models:', error);
        document.getElementById('nvidiaModelSelect').innerHTML = '<option value="">Error loading models</option>';
    }
}

// NVIDIA Inference Handler
async function handleNvidiaInference(event) {
    event.preventDefault();
    const input = document.getElementById('nvidiaInput').value.trim();
    const model = document.getElementById('nvidiaModelSelect').value;
    if (!input || !model) return;

    const outputDiv = document.getElementById('nvidiaOutput');
    outputDiv.textContent = 'Running inference...';

    try {
        const response = await fetch('/api/nvidia/inference', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({
                model: model,
                input: input,
                parameters: { maxTokens: 100, temperature: 0.7 }
            })
        });
        const data = await response.json();
        outputDiv.textContent = `NVIDIA AI Response: ${data.output}`;
    } catch (error) {
        outputDiv.textContent = `Error: ${error.message}`;
    }
}

// Load NVIDIA Instances
async function loadNvidiaInstances() {
    try {
        const response = await fetch('/api/nvidia/instances', {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });
        const data = await response.json();
        const instancesDiv = document.getElementById('nvidiaInstances');

        if (data.instances && data.instances.length > 0) {
            instancesDiv.innerHTML = '<h4>Available Instances:</h4><ul>' +
                data.instances.map(instance =>
                    `<li>${instance.name} - ${instance.type} (${instance.status})</li>`
                ).join('') + '</ul>';
        } else {
            instancesDiv.innerHTML = '<p>No instances available</p>';
        }
    } catch (error) {
        console.error('Error loading NVIDIA instances:', error);
        document.getElementById('nvidiaInstances').innerHTML = '<p>Error loading instances</p>';
    }
}

// NVIDIA Model Deployment Handler
async function handleNvidiaDeploy(event) {
    event.preventDefault();
    const modelId = document.getElementById('deployModelId').value.trim();
    const instanceType = document.getElementById('deployInstanceType').value.trim();
    const name = document.getElementById('deployName').value.trim();

    if (!modelId || !instanceType || !name) return;

    const outputDiv = document.getElementById('nvidiaDeployOutput');
    outputDiv.textContent = 'Deploying model...';

    try {
        const response = await fetch('/api/nvidia/deploy', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({
                modelId: modelId,
                instanceType: instanceType,
                name: name
            })
        });
        const data = await response.json();
        outputDiv.textContent = `Deployment successful! ID: ${data.deploymentId}, Status: ${data.status}`;
    } catch (error) {
        outputDiv.textContent = `Error: ${error.message}`;
    }
}

// ─── Portfolio Management Functions ─────────────────────────────────

function getAuthHeaders() {
    const token = localStorage.getItem('token');
    return token ? { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
}

async function loadPortfolios() {
    try {
        const response = await fetch('/api/financial/portfolio', { headers: getAuthHeaders() });
        if (!response.ok) {
            document.getElementById('portfolioListContainer').innerHTML = '<p>Login required to view portfolios</p>';
            return;
        }
        const data = await response.json();
        const container = document.getElementById('portfolioListContainer');

        if (!data.portfolios || data.portfolios.length === 0) {
            container.innerHTML = '<p>No portfolios yet. Create one above.</p>';
            document.getElementById('activePortfolios').textContent = '0';
            return;
        }

        document.getElementById('activePortfolios').textContent = data.count || data.portfolios.length;

        let totalValue = 0;
        let totalGainLoss = 0;

        container.innerHTML = data.portfolios.map(p => {
            totalValue += p.totalValue || 0;
            totalGainLoss += p.totalGainLoss || 0;
            const gainClass = (p.totalGainLoss || 0) >= 0 ? 'positive' : 'negative';
            return `
                <div class="portfolio-item">
                    <h4>${p.name}</h4>
                    <p>${p.description || ''}</p>
                    <div class="portfolio-stats">
                        <span>Value: ${(p.totalValue || 0).toLocaleString()}</span>
                        <span class="${gainClass}">G/L: ${(p.totalGainLoss || 0).toLocaleString()} (${(p.totalGainLossPercent || 0).toFixed(2)}%)</span>
                        <span>Holdings: ${(p.holdings || []).length}</span>
                    </div>
                    <button onclick="deletePortfolio('${p._id}')">Delete</button>
                </div>
            `;
        }).join('');

        document.getElementById('portfolioValue').textContent = `${totalValue.toLocaleString()}`;
        document.getElementById('portfolioGainLoss').textContent = `${totalGainLoss.toLocaleString()}`;
        const gainLossPercent = totalValue > 0 ? ((totalGainLoss / (totalValue - totalGainLoss)) * 100).toFixed(2) : 0;
        document.getElementById('portfolioGainLossPercent').textContent = `${gainLossPercent}%`;
        document.getElementById('portfolioGainLossPercent').className = `metric-change ${totalGainLoss >= 0 ? 'positive' : 'negative'}`;
        document.getElementById('portfolioChange').textContent = `${totalGainLoss >= 0 ? '+' : ''}${gainLossPercent}%`;
        document.getElementById('portfolioChange').className = `metric-change ${totalGainLoss >= 0 ? 'positive' : 'negative'}`;
    } catch (error) {
        console.error('Error loading portfolios:', error);
    }
}

async function handleCreatePortfolio(event) {
    event.preventDefault();
    const name = document.getElementById('portfolioName').value.trim();
    const description = document.getElementById('portfolioDescription').value.trim();
    const cashPosition = parseFloat(document.getElementById('portfolioCash').value) || 0;

    if (!name) return;

    const outputDiv = document.getElementById('portfolioCreateOutput');
    outputDiv.textContent = 'Creating portfolio...';

    try {
        const response = await fetch('/api/financial/portfolio', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ name, description, cashPosition })
        });
        const data = await response.json();
        if (data.success) {
            outputDiv.textContent = `Portfolio "${name}" created successfully!`;
            document.getElementById('createPortfolioForm').reset();
            loadPortfolios();
        } else {
            outputDiv.textContent = `Error: ${data.error || 'Failed to create portfolio'}`;
        }
    } catch (error) {
        outputDiv.textContent = `Error: ${error.message}`;
    }
}

async function deletePortfolio(id) {
    if (!confirm('Are you sure you want to delete this portfolio?')) return;
    try {
        await fetch(`/api/financial/portfolio/${id}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        loadPortfolios();
    } catch (error) {
        console.error('Error deleting portfolio:', error);
    }
}

async function loadAlerts() {
    try {
        const response = await fetch('/api/financial/alerts?active=true', { headers: getAuthHeaders() });
        if (!response.ok) return;
        const data = await response.json();
        const container = document.getElementById('alertsListContainer');

        document.getElementById('activeAlerts').textContent = data.count || 0;

        if (!data.alerts || data.alerts.length === 0) {
            container.innerHTML = '<p>No active alerts.</p>';
            return;
        }

        container.innerHTML = data.alerts.map(a => `
            <div class="alert-item">
                <span class="alert-type">${a.type}</span>
                <span>${a.symbol || ''} ${a.condition?.operator?.replace(/_/g, ' ') || ''} ${a.condition?.value || ''}</span>
                <span>${a.message || ''}</span>
                <button onclick="deleteAlert('${a._id}')">Remove</button>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading alerts:', error);
    }
}

async function handleCreateAlert(event) {
    event.preventDefault();
    const type = document.getElementById('alertType').value;
    const symbol = document.getElementById('alertSymbol').value.trim();
    const operator = document.getElementById('alertOperator').value;
    const value = parseFloat(document.getElementById('alertValue').value);
    const message = document.getElementById('alertMessage').value.trim();

    try {
        const response = await fetch('/api/financial/alerts', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({
                type,
                symbol: symbol || undefined,
                condition: { operator, value: value || undefined, field: 'price' },
                message: message || undefined
            })
        });
        const data = await response.json();
        if (data.success) {
            document.getElementById('createAlertForm').reset();
            loadAlerts();
        }
    } catch (error) {
        console.error('Error creating alert:', error);
    }
}

async function deleteAlert(id) {
    try {
        await fetch(`/api/financial/alerts/${id}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        loadAlerts();
    } catch (error) {
        console.error('Error deleting alert:', error);
    }
}

// Initialize NVIDIA Cloud features and Portfolio Management
document.addEventListener('DOMContentLoaded', () => {
    // NVIDIA Cloud handlers
    const loadModelsBtn = document.getElementById('loadNvidiaModels');
    if (loadModelsBtn) {
        loadModelsBtn.addEventListener('click', loadNvidiaModels);
    }

    const nvidiaInferenceForm = document.getElementById('nvidiaInferenceForm');
    if (nvidiaInferenceForm) {
        nvidiaInferenceForm.addEventListener('submit', handleNvidiaInference);
    }

    const nvidiaDeployForm = document.getElementById('nvidiaDeployForm');
    if (nvidiaDeployForm) {
        nvidiaDeployForm.addEventListener('submit', handleNvidiaDeploy);
    }

    // Portfolio Management handlers
    const createPortfolioForm = document.getElementById('createPortfolioForm');
    if (createPortfolioForm) {
        createPortfolioForm.addEventListener('submit', handleCreatePortfolio);
    }

    const refreshPortfoliosBtn = document.getElementById('refreshPortfolios');
    if (refreshPortfoliosBtn) {
        refreshPortfoliosBtn.addEventListener('click', loadPortfolios);
    }

    const createAlertForm = document.getElementById('createAlertForm');
    if (createAlertForm) {
        createAlertForm.addEventListener('submit', handleCreateAlert);
    }

    // Load initial data
    loadNvidiaInstances();
    loadPortfolios();
    loadAlerts();
});
