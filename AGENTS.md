# AI Agent Deployment System

A comprehensive system for deploying and managing AI agents that get work done. This system provides 16 featured agents across 9 categories, each specialized for different tasks.

## Features

- **16 Featured Agents**: Pre-configured agents ready to deploy
- **9 Categories**: Organized by function (Project Management, Analysis, Finance, etc.)
- **REST API**: Complete API for agent management and execution
- **Web UI**: Beautiful, responsive interface for browsing and deploying agents
- **Search & Filter**: Find agents by name, description, capabilities, or category
- **Real-time Execution**: Execute agent tasks with live results
- **Extensible**: Easy to add new agents and capabilities

## Quick Start

### 1. Installation

Dependencies are already installed. If needed:
```bash
npm install
```

### 2. Configuration

Set the required API keys in your `.env` file:
```env
# Core AI (required for most agents)
OPENAI_API_KEY=your_openai_key

# Optional - for specific agents
LINEAR_API_KEY=your_linear_key
GITHUB_TOKEN=your_github_token
YOUTUBE_API_KEY=your_youtube_key
CONFLUENCE_API_TOKEN=your_confluence_token
CONFLUENCE_DOMAIN=your_domain.atlassian.net
COINMARKETCAP_API_KEY=your_coinmarketcap_key
SEARCH_API_KEY=your_search_key
NEWS_API_KEY=your_news_key
ZOOM_API_KEY=your_zoom_key
CALENDAR_API_KEY=your_calendar_key
CLICKUP_API_KEY=your_clickup_key
JIRA_API_TOKEN=your_jira_token
JIRA_DOMAIN=your_domain.atlassian.net
```

### 3. Start the Server

```bash
npm start
```

### 4. Access the Agent Dashboard

Open your browser and navigate to:
```
http://localhost:3000/dashboard/agents.html
```

## Available Agents

### Project Management (4 agents)
- **Linear Management Agent** - Issue tracking for developers and PMs
- **Github Management Agent** - GitHub issue and PR management
- **ClickUp Project Management Agent** - Task and workspace management
- **JIRA Project Management Agent** - Agile project management with JQL

### Content Analysis (1 agent)
- **YouTube Analyst Agent** - Video analysis with timestamps and insights

### Knowledge Management (1 agent)
- **Confluence Knowledge Management Agent** - Documentation and knowledge base management

### Finance (1 agent)
- **Crypto Tracker Agent** - Real-time cryptocurrency tracking and analysis

### Information Retrieval (2 agents)
- **Web Search Agent** - Comprehensive web search and fact verification
- **News Agent** - News aggregation and analysis

### Productivity (1 agent)
- **Calendar & Zoom Meeting Agent** - Meeting scheduling and management

### Analysis (4 agents)
- **Reasoning Agent** - Logic-driven problem solving
- **Summary Agent** - Text summarization and key point extraction
- **Sentiment Analysis Agent** - Emotion and sentiment detection
- **Named Entity Recognizer** - Extract entities from text

### General Purpose (1 agent)
- **Custom Agent** - Versatile agent for various tasks

### Safety & Moderation (1 agent)
- **Moderation Agent** - Content safety and compliance checking

## API Endpoints

### Get All Agents
```http
GET /api/agents
```

Response:
```json
{
  "success": true,
  "agents": [...],
  "stats": {
    "total": 16,
    "featured": 16,
    "active": 16
  }
}
```

### Get Featured Agents
```http
GET /api/agents/featured
```

### Get Agent by ID
```http
GET /api/agents/:id
```

### Search Agents
```http
GET /api/agents/search/:query
```

### Get Agents by Category
```http
GET /api/agents/category/:category
```

Categories: `project-management`, `content-analysis`, `knowledge-management`, `finance`, `information-retrieval`, `productivity`, `analysis`, `general`, `safety`

### Get All Categories
```http
GET /api/agents/categories/all
```

### Execute Agent Task
```http
POST /api/agents/:id/execute
Authorization: Bearer <token>
Content-Type: application/json

{
  "task": {
    "input": "Your task input here"
  },
  "config": {
    "model": "gpt-4",
    "temperature": 0.7
  }
}
```

Response:
```json
{
  "success": true,
  "result": "Agent output",
  "executionTime": 1234,
  "agentId": "reasoning-agent",
  "agentName": "Reasoning Agent"
}
```

### Get Agent Statistics
```http
GET /api/agents/stats/overview
```

## Usage Examples

### Example 1: Using the Reasoning Agent

**Via Web UI:**
1. Navigate to `/dashboard/agents.html`
2. Click on "Reasoning Agent"
3. Click "Deploy"
4. Enter your problem: "Should I invest in renewable energy stocks given current market conditions?"
5. Click "Run Agent"

**Via API:**
```javascript
const response = await fetch('/api/agents/reasoning-agent/execute', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer YOUR_TOKEN',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    task: {
      input: 'Should I invest in renewable energy stocks given current market conditions?'
    }
  })
});

const result = await response.json();
console.log(result.result);
```

### Example 2: Using the Summary Agent

```javascript
const summaryTask = {
  input: `Very long article text here...`
};

const response = await fetch('/api/agents/summary-agent/execute', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer YOUR_TOKEN',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({ task: summaryTask })
});

const result = await response.json();
console.log('Summary:', result.result);
```

### Example 3: Searching for Agents

```javascript
const response = await fetch('/api/agents/search/project management');
const data = await response.json();

console.log(`Found ${data.count} agents:`);
data.agents.forEach(agent => {
  console.log(`- ${agent.name}: ${agent.description}`);
});
```

## Architecture

### Directory Structure

```
agents/
├── registry.js       # Agent definitions and registry
└── executor.js       # Agent execution engine

dashboard/
└── agents.html       # Web UI for agents

test-agents.js        # Test suite
```

### Agent Registry

The registry (`agents/registry.js`) contains:
- Agent definitions with metadata
- Category definitions
- Search and filter functions
- Statistics and analytics

Each agent has:
- `id`: Unique identifier
- `name`: Display name
- `category`: Category classification
- `description`: Detailed description
- `capabilities`: List of capabilities
- `requiredKeys`: Required API keys
- `tools`: Available tools
- `version`: Version number
- `status`: Active/inactive status
- `icon`: Emoji icon

### Agent Executor

The executor (`agents/executor.js`) handles:
- Agent lifecycle management
- Task execution
- Context tracking
- Error handling
- Logging and metrics

Each execution creates an `AgentExecutionContext` that tracks:
- Execution time
- Logs
- Results
- User ID
- Configuration

## Adding New Agents

To add a new agent:

1. **Define the agent in `agents/registry.js`:**

```javascript
{
  id: 'my-new-agent',
  name: 'My New Agent',
  category: 'analysis',
  description: 'What this agent does',
  featured: true,
  capabilities: [
    'Capability 1',
    'Capability 2'
  ],
  requiredKeys: ['OPENAI_API_KEY'],
  tools: ['tool1', 'tool2'],
  version: '1.0.0',
  status: 'active',
  icon: '🚀'
}
```

2. **Create an executor in `agents/executor.js`:**

```javascript
class MyNewAgentExecutor extends BaseAgentExecutor {
  async execute(task) {
    this.context.log('Starting my new agent task');

    // Your implementation here
    const result = await this.callOpenAI(messages);

    this.context.addResult({ output: result });
    this.context.log('Task completed');

    return {
      success: true,
      result,
      executionTime: this.context.getExecutionTime()
    };
  }
}
```

3. **Register the executor:**

```javascript
const executorMap = {
  'my-new-agent': MyNewAgentExecutor,
  // ... other executors
};
```

## Testing

Run the test suite:
```bash
node test-agents.js
```

This will test:
- Agent registry functions
- Search and filtering
- Category management
- Statistics
- Agent execution (if API keys are configured)

## Security

- All agent execution endpoints require authentication
- API keys are stored securely in environment variables
- Input validation on all endpoints
- Rate limiting applied
- Execution context isolation

## Performance

- Agent execution is asynchronous
- Results are cached where appropriate
- Parallel execution support
- Timeout protection
- Memory-efficient streaming for large results

## Troubleshooting

### Agent execution fails with "Missing required API key"
- Check that all required API keys are set in `.env`
- Each agent lists its required keys in the UI and API

### "Authentication required" error
- Include a valid JWT token in the Authorization header
- Register/login first to get a token

### Agent returns unexpected results
- Check the task input format
- Review agent capabilities to ensure it matches your use case
- Check execution logs in the response context

### UI not loading agents
- Ensure the server is running
- Check browser console for errors
- Verify API endpoints are accessible

## Next Steps

1. Configure API keys for agents you want to use
2. Explore the web UI at `/dashboard/agents.html`
3. Try executing different agents with sample tasks
4. Build integrations using the REST API
5. Create custom agents for your specific needs

## Support

For issues or questions:
- Check the logs: `pm2 logs ai-dashboard`
- Review the test output: `node test-agents.js`
- Check API health: `GET /api/agents`

---

**Built with modern AI technology for enterprise-grade agent deployment** 🚀
