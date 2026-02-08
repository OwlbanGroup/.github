// Workflow Editor JavaScript

let currentWorkflow = {
    id: null,
    name: 'Untitled Workflow',
    description: '',
    category: 'custom',
    status: 'draft',
    nodes: [],
    edges: [],
    tags: []
};

let selectedNode = null;
let isDragging = false;
let dragOffset = { x: 0, y: 0 };
let isConnecting = false;
let connectionStart = null;
let nodeIdCounter = 0;
let edgeIdCounter = 0;

// Get auth token from localStorage
const authToken = localStorage.getItem('authToken');

// API helper function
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
    initializeEventListeners();
    loadWorkflowFromUrl();
});

function initializeEventListeners() {
    // Node palette drag events
    document.querySelectorAll('.node-item').forEach(item => {
        item.addEventListener('dragstart', handlePaletteDragStart);
    });

    // Canvas drop events
    const canvas = document.getElementById('canvasGrid');
    canvas.addEventListener('dragover', handleCanvasDragOver);
    canvas.addEventListener('drop', handleCanvasDrop);

    // Workflow controls
    document.getElementById('saveBtn').addEventListener('click', saveWorkflow);
    document.getElementById('testBtn').addEventListener('click', testWorkflow);
    document.getElementById('runBtn').addEventListener('click', runWorkflow);
    document.getElementById('backBtn').addEventListener('click', () => window.location.href = '/');

    // Workflow metadata inputs
    document.getElementById('workflowName').addEventListener('change', (e) => {
        currentWorkflow.name = e.target.value;
    });

    document.getElementById('workflowDescription').addEventListener('change', (e) => {
        currentWorkflow.description = e.target.value;
    });

    document.getElementById('workflowCategory').addEventListener('change', (e) => {
        currentWorkflow.category = e.target.value;
    });

    document.getElementById('workflowTags').addEventListener('change', (e) => {
        currentWorkflow.tags = e.target.value.split(',').map(t => t.trim()).filter(t => t);
    });

    // Canvas mouse events
    canvas.addEventListener('mousedown', handleCanvasMouseDown);
    document.addEventListener('mousemove', handleDocumentMouseMove);
    document.addEventListener('mouseup', handleDocumentMouseUp);

    // Context menu
    canvas.addEventListener('contextmenu', handleContextMenu);
}

function handlePaletteDragStart(e) {
    e.dataTransfer.setData('nodeType', e.target.closest('.node-item').dataset.nodeType);
}

function handleCanvasDragOver(e) {
    e.preventDefault();
}

function handleCanvasDrop(e) {
    e.preventDefault();
    const nodeType = e.dataTransfer.getData('nodeType');
    const canvas = document.getElementById('canvasGrid');
    const rect = canvas.getBoundingClientRect();

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    addNode(nodeType, x, y);
}

function addNode(type, x, y) {
    const node = {
        id: `node-${++nodeIdCounter}`,
        type: type,
        position: { x, y },
        config: {},
        label: getNodeLabel(type)
    };

    currentWorkflow.nodes.push(node);
    renderNode(node);
}

function getNodeLabel(type) {
    const labels = {
        'input': 'Input',
        'output': 'Output',
        'ai_model': 'AI Model',
        'api_call': 'API Call',
        'transform': 'Transform',
        'filter': 'Filter',
        'merge': 'Merge',
        'condition': 'Condition',
        'loop': 'Loop'
    };
    return labels[type] || type;
}

function getNodeIcon(type) {
    const icons = {
        'input': '📥',
        'output': '📤',
        'ai_model': '🤖',
        'api_call': '🌐',
        'transform': '🔄',
        'filter': '🔍',
        'merge': '🔗',
        'condition': '❓',
        'loop': '🔁'
    };
    return icons[type] || '⚙️';
}

function renderNode(node) {
    const canvas = document.getElementById('canvasGrid');
    const nodeEl = document.createElement('div');
    nodeEl.className = 'workflow-node';
    nodeEl.id = node.id;
    nodeEl.style.left = `${node.position.x}px`;
    nodeEl.style.top = `${node.position.y}px`;

    nodeEl.innerHTML = `
        <div class="node-header">
            <div class="node-icon" style="background: #4a9eff; width: 20px; height: 20px; border-radius: 4px; display: flex; align-items: center; justify-content: center; font-size: 12px;">
                ${getNodeIcon(node.type)}
            </div>
            <div>
                <div class="node-title">${node.label}</div>
                <div class="node-type">${node.type}</div>
            </div>
        </div>
        <div class="node-ports">
            <div class="node-port input-port" data-port="input"></div>
            <div class="node-port output-port" data-port="output"></div>
        </div>
    `;

    nodeEl.addEventListener('mousedown', (e) => handleNodeMouseDown(e, node));
    nodeEl.addEventListener('click', (e) => {
        e.stopPropagation();
        selectNode(node);
    });

    // Port connection events
    const outputPort = nodeEl.querySelector('.output-port');
    outputPort.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        startConnection(node, e);
    });

    const inputPort = nodeEl.querySelector('.input-port');
    inputPort.addEventListener('mouseup', (e) => {
        e.stopPropagation();
        endConnection(node);
    });

    canvas.appendChild(nodeEl);
}

function handleNodeMouseDown(e, node) {
    if (e.button === 0 && !e.target.classList.contains('node-port')) {
        isDragging = true;
        selectedNode = node;
        const nodeEl = document.getElementById(node.id);
        const rect = nodeEl.getBoundingClientRect();
        dragOffset = {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
        e.preventDefault();
    }
}

function handleCanvasMouseDown(e) {
    if (e.target === document.getElementById('canvasGrid')) {
        deselectNode();
    }
}

function handleDocumentMouseMove(e) {
    if (isDragging && selectedNode) {
        const canvas = document.getElementById('canvasGrid');
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left - dragOffset.x;
        const y = e.clientY - rect.top - dragOffset.y;

        selectedNode.position.x = Math.max(0, x);
        selectedNode.position.y = Math.max(0, y);

        const nodeEl = document.getElementById(selectedNode.id);
        nodeEl.style.left = `${selectedNode.position.x}px`;
        nodeEl.style.top = `${selectedNode.position.y}px`;

        updateConnections();
    }
}

function handleDocumentMouseUp(e) {
    isDragging = false;
}

function selectNode(node) {
    deselectNode();
    selectedNode = node;
    const nodeEl = document.getElementById(node.id);
    nodeEl.classList.add('selected');
    showNodeProperties(node);
}

function deselectNode() {
    if (selectedNode) {
        const nodeEl = document.getElementById(selectedNode.id);
        if (nodeEl) {
            nodeEl.classList.remove('selected');
        }
        selectedNode = null;
    }
    hideNodeProperties();
}

function showNodeProperties(node) {
    const panel = document.getElementById('nodeProperties');
    const content = document.getElementById('nodePropertiesContent');

    panel.style.display = 'block';
    content.innerHTML = `
        <div class="form-group">
            <label>Node Label</label>
            <input type="text" value="${node.label}" id="nodeLabel" />
        </div>
        <div class="form-group">
            <label>Node Type</label>
            <input type="text" value="${node.type}" disabled />
        </div>
        <button class="btn btn-secondary" style="width: 100%; margin-top: 10px;" onclick="deleteSelectedNode()">Delete Node</button>
    `;

    document.getElementById('nodeLabel').addEventListener('change', (e) => {
        node.label = e.target.value;
        renderWorkflow();
    });
}

function hideNodeProperties() {
    document.getElementById('nodeProperties').style.display = 'none';
}

function deleteSelectedNode() {
    if (selectedNode) {
        // Remove edges connected to this node
        currentWorkflow.edges = currentWorkflow.edges.filter(edge =>
            edge.source !== selectedNode.id && edge.target !== selectedNode.id
        );

        // Remove node
        currentWorkflow.nodes = currentWorkflow.nodes.filter(n => n.id !== selectedNode.id);

        const nodeEl = document.getElementById(selectedNode.id);
        if (nodeEl) {
            nodeEl.remove();
        }

        selectedNode = null;
        hideNodeProperties();
        updateConnections();
    }
}

function startConnection(node, e) {
    isConnecting = true;
    connectionStart = { node, port: 'output' };
}

function endConnection(targetNode) {
    if (isConnecting && connectionStart && connectionStart.node.id !== targetNode.id) {
        addEdge(connectionStart.node.id, targetNode.id);
    }
    isConnecting = false;
    connectionStart = null;
}

function addEdge(sourceId, targetId) {
    const edge = {
        id: `edge-${++edgeIdCounter}`,
        source: sourceId,
        target: targetId
    };

    currentWorkflow.edges.push(edge);
    updateConnections();
}

function updateConnections() {
    const svg = document.getElementById('connectionsSvg');
    svg.innerHTML = '';

    currentWorkflow.edges.forEach(edge => {
        const sourceNode = currentWorkflow.nodes.find(n => n.id === edge.source);
        const targetNode = currentWorkflow.nodes.find(n => n.id === edge.target);

        if (sourceNode && targetNode) {
            const sourceEl = document.getElementById(sourceNode.id);
            const targetEl = document.getElementById(targetNode.id);

            if (sourceEl && targetEl) {
                const sourcePort = sourceEl.querySelector('.output-port');
                const targetPort = targetEl.querySelector('.input-port');

                const sourceRect = sourcePort.getBoundingClientRect();
                const targetRect = targetPort.getBoundingClientRect();
                const canvasRect = svg.getBoundingClientRect();

                const x1 = sourceRect.left + sourceRect.width / 2 - canvasRect.left;
                const y1 = sourceRect.top + sourceRect.height / 2 - canvasRect.top;
                const x2 = targetRect.left + targetRect.width / 2 - canvasRect.left;
                const y2 = targetRect.top + targetRect.height / 2 - canvasRect.top;

                const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                const d = `M ${x1} ${y1} C ${x1 + 50} ${y1}, ${x2 - 50} ${y2}, ${x2} ${y2}`;
                path.setAttribute('d', d);
                path.setAttribute('stroke', '#4a9eff');
                path.setAttribute('stroke-width', '2');
                path.setAttribute('fill', 'none');

                svg.appendChild(path);
            }
        }
    });
}

function renderWorkflow() {
    const canvas = document.getElementById('canvasGrid');
    canvas.innerHTML = '';

    currentWorkflow.nodes.forEach(node => renderNode(node));
    updateConnections();
}

async function saveWorkflow() {
    try {
        const workflowData = {
            name: currentWorkflow.name || 'Untitled Workflow',
            description: currentWorkflow.description,
            category: currentWorkflow.category,
            nodes: currentWorkflow.nodes,
            edges: currentWorkflow.edges,
            tags: currentWorkflow.tags,
            status: currentWorkflow.status
        };

        let result;
        if (currentWorkflow.id) {
            result = await apiCall(`/workflows/${currentWorkflow.id}`, 'PUT', workflowData);
        } else {
            result = await apiCall('/workflows', 'POST', workflowData);
            currentWorkflow.id = result.workflow._id;
        }

        alert('Workflow saved successfully!');
        console.log('Saved workflow:', result);
    } catch (error) {
        console.error('Failed to save workflow:', error);
        alert('Failed to save workflow: ' + error.message);
    }
}

async function testWorkflow() {
    if (!currentWorkflow.id) {
        alert('Please save the workflow first');
        return;
    }

    try {
        const result = await apiCall(`/workflows/${currentWorkflow.id}/execute`, 'POST', {
            input: { test: true }
        });

        alert(`Workflow execution started!\nExecution ID: ${result.executionId}`);
        loadExecutions();
    } catch (error) {
        console.error('Failed to execute workflow:', error);
        alert('Failed to execute workflow: ' + error.message);
    }
}

async function runWorkflow() {
    if (currentWorkflow.status === 'draft') {
        alert('Please activate the workflow first by changing status to "active"');
        return;
    }
    testWorkflow();
}

async function loadWorkflowFromUrl() {
    const urlParams = new URLSearchParams(window.location.search);
    const workflowId = urlParams.get('id');

    if (workflowId) {
        try {
            const result = await apiCall(`/workflows/${workflowId}`);
            currentWorkflow = result.workflow;

            document.getElementById('workflowName').value = currentWorkflow.name;
            document.getElementById('workflowDescription').value = currentWorkflow.description || '';
            document.getElementById('workflowCategory').value = currentWorkflow.category;
            document.getElementById('workflowTags').value = currentWorkflow.tags.join(', ');
            document.getElementById('workflowStatus').textContent = currentWorkflow.status;
            document.getElementById('workflowStatus').className = `status-badge status-${currentWorkflow.status}`;

            renderWorkflow();
            loadExecutions();
        } catch (error) {
            console.error('Failed to load workflow:', error);
            alert('Failed to load workflow: ' + error.message);
        }
    }
}

async function loadExecutions() {
    if (!currentWorkflow.id) return;

    try {
        const result = await apiCall(`/workflows/${currentWorkflow.id}/executions?limit=5`);
        const executionsList = document.getElementById('executionsList');

        if (result.executions.length === 0) {
            executionsList.innerHTML = '<p style="color: #888; font-size: 13px;">No executions yet</p>';
            return;
        }

        executionsList.innerHTML = result.executions.map(exec => `
            <div class="execution-item ${exec.status}">
                <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                    <strong>${exec.status.toUpperCase()}</strong>
                    <span style="font-size: 11px; color: #888;">${new Date(exec.startedAt).toLocaleString()}</span>
                </div>
                ${exec.duration ? `<div style="font-size: 12px; color: #aaa;">Duration: ${exec.duration}ms</div>` : ''}
                ${exec.totalCredits ? `<div style="font-size: 12px; color: #aaa;">Credits: ${exec.totalCredits}</div>` : ''}
            </div>
        `).join('');
    } catch (error) {
        console.error('Failed to load executions:', error);
    }
}

function handleContextMenu(e) {
    e.preventDefault();
    // Context menu functionality can be added here
}

// Auto-save every 30 seconds
setInterval(() => {
    if (currentWorkflow.id && currentWorkflow.nodes.length > 0) {
        saveWorkflow().catch(err => console.error('Auto-save failed:', err));
    }
}, 30000);
