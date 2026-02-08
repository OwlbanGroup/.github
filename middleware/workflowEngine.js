/**
 * Workflow Execution Engine
 * Processes workflow node graphs by topologically sorting and executing nodes
 */

const axios = require('axios');

// Node type definitions with their execution logic
const NODE_EXECUTORS = {
  // --- Data Nodes ---
  'input': async (config, inputs) => {
    return config.value !== undefined ? config.value : (config.defaultValue || '');
  },

  'output': async (config, inputs) => {
    return inputs.input !== undefined ? inputs.input : null;
  },

  'transform': async (config, inputs) => {
    const data = inputs.input;
    const operation = config.operation || 'passthrough';

    switch (operation) {
      case 'uppercase':
        return typeof data === 'string' ? data.toUpperCase() : data;
      case 'lowercase':
        return typeof data === 'string' ? data.toLowerCase() : data;
      case 'json-parse':
        return typeof data === 'string' ? JSON.parse(data) : data;
      case 'json-stringify':
        return JSON.stringify(data, null, 2);
      case 'trim':
        return typeof data === 'string' ? data.trim() : data;
      case 'split':
        return typeof data === 'string' ? data.split(config.delimiter || ',') : [data];
      case 'join':
        return Array.isArray(data) ? data.join(config.delimiter || ', ') : String(data);
      case 'template':
        return (config.template || '{{input}}').replace(/\{\{input\}\}/g, String(data));
      default:
        return data;
    }
  },

  'http-request': async (config, inputs) => {
    const url = config.url || inputs.url;
    if (!url) throw new Error('URL is required for HTTP request node');

    const method = (config.method || 'GET').toUpperCase();
    const headers = config.headers || {};
    const body = config.body || inputs.input;

    const response = await axios({
      method,
      url,
      headers,
      data: method !== 'GET' ? body : undefined,
      timeout: 30000
    });

    return response.data;
  },

  // --- AI Nodes ---
  'text-generation': async (config, inputs) => {
    const prompt = inputs.input || config.prompt || '';
    // Simulate text generation (in production, calls HuggingFace API)
    return {
      generated_text: `[AI Generated] Response to: "${prompt.substring(0, 100)}..."`,
      model: config.model || 'gpt2',
      tokens: Math.floor(Math.random() * 100) + 20
    };
  },

  'sentiment-analysis': async (config, inputs) => {
    const text = inputs.input || config.text || '';
    // Simulate sentiment analysis
    const sentiments = ['POSITIVE', 'NEGATIVE', 'NEUTRAL'];
    const scores = [0.85, 0.72, 0.91];
    const idx = Math.floor(Math.random() * 3);
    return {
      text: text.substring(0, 200),
      label: sentiments[idx],
      score: scores[idx]
    };
  },

  'code-completion': async (config, inputs) => {
    const code = inputs.input || config.code || '';
    return {
      original: code,
      completion: `${code}\n  // AI-generated completion\n  return result;`,
      language: config.language || 'javascript'
    };
  },

  'openai-chat': async (config, inputs) => {
    const message = inputs.input || config.message || '';
    const systemPrompt = config.systemPrompt || 'You are a helpful assistant.';
    // Simulate OpenAI chat
    return {
      role: 'assistant',
      content: `[AI Chat] In response to "${message.substring(0, 80)}": This is a simulated response from the workflow engine.`,
      model: config.model || 'gpt-4'
    };
  },

  'image-generation': async (config, inputs) => {
    const prompt = inputs.input || config.prompt || '';
    return {
      prompt: prompt,
      status: 'generated',
      imageUrl: `https://placeholder.co/512x512?text=${encodeURIComponent(prompt.substring(0, 30))}`,
      model: config.model || 'stable-diffusion'
    };
  },

  'rag-query': async (config, inputs) => {
    const query = inputs.input || config.query || '';
    return {
      query: query,
      answer: `[RAG] Based on retrieved context for "${query.substring(0, 80)}": Simulated RAG response.`,
      sources: ['knowledge-base-doc-1', 'knowledge-base-doc-2'],
      confidence: 0.87
    };
  },

  // --- Logic Nodes ---
  'condition': async (config, inputs) => {
    const value = inputs.input;
    const operator = config.operator || 'equals';
    const compareValue = config.value;

    let result = false;
    switch (operator) {
      case 'equals':
        result = String(value) === String(compareValue);
        break;
      case 'not-equals':
        result = String(value) !== String(compareValue);
        break;
      case 'contains':
        result = String(value).includes(String(compareValue));
        break;
      case 'greater-than':
        result = Number(value) > Number(compareValue);
        break;
      case 'less-than':
        result = Number(value) < Number(compareValue);
        break;
      case 'is-truthy':
        result = !!value;
        break;
      case 'is-empty':
        result = !value || (typeof value === 'string' && value.trim() === '');
        break;
      default:
        result = !!value;
    }

    return { result, branch: result ? 'true' : 'false', value };
  },

  'loop': async (config, inputs) => {
    const items = Array.isArray(inputs.input) ? inputs.input : [inputs.input];
    const maxIterations = config.maxIterations || 100;
    const limited = items.slice(0, maxIterations);
    return {
      items: limited,
      count: limited.length,
      truncated: items.length > maxIterations
    };
  },

  'merge': async (config, inputs) => {
    // Merge all inputs into a single object or array
    const strategy = config.strategy || 'object';
    if (strategy === 'array') {
      return Object.values(inputs);
    }
    return { ...inputs };
  },

  'delay': async (config, inputs) => {
    const ms = Math.min(config.milliseconds || 1000, 10000); // Max 10s
    await new Promise(resolve => setTimeout(resolve, ms));
    return inputs.input;
  },

  // --- Integration Nodes ---
  'nvidia-inference': async (config, inputs) => {
    const input = inputs.input || config.input || '';
    return {
      output: `[NVIDIA] Inference result for: "${String(input).substring(0, 80)}"`,
      model: config.model || 'default',
      usage: { tokens: Math.floor(Math.random() * 200) + 50 }
    };
  },

  'financial-data': async (config, inputs) => {
    const symbol = config.symbol || inputs.input || 'AAPL';
    return {
      symbol: String(symbol).toUpperCase(),
      price: { current: (Math.random() * 300 + 50).toFixed(2) },
      change: ((Math.random() - 0.5) * 10).toFixed(2),
      volume: Math.floor(Math.random() * 50000000),
      source: 'workflow-engine-mock'
    };
  },

  'webhook': async (config, inputs) => {
    const url = config.url;
    if (!url) throw new Error('Webhook URL is required');

    const payload = inputs.input || config.payload || {};
    const response = await axios.post(url, payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 15000
    });
    return response.data;
  }
};

/**
 * Build adjacency list and compute in-degrees for topological sort
 */
function buildGraph(nodes, edges) {
  const adjacency = {};
  const inDegree = {};
  const nodeMap = {};

  for (const node of nodes) {
    adjacency[node.nodeId] = [];
    inDegree[node.nodeId] = 0;
    nodeMap[node.nodeId] = node;
  }

  for (const edge of edges) {
    if (adjacency[edge.source]) {
      adjacency[edge.source].push({
        target: edge.target,
        sourcePort: edge.sourcePort || 'output',
        targetPort: edge.targetPort || 'input'
      });
    }
    if (inDegree[edge.target] !== undefined) {
      inDegree[edge.target]++;
    }
  }

  return { adjacency, inDegree, nodeMap };
}

/**
 * Topological sort using Kahn's algorithm
 */
function topologicalSort(nodes, edges) {
  const { adjacency, inDegree, nodeMap } = buildGraph(nodes, edges);
  const queue = [];
  const sorted = [];

  // Start with nodes that have no incoming edges
  for (const nodeId of Object.keys(inDegree)) {
    if (inDegree[nodeId] === 0) {
      queue.push(nodeId);
    }
  }

  while (queue.length > 0) {
    const current = queue.shift();
    sorted.push(current);

    for (const neighbor of adjacency[current]) {
      inDegree[neighbor.target]--;
      if (inDegree[neighbor.target] === 0) {
        queue.push(neighbor.target);
      }
    }
  }

  // Check for cycles
  if (sorted.length !== nodes.length) {
    throw new Error('Workflow contains a cycle — cannot execute');
  }

  return sorted;
}

/**
 * Execute a workflow
 * @param {Object} workflow - The workflow document (nodes, edges)
 * @param {Object} initialInput - Initial input data for the workflow
 * @returns {Object} - Execution results
 */
async function executeWorkflow(workflow, initialInput = {}) {
  const { nodes, edges } = workflow;

  if (!nodes || nodes.length === 0) {
    throw new Error('Workflow has no nodes to execute');
  }

  // Topological sort
  const executionOrder = topologicalSort(nodes, edges);
  const { adjacency, nodeMap } = buildGraph(nodes, edges);

  // Build reverse edge map: for each node, which nodes feed into it and on which port
  const inputMap = {};
  for (const edge of edges) {
    if (!inputMap[edge.target]) {
      inputMap[edge.target] = [];
    }
    inputMap[edge.target].push({
      source: edge.source,
      sourcePort: edge.sourcePort || 'output',
      targetPort: edge.targetPort || 'input'
    });
  }

  // Store outputs per node
  const nodeOutputs = {};
  const nodeResults = [];

  for (const nodeId of executionOrder) {
    const node = nodeMap[nodeId];
    if (!node) continue;

    const result = {
      nodeId,
      status: 'running',
      output: null,
      error: null,
      startedAt: new Date(),
      completedAt: null,
      duration: 0
    };

    try {
      // Gather inputs from upstream nodes
      const inputs = {};
      const incomingEdges = inputMap[nodeId] || [];

      if (incomingEdges.length === 0 && node.type === 'input') {
        // Root input node — use initial workflow input
        inputs.input = initialInput.value !== undefined ? initialInput.value : initialInput;
      } else {
        for (const edge of incomingEdges) {
          const sourceOutput = nodeOutputs[edge.source];
          inputs[edge.targetPort] = sourceOutput;
        }
      }

      // Execute the node
      const executor = NODE_EXECUTORS[node.type];
      if (!executor) {
        throw new Error(`Unknown node type: ${node.type}`);
      }

      const output = await executor(node.config || {}, inputs);
      nodeOutputs[nodeId] = output;

      result.status = 'completed';
      result.output = output;
      result.completedAt = new Date();
      result.duration = result.completedAt - result.startedAt;
    } catch (error) {
      result.status = 'failed';
      result.error = error.message;
      result.completedAt = new Date();
      result.duration = result.completedAt - result.startedAt;
      nodeOutputs[nodeId] = null;
    }

    nodeResults.push(result);
  }

  // Find output nodes to determine final result
  const outputNodes = nodes.filter(n => n.type === 'output');
  let finalOutput = null;

  if (outputNodes.length > 0) {
    finalOutput = outputNodes.length === 1
      ? nodeOutputs[outputNodes[0].nodeId]
      : outputNodes.reduce((acc, n) => {
          acc[n.label || n.nodeId] = nodeOutputs[n.nodeId];
          return acc;
        }, {});
  } else {
    // Use the last executed node's output
    const lastNodeId = executionOrder[executionOrder.length - 1];
    finalOutput = nodeOutputs[lastNodeId];
  }

  const hasFailures = nodeResults.some(r => r.status === 'failed');

  return {
    status: hasFailures ? 'failed' : 'completed',
    nodeResults,
    output: finalOutput,
    error: hasFailures
      ? nodeResults.filter(r => r.status === 'failed').map(r => `${r.nodeId}: ${r.error}`).join('; ')
      : null
  };
}

module.exports = {
  executeWorkflow,
  topologicalSort,
  NODE_EXECUTORS
};
