/**
 * Agentic Workflow Editor
 * Visual drag-and-drop flow editor for building AI agent workflows
 */

// ===== State =====
const state = {
  workflowId: null,
  nodes: [],
  edges: [],
  selectedNodeId: null,
  scale: 1,
  panX: 0,
  panY: 0,
  isDraggingNode: false,
  dragNodeId: null,
  dragOffsetX: 0,
  dragOffsetY: 0,
  isConnecting: false,
  connectSourceNodeId: null,
  connectSourcePort: null,
  connectMouseX: 0,
  connectMouseY: 0,
  isPanning: false,
  panStartX: 0,
  panStartY: 0,
  autoSaveTimer: null,
  lastRunResult: null,
  nodeCounter: 0
};

// ===== Node Type Definitions =====
const NODE_TYPES = {
  // AI Nodes
  'text-generation': {
    label: 'Text Generation',
    category: 'ai',
    icon: 'TG',
    inputs: [{ name: 'input', type: 'string' }],
    outputs: [{ name: 'output', type: 'object' }],
    fields: [
      { key: 'prompt', label: 'Prompt', type: 'textarea', placeholder: 'Enter prompt...' },
      { key: 'model', label: 'Model', type: 'select', options: ['gpt2', 'gpt-neo', 'bloom'] }
    ]
  },
  'sentiment-analysis': {
    label: 'Sentiment Analysis',
    category: 'ai',
    icon: 'SA',
    inputs: [{ name: 'input', type: 'string' }],
    outputs: [{ name: 'output', type: 'object' }],
    fields: [
      { key: 'text', label: 'Text', type: 'textarea', placeholder: 'Text to analyze...' }
    ]
  },
  'openai-chat': {
    label: 'OpenAI Chat',
    category: 'ai',
    icon: 'CH',
    inputs: [{ name: 'input', type: 'string' }],
    outputs: [{ name: 'output', type: 'object' }],
    fields: [
      { key: 'systemPrompt', label: 'System Prompt', type: 'textarea', placeholder: 'You are a helpful assistant.' },
      { key: 'message', label: 'Message', type: 'textarea', placeholder: 'Enter message...' },
      { key: 'model', label: 'Model', type: 'select', options: ['gpt-4', 'gpt-3.5-turbo'] }
    ]
  },
  'code-completion': {
    label: 'Code Completion',
    category: 'ai',
    icon: 'CC',
    inputs: [{ name: 'input', type: 'string' }],
    outputs: [{ name: 'output', type: 'object' }],
    fields: [
      { key: 'code', label: 'Code', type: 'textarea', placeholder: 'function hello() {' },
      { key: 'language', label: 'Language', type: 'select', options: ['javascript', 'python', 'typescript', 'java'] }
    ]
  },
  'image-generation': {
    label: 'Image Generation',
    category: 'ai',
    icon: 'IG',
    inputs: [{ name: 'input', type: 'string' }],
    outputs: [{ name: 'output', type: 'object' }],
    fields: [
      { key: 'prompt', label: 'Prompt', type: 'textarea', placeholder: 'Describe the image...' },
      { key: 'model', label: 'Model', type: 'select', options: ['stable-diffusion', 'dall-e-3'] }
    ]
  },
  'rag-query': {
    label: 'RAG Query',
    category: 'ai',
    icon: 'RQ',
    inputs: [{ name: 'input', type: 'string' }],
    outputs: [{ name: 'output', type: 'object' }],
    fields: [
      { key: 'query', label: 'Query', type: 'textarea', placeholder: 'Enter your question...' }
    ]
  },
  // Data Nodes
  'input': {
    label: 'Input',
    category: 'data',
    icon: 'IN',
    inputs: [],
    outputs: [{ name: 'output', type: 'any' }],
    fields: [
      { key: 'value', label: 'Value', type: 'textarea', placeholder: 'Enter input value...' }
    ]
  },
  'output': {
    label: 'Output',
    category: 'data',
    icon: 'OU',
    inputs: [{ name: 'input', type: 'any' }],
    outputs: [],
    fields: []
  },
  'transform': {
    label: 'Transform',
    category: 'data',
    icon: 'TR',
    inputs: [{ name: 'input', type: 'any' }],
    outputs: [{ name: 'output', type: 'any' }],
    fields: [
      { key: 'operation', label: 'Operation', type: 'select', options: ['passthrough', 'uppercase', 'lowercase', 'json-parse', 'json-stringify', 'trim', 'split', 'join', 'template'] },
      { key: 'template', label: 'Template', type: 'input', placeholder: '{{input}} processed' },
      { key: 'delimiter', label: 'Delimiter', type: 'input', placeholder: ',' }
    ]
  },
  'http-request': {
    label: 'HTTP Request',
    category: 'data',
    icon: 'HR',
    inputs: [{ name: 'input', type: 'any' }],
    outputs: [{ name: 'output', type: 'any' }],
    fields: [
      { key: 'url', label: 'URL', type: 'input', placeholder: 'https://api.example.com/data' },
      { key: 'method', label: 'Method', type: 'select', options: ['GET', 'POST', 'PUT', 'DELETE'] }
    ]
  },
  // Logic Nodes
  'condition': {
    label: 'Condition',
    category: 'logic',
    icon: 'IF',
    inputs: [{ name: 'input', type: 'any' }],
    outputs: [{ name: 'output', type: 'object' }],
    fields: [
      { key: 'operator', label: 'Operator', type: 'select', options: ['equals', 'not-equals', 'contains', 'greater-than', 'less-than', 'is-truthy', 'is-empty'] },
      { key: 'value', label: 'Compare Value', type: 'input', placeholder: 'Value to compare...' }
    ]
  },
  'loop': {
    label: 'Loop',
    category: 'logic',
    icon: 'LP',
    inputs: [{ name: 'input', type: 'array' }],
    outputs: [{ name: 'output', type: 'object' }],
    fields: [
      { key: 'maxIterations', label: 'Max Iterations', type: 'input', placeholder: '100' }
    ]
  },
  'merge': {
    label: 'Merge',
    category: 'logic',
    icon: 'MG',
    inputs: [{ name: 'input', type: 'any' }, { name: 'input2', type: 'any' }],
    outputs: [{ name: 'output', type: 'any' }],
    fields: [
      { key: 'strategy', label: 'Strategy', type: 'select', options: ['object', 'array'] }
    ]
  },
  'delay': {
    label: 'Delay',
    category: 'logic',
    icon: 'DL',
    inputs: [{ name: 'input', type: 'any' }],
    outputs: [{ name: 'output', type: 'any' }],
    fields: [
      { key: 'milliseconds', label: 'Delay (ms)', type: 'input', placeholder: '1000' }
    ]
  },
  // Integration Nodes
  'nvidia-inference': {
    label: 'NVIDIA Inference',
    category: 'integration',
    icon: 'NV',
    inputs: [{ name: 'input', type: 'string' }],
    outputs: [{ name: 'output', type: 'object' }],
    fields: [
      { key: 'model', label: 'Model', type: 'input', placeholder: 'Model name...' },
      { key: 'input', label: 'Input', type: 'textarea', placeholder: 'Enter input...' }
    ]
  },
  'financial-data': {
    label: 'Financial Data',
    category: 'integration',
    icon: 'FD',
    inputs: [{ name: 'input', type: 'string' }],
    outputs: [{ name: 'output', type: 'object' }],
    fields: [
      { key: 'symbol', label: 'Symbol', type: 'input', placeholder: 'AAPL' }
    ]
  },
  'webhook': {
    label: 'Webhook',
    category: 'integration',
    icon: 'WH',
    inputs: [{ name: 'input', type: 'any' }],
    outputs: [{ name: 'output', type: 'any' }],
    fields: [
      { key: 'url', label: 'Webhook URL', type: 'input', placeholder: 'https://hooks.example.com/...' }
    ]
  }
};

// ===== Auth Token =====
function getToken() {
  return localStorage.getItem('token') || '';
}

function authHeaders() {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${getToken()}`
  };
}

// ===== Utility =====
function generateId() {
  return 'node_' + (++state.nodeCounter) + '_' + Math.random().toString(36).substr(2, 6);
}

function generateEdgeId() {
  return 'edge_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
}

// ===== Canvas Coordinate Helpers =====
function screenToCanvas(clientX, clientY) {
  const container = document.getElementById('canvasContainer');
  const rect = container.getBoundingClientRect();
  return {
    x: (clientX - rect.left - state.panX) / state.scale,
    y: (clientY - rect.top - state.panY) / state.scale
  };
}

function updateCanvasTransform() {
  const canvas = document.getElementById('workflowCanvas');
  canvas.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.scale})`;
  canvas.style.transformOrigin = '0 0';
}

// ===== Node Rendering =====
function getNodeElement(node) {
  return document.getElementById('node-' + node.nodeId);
}

function renderNode(node) {
  const typeDef = NODE_TYPES[node.type];
  if (!typeDef) return;

  const el = document.createElement('div');
  el.className = 'workflow-node';
  el.id = 'node-' + node.nodeId;
  el.style.left = node.position.x + 'px';
  el.style.top = node.position.y + 'px';

  if (state.selectedNodeId === node.nodeId) {
    el.classList.add('selected');
  }

  // Header
  const header = document.createElement('div');
  header.className = 'node-header';

  const icon = document.createElement('div');
  icon.className = 'node-type-icon node-icon ' + typeDef.category;
  icon.textContent = typeDef.icon;

  const title = document.createElement('div');
  title.className = 'node-title';
  title.textContent = node.label || typeDef.label;

  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'node-delete';
  deleteBtn.innerHTML = '&times;';
  deleteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    deleteNode(node.nodeId);
  });

  header.appendChild(icon);
  header.appendChild(title);
  header.appendChild(deleteBtn);
  el.appendChild(header);

  // Body (config fields)
  if (typeDef.fields && typeDef.fields.length > 0) {
    const body = document.createElement('div');
    body.className = 'node-body';

    for (const field of typeDef.fields) {
      const fieldDiv = document.createElement('div');
      fieldDiv.className = 'node-field';

      const label = document.createElement('label');
      label.textContent = field.label;
      fieldDiv.appendChild(label);

      let input;
      if (field.type === 'textarea') {
        input = document.createElement('textarea');
        input.rows = 2;
      } else if (field.type === 'select') {
        input = document.createElement('select');
        for (const opt of field.options) {
          const option = document.createElement('option');
          option.value = opt;
          option.textContent = opt;
          input.appendChild(option);
        }
      } else {
        input = document.createElement('input');
        input.type = 'text';
      }

      input.placeholder = field.placeholder || '';
      input.value = (node.config && node.config[field.key]) || '';
      input.dataset.field = field.key;
      input.dataset.nodeId = node.nodeId;

      input.addEventListener('input', (e) => {
        const n = state.nodes.find(n => n.nodeId === e.target.dataset.nodeId);
        if (n) {
          if (!n.config) n.config = {};
          n.config[e.target.dataset.field] = e.target.value;
          scheduleAutoSave();
        }
      });

      // Prevent drag when interacting with inputs
      input.addEventListener('mousedown', (e) => e.stopPropagation());

      fieldDiv.appendChild(input);
      body.appendChild(fieldDiv);
    }

    el.appendChild(body);
  }

  // Ports
  const ports = document.createElement('div');
  ports.className = 'node-ports';

  if (typeDef.inputs && typeDef.inputs.length > 0) {
    for (const inp of typeDef.inputs) {
      const port = document.createElement('div');
      port.className = 'node-port input-port';
      port.dataset.nodeId = node.nodeId;
      port.dataset.portName = inp.name;
      port.dataset.portType = 'input';

      const dot = document.createElement('div');
      dot.className = 'port-dot';
      dot.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        // Input ports can be targets — do nothing on mousedown
      });
      dot.addEventListener('mouseup', (e) => {
        e.stopPropagation();
        if (state.isConnecting) {
          completeConnection(node.nodeId, inp.name);
        }
      });

      const label = document.createElement('span');
      label.textContent = inp.name;
      label.style.marginLeft = '10px';

      port.appendChild(dot);
      port.appendChild(label);
      ports.appendChild(port);
    }
  }

  if (typeDef.outputs && typeDef.outputs.length > 0) {
    for (const out of typeDef.outputs) {
      const port = document.createElement('div');
      port.className = 'node-port output-port';
      port.dataset.nodeId = node.nodeId;
      port.dataset.portName = out.name;
      port.dataset.portType = 'output';

      const label = document.createElement('span');
      label.textContent = out.name;
      label.style.marginRight = '10px';

      const dot = document.createElement('div');
      dot.className = 'port-dot';
      dot.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        startConnection(node.nodeId, out.name, e);
      });

      port.appendChild(label);
      port.appendChild(dot);
      ports.appendChild(port);
    }
  }

  el.appendChild(ports);

  // Node drag
  el.addEventListener('mousedown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
    e.preventDefault();
    selectNode(node.nodeId);
    state.isDraggingNode = true;
    state.dragNodeId = node.nodeId;
    const canvasPos = screenToCanvas(e.clientX, e.clientY);
    state.dragOffsetX = canvasPos.x - node.position.x;
    state.dragOffsetY = canvasPos.y - node.position.y;
  });

  return el;
}

function renderAllNodes() {
  const container = document.getElementById('canvasNodes');
  container.innerHTML = '';
  for (const node of state.nodes) {
    const el = renderNode(node);
    if (el) container.appendChild(el);
  }
  updateEmptyState();
}

function updateNodePosition(nodeId) {
  const node = state.nodes.find(n => n.nodeId === nodeId);
  if (!node) return;
  const el = getNodeElement(node);
  if (!el) return;
  el.style.left = node.position.x + 'px';
  el.style.top = node.position.y + 'px';
}

function updateEmptyState() {
  const emptyState = document.getElementById('emptyState');
  emptyState.style.display = state.nodes.length === 0 ? 'block' : 'none';
}

// ===== Edge Rendering =====
function getPortPosition(nodeId, portName, portType) {
  const nodeEl = document.getElementById('node-' + nodeId);
  if (!nodeEl) return null;

  const portDots = nodeEl.querySelectorAll(`.node-port.${portType}-port .port-dot`);
  // Find the matching port
  const portEl = nodeEl.querySelector(`.node-port.${portType}-port[data-port-name="${portName}"] .port-dot`);

  if (!portEl) {
    // Fallback: use first port dot of the type
    const fallback = portDots[0];
    if (!fallback) return null;
    const rect = fallback.getBoundingClientRect();
    const containerRect = document.getElementById('canvasContainer').getBoundingClientRect();
    return {
      x: (rect.left + rect.width / 2 - containerRect.left - state.panX) / state.scale,
      y: (rect.top + rect.height / 2 - containerRect.top - state.panY) / state.scale
    };
  }

  const rect = portEl.getBoundingClientRect();
  const containerRect = document.getElementById('canvasContainer').getBoundingClientRect();
  return {
    x: (rect.left + rect.width / 2 - containerRect.left - state.panX) / state.scale,
    y: (rect.top + rect.height / 2 - containerRect.top - state.panY) / state.scale
  };
}

function renderEdges() {
  const svg = document.getElementById('canvasSvg');
  // Remove existing edges (keep preview)
  const existing = svg.querySelectorAll('path.edge');
  existing.forEach(p => p.remove());

  for (const edge of state.edges) {
    const sourcePos = getPortPosition(edge.source, edge.sourcePort || 'output', 'output');
    const targetPos = getPortPosition(edge.target, edge.targetPort || 'input', 'input');

    if (!sourcePos || !targetPos) continue;

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.classList.add('edge');
    path.dataset.edgeId = edge.edgeId;

    const dx = Math.abs(targetPos.x - sourcePos.x) * 0.5;
    const d = `M ${sourcePos.x} ${sourcePos.y} C ${sourcePos.x + dx} ${sourcePos.y}, ${targetPos.x - dx} ${targetPos.y}, ${targetPos.x} ${targetPos.y}`;
    path.setAttribute('d', d);

    path.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteEdge(edge.edgeId);
    });

    // Style pointer events on the path
    path.style.pointerEvents = 'stroke';

    svg.appendChild(path);
  }
}

function renderConnectionPreview() {
  const svg = document.getElementById('canvasSvg');
  let preview = svg.querySelector('path.edge-preview');

  if (!state.isConnecting) {
    if (preview) preview.remove();
    return;
  }

  if (!preview) {
    preview = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    preview.classList.add('edge-preview');
    svg.appendChild(preview);
  }

  const sourcePos = getPortPosition(state.connectSourceNodeId, state.connectSourcePort, 'output');
  if (!sourcePos) return;

  const containerRect = document.getElementById('canvasContainer').getBoundingClientRect();
  const mouseX = (state.connectMouseX - containerRect.left - state.panX) / state.scale;
  const mouseY = (state.connectMouseY - containerRect.top - state.panY) / state.scale;

  const dx = Math.abs(mouseX - sourcePos.x) * 0.5;
  const d = `M ${sourcePos.x} ${sourcePos.y} C ${sourcePos.x + dx} ${sourcePos.y}, ${mouseX - dx} ${mouseY}, ${mouseX} ${mouseY}`;
  preview.setAttribute('d', d);
}

// ===== Node Operations =====
function addNode(type, x, y) {
  const typeDef = NODE_TYPES[type];
  if (!typeDef) return;

  const node = {
    nodeId: generateId(),
    type: type,
    label: typeDef.label,
    position: { x, y },
    config: {},
    inputs: typeDef.inputs || [],
    outputs: typeDef.outputs || []
  };

  state.nodes.push(node);
  renderAllNodes();
  renderEdges();
  selectNode(node.nodeId);
  scheduleAutoSave();
  return node;
}

function deleteNode(nodeId) {
  state.nodes = state.nodes.filter(n => n.nodeId !== nodeId);
  state.edges = state.edges.filter(e => e.source !== nodeId && e.target !== nodeId);
  if (state.selectedNodeId === nodeId) state.selectedNodeId = null;
  renderAllNodes();
  renderEdges();
  scheduleAutoSave();
}

function selectNode(nodeId) {
  state.selectedNodeId = nodeId;
  document.querySelectorAll('.workflow-node').forEach(el => el.classList.remove('selected'));
  if (nodeId) {
    const el = document.getElementById('node-' + nodeId);
    if (el) el.classList.add('selected');
  }
}

// ===== Edge Operations =====
function startConnection(nodeId, portName, event) {
  state.isConnecting = true;
  state.connectSourceNodeId = nodeId;
  state.connectSourcePort = portName;
  state.connectMouseX = event.clientX;
  state.connectMouseY = event.clientY;
}

function completeConnection(targetNodeId, targetPortName) {
  if (!state.isConnecting) return;
  if (state.connectSourceNodeId === targetNodeId) {
    // Can't connect to self
    cancelConnection();
    return;
  }

  // Check for duplicate edge
  const exists = state.edges.some(e =>
    e.source === state.connectSourceNodeId &&
    e.sourcePort === state.connectSourcePort &&
    e.target === targetNodeId &&
    e.targetPort === targetPortName
  );

  if (!exists) {
    state.edges.push({
      edgeId: generateEdgeId(),
      source: state.connectSourceNodeId,
      sourcePort: state.connectSourcePort,
      target: targetNodeId,
      targetPort: targetPortName
    });
    renderEdges();
    scheduleAutoSave();
  }

  cancelConnection();
}

function cancelConnection() {
  state.isConnecting = false;
  state.connectSourceNodeId = null;
  state.connectSourcePort = null;
  renderConnectionPreview();
}

function deleteEdge(edgeId) {
  state.edges = state.edges.filter(e => e.edgeId !== edgeId);
  renderEdges();
  scheduleAutoSave();
}

// ===== Drag & Drop from Sidebar =====
function initDragDrop() {
  const items = document.querySelectorAll('.component-item[draggable="true"]');
  const preview = document.getElementById('dragPreview');
  const container = document.getElementById('canvasContainer');

  items.forEach(item => {
    item.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', item.dataset.type);
      e.dataTransfer.effectAllowed = 'copy';

      // Show custom preview
      preview.textContent = item.querySelector('.node-name').textContent;
      preview.style.display = 'block';

      // Use a transparent drag image
      const img = new Image();
      img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
      e.dataTransfer.setDragImage(img, 0, 0);
    });

    item.addEventListener('drag', (e) => {
      if (e.clientX === 0 && e.clientY === 0) return;
      preview.style.left = (e.clientX + 12) + 'px';
      preview.style.top = (e.clientY + 12) + 'px';
    });

    item.addEventListener('dragend', () => {
      preview.style.display = 'none';
    });
  });

  container.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });

  container.addEventListener('drop', (e) => {
    e.preventDefault();
    preview.style.display = 'none';

    const type = e.dataTransfer.getData('text/plain');
    if (!type || !NODE_TYPES[type]) return;

    const pos = screenToCanvas(e.clientX, e.clientY);
    addNode(type, pos.x - 100, pos.y - 30);
  });
}

// ===== Canvas Panning & Zooming =====
function initCanvasInteraction() {
  const container = document.getElementById('canvasContainer');

  // Pan with middle mouse or when clicking on empty canvas
  container.addEventListener('mousedown', (e) => {
    // Only pan if clicking on the canvas background (not on a node)
    if (e.target === container || e.target.classList.contains('canvas-bg') ||
        e.target.classList.contains('canvas-nodes') || e.target.id === 'canvasContainer') {
      state.isPanning = true;
      state.panStartX = e.clientX - state.panX;
      state.panStartY = e.clientY - state.panY;
      container.style.cursor = 'grabbing';

      // Deselect node
      selectNode(null);
    }
  });

  document.addEventListener('mousemove', (e) => {
    // Node dragging
    if (state.isDraggingNode && state.dragNodeId) {
      const pos = screenToCanvas(e.clientX, e.clientY);
      const node = state.nodes.find(n => n.nodeId === state.dragNodeId);
      if (node) {
        node.position.x = Math.round(pos.x - state.dragOffsetX);
        node.position.y = Math.round(pos.y - state.dragOffsetY);
        updateNodePosition(node.nodeId);
        renderEdges();
      }
      return;
    }

    // Connection preview
    if (state.isConnecting) {
      state.connectMouseX = e.clientX;
      state.connectMouseY = e.clientY;
      renderConnectionPreview();
      return;
    }

    // Canvas panning
    if (state.isPanning) {
      state.panX = e.clientX - state.panStartX;
      state.panY = e.clientY - state.panStartY;
      updateCanvasTransform();
    }
  });

  document.addEventListener('mouseup', (e) => {
    if (state.isDraggingNode) {
      state.isDraggingNode = false;
      state.dragNodeId = null;
      scheduleAutoSave();
    }

    if (state.isConnecting) {
      cancelConnection();
    }

    if (state.isPanning) {
      state.isPanning = false;
      container.style.cursor = '';
    }
  });

  // Zoom with scroll wheel
  container.addEventListener('wheel', (e) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.05 : 0.05;
    const newScale = Math.max(0.3, Math.min(2, state.scale + delta));

    // Zoom toward mouse position
    const rect = container.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    state.panX = mouseX - (mouseX - state.panX) * (newScale / state.scale);
    state.panY = mouseY - (mouseY - state.panY) * (newScale / state.scale);
    state.scale = newScale;

    updateCanvasTransform();
    renderEdges();
  }, { passive: false });

  // Zoom buttons
  document.getElementById('btnZoomIn').addEventListener('click', () => {
    state.scale = Math.min(2, state.scale + 0.1);
    updateCanvasTransform();
    renderEdges();
  });

  document.getElementById('btnZoomOut').addEventListener('click', () => {
    state.scale = Math.max(0.3, state.scale - 0.1);
    updateCanvasTransform();
    renderEdges();
  });

  document.getElementById('btnFitView').addEventListener('click', fitView);
}

function fitView() {
  if (state.nodes.length === 0) {
    state.panX = 0;
    state.panY = 0;
    state.scale = 1;
    updateCanvasTransform();
    return;
  }

  const container = document.getElementById('canvasContainer');
  const rect = container.getBoundingClientRect();

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const node of state.nodes) {
    minX = Math.min(minX, node.position.x);
    minY = Math.min(minY, node.position.y);
    maxX = Math.max(maxX, node.position.x + 240);
    maxY = Math.max(maxY, node.position.y + 160);
  }

  const contentWidth = maxX - minX + 80;
  const contentHeight = maxY - minY + 80;

  const scaleX = rect.width / contentWidth;
  const scaleY = rect.height / contentHeight;
  state.scale = Math.min(1, Math.min(scaleX, scaleY) * 0.9);

  state.panX = (rect.width - contentWidth * state.scale) / 2 - minX * state.scale + 40;
  state.panY = (rect.height - contentHeight * state.scale) / 2 - minY * state.scale + 40;

  updateCanvasTransform();
  renderEdges();
}

// ===== Sidebar =====
function toggleGroup(headerEl) {
  headerEl.classList.toggle('collapsed');
  const items = headerEl.nextElementSibling;
  items.classList.toggle('hidden');
}

function initSearch() {
  const searchInput = document.getElementById('componentSearch');
  searchInput.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase();
    const items = document.querySelectorAll('.component-item');
    items.forEach(item => {
      const name = item.querySelector('.node-name').textContent.toLowerCase();
      const desc = item.querySelector('.node-desc').textContent.toLowerCase();
      const match = name.includes(query) || desc.includes(query);
      item.style.display = match ? '' : 'none';
    });

    // Show all groups when searching
    if (query) {
      document.querySelectorAll('.component-group-items').forEach(g => g.classList.remove('hidden'));
      document.querySelectorAll('.component-group-header').forEach(h => h.classList.remove('collapsed'));
    }
  });
}

// ===== Auto-Save =====
function scheduleAutoSave() {
  if (state.autoSaveTimer) clearTimeout(state.autoSaveTimer);
  const indicator = document.getElementById('autoSaveIndicator');
  indicator.classList.add('saving');
  document.getElementById('autoSaveText').textContent = 'Saving...';

  state.autoSaveTimer = setTimeout(() => {
    performAutoSave();
  }, 1500);
}

async function performAutoSave() {
  const indicator = document.getElementById('autoSaveIndicator');

  try {
    if (state.workflowId) {
      await fetch(`/api/workflows/${state.workflowId}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({
          name: document.getElementById('workflowName').value || 'Untitled',
          nodes: state.nodes,
          edges: state.edges
        })
      });
    }
    // If no workflowId, save locally
    localStorage.setItem('workflow_draft', JSON.stringify({
      name: document.getElementById('workflowName').value,
      nodes: state.nodes,
      edges: state.edges
    }));

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    document.getElementById('autoSaveText').textContent = `Auto Saved: ${timeStr}`;
    indicator.classList.remove('saving');
  } catch (error) {
    console.error('Auto-save failed:', error);
    document.getElementById('autoSaveText').textContent = 'Save failed';
    indicator.classList.remove('saving');
  }
}

// ===== Workflow Execution =====
async function runWorkflow() {
  if (state.nodes.length === 0) {
    alert('Add some nodes to the workflow before running.');
    return;
  }

  const runBtn = document.getElementById('btnRun');
  runBtn.disabled = true;
  runBtn.textContent = 'Running...';

  // Show outcome panel
  openOutcomePanel();

  // Mark all nodes as running
  document.querySelectorAll('.workflow-node').forEach(el => {
    el.classList.remove('completed', 'failed');
    el.classList.add('running');
  });

  // Show running status
  const content = document.getElementById('runOutcomeContent');
  content.innerHTML = '<div class="run-status running"><span class="status-dot"></span> Running workflow...</div>';

  try {
    let result;

    if (state.workflowId) {
      // Run via API
      const response = await fetch(`/api/workflows/${state.workflowId}/run`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ input: {} })
      });
      result = await response.json();
    } else {
      // Run locally (simulate)
      result = await simulateLocalRun();
    }

    state.lastRunResult = result;
    displayRunOutcome(result);

    // Update node visual states
    if (result.nodeResults) {
      for (const nr of result.nodeResults) {
        const el = document.getElementById('node-' + nr.nodeId);
        if (el) {
          el.classList.remove('running');
          el.classList.add(nr.status === 'completed' ? 'completed' : 'failed');
        }
      }
    }
  } catch (error) {
    console.error('Workflow execution failed:', error);
    content.innerHTML = `<div class="run-status failed"><span class="status-dot"></span> Execution failed: ${error.message}</div>`;
    document.querySelectorAll('.workflow-node').forEach(el => {
      el.classList.remove('running');
      el.classList.add('failed');
    });
  } finally {
    runBtn.disabled = false;
    runBtn.textContent = 'Run';
  }
}

async function simulateLocalRun() {
  // Simple local simulation for when not connected to backend
  const nodeResults = [];
  const startTime = Date.now();

  for (const node of state.nodes) {
    const start = Date.now();
    await new Promise(r => setTimeout(r, 200 + Math.random() * 300));

    nodeResults.push({
      nodeId: node.nodeId,
      status: 'completed',
      output: {
        message: `Simulated output from ${node.label || node.type}`,
        config: node.config
      },
      startedAt: new Date(start),
      completedAt: new Date(),
      duration: Date.now() - start
    });
  }

  return {
    status: 'completed',
    nodeResults,
    output: nodeResults.length > 0 ? nodeResults[nodeResults.length - 1].output : null,
    error: null,
    duration: Date.now() - startTime
  };
}

function displayRunOutcome(result) {
  const content = document.getElementById('runOutcomeContent');
  let html = '';

  // Status banner
  const statusClass = result.status || 'completed';
  const statusText = result.status === 'completed' ? 'Workflow completed successfully' :
                     result.status === 'failed' ? 'Workflow execution failed' : 'Running...';
  html += `<div class="run-status ${statusClass}"><span class="status-dot"></span> ${statusText}</div>`;

  // Node results
  if (result.nodeResults && result.nodeResults.length > 0) {
    for (const nr of result.nodeResults) {
      const node = state.nodes.find(n => n.nodeId === nr.nodeId);
      const nodeName = node ? (node.label || node.type) : nr.nodeId;

      html += `
        <div class="node-result-card">
          <div class="node-result-header" onclick="this.nextElementSibling.classList.toggle('hidden')">
            <span class="result-node-name">${nodeName}</span>
            <span class="result-status ${nr.status}">${nr.status}</span>
          </div>
          <div class="node-result-body">
            <pre>${JSON.stringify(nr.output, null, 2) || nr.error || 'No output'}</pre>
          </div>
        </div>
      `;
    }
  }

  // Duration
  if (result.duration) {
    html += `<div class="run-duration">Completed in ${result.duration}ms</div>`;
  }

  // Error
  if (result.error) {
    html += `<div class="run-status failed"><span class="status-dot"></span> ${result.error}</div>`;
  }

  content.innerHTML = html;
}

// ===== Right Panel =====
function openOutcomePanel() {
  document.getElementById('rightPanel').classList.add('open');
}

function closeOutcomePanel() {
  document.getElementById('rightPanel').classList.remove('open');
}

// ===== Clear Canvas =====
function clearCanvas() {
  if (state.nodes.length === 0) return;
  if (!confirm('Clear all nodes and connections?')) return;

  state.nodes = [];
  state.edges = [];
  state.selectedNodeId = null;
  renderAllNodes();
  renderEdges();
  scheduleAutoSave();
}

// ===== Load Draft =====
function loadDraft() {
  try {
    const draft = localStorage.getItem('workflow_draft');
    if (draft) {
      const data = JSON.parse(draft);
      if (data.nodes && data.nodes.length > 0) {
        state.nodes = data.nodes;
        state.edges = data.edges || [];
        document.getElementById('workflowName').value = data.name || 'Untitled';

        // Update node counter
        for (const node of state.nodes) {
          const match = node.nodeId.match(/node_(\d+)_/);
          if (match) {
            state.nodeCounter = Math.max(state.nodeCounter, parseInt(match[1]));
          }
        }

        renderAllNodes();
        renderEdges();
        fitView();
      }
    }
  } catch (error) {
    console.error('Failed to load draft:', error);
  }
}

// ===== Keyboard Shortcuts =====
function initKeyboard() {
  document.addEventListener('keydown', (e) => {
    // Delete selected node
    if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedNodeId) {
      // Don't delete if focused on an input
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      deleteNode(state.selectedNodeId);
    }

    // Escape to cancel connection or deselect
    if (e.key === 'Escape') {
      if (state.isConnecting) {
        cancelConnection();
      } else {
        selectNode(null);
      }
    }
  });
}

// ===== Initialize =====
document.addEventListener('DOMContentLoaded', () => {
  initDragDrop();
  initCanvasInteraction();
  initSearch();
  initKeyboard();

  // Button handlers
  document.getElementById('btnRun').addEventListener('click', runWorkflow);
  document.getElementById('btnClear').addEventListener('click', clearCanvas);
  document.getElementById('btnToggleOutcome').addEventListener('click', () => {
    const panel = document.getElementById('rightPanel');
    panel.classList.toggle('open');
  });
  document.getElementById('btnShowOutcome').addEventListener('click', openOutcomePanel);
  document.getElementById('btnClosePanel').addEventListener('click', closeOutcomePanel);

  // Workflow name change triggers auto-save
  document.getElementById('workflowName').addEventListener('input', scheduleAutoSave);

  // Load any saved draft
  loadDraft();

  updateEmptyState();
  updateCanvasTransform();
});
