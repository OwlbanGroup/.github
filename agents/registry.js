/**
 * Agent Registry - Central registry for all available AI agents
 */

const agents = [
  {
    id: 'linear-management',
    name: 'Linear Management Agent',
    category: 'project-management',
    description: 'A helper agent to make issue tracking easier for developers and PMs.',
    featured: true,
    capabilities: [
      'Create and manage Linear issues',
      'Search and filter issues',
      'Update issue status and assignees',
      'Track project progress',
      'Generate sprint reports'
    ],
    requiredKeys: ['LINEAR_API_KEY'],
    tools: ['linear-api', 'issue-tracker', 'project-analyzer'],
    version: '1.0.0',
    status: 'active',
    icon: '📋'
  },
  {
    id: 'github-management',
    name: 'Github Management Agent',
    category: 'project-management',
    description: 'A helper agent to make issue tracking easier for developers and PMs.',
    featured: true,
    capabilities: [
      'Manage GitHub issues and pull requests',
      'Review code changes',
      'Track repository metrics',
      'Automate workflows',
      'Generate repository reports'
    ],
    requiredKeys: ['GITHUB_TOKEN'],
    tools: ['github-api', 'code-reviewer', 'metrics-tracker'],
    version: '1.0.0',
    status: 'active',
    icon: '🐙'
  },
  {
    id: 'youtube-analyst',
    name: 'YouTube Analyst Agent',
    category: 'content-analysis',
    description: 'A specialized YouTube content analyst that provides comprehensive video analysis with detailed timestamps, content organization, and thematic insights. Perfect for educational content analysis, tutorial breakdowns, and video research.',
    featured: true,
    capabilities: [
      'Extract video transcripts with timestamps',
      'Analyze content themes and topics',
      'Generate chapter breakdowns',
      'Identify key insights and takeaways',
      'Compare multiple videos'
    ],
    requiredKeys: ['YOUTUBE_API_KEY'],
    tools: ['youtube-api', 'transcript-analyzer', 'content-classifier'],
    version: '1.0.0',
    status: 'active',
    icon: '📺'
  },
  {
    id: 'confluence-knowledge',
    name: 'Confluence Knowledge Management Agent',
    category: 'knowledge-management',
    description: 'An intelligent Confluence assistant that reads, writes, and analyzes Confluence pages. Capable of retrieving page content, creating and updating documentation, summarizing information, and managing knowledge across Confluence spaces. Perfect for documentation workflows, knowledge management, and content organization.',
    featured: true,
    capabilities: [
      'Read and analyze Confluence pages',
      'Create and update documentation',
      'Search across spaces',
      'Generate summaries and insights',
      'Organize knowledge hierarchies'
    ],
    requiredKeys: ['CONFLUENCE_API_TOKEN', 'CONFLUENCE_DOMAIN'],
    tools: ['confluence-api', 'document-analyzer', 'knowledge-organizer'],
    version: '1.0.0',
    status: 'active',
    icon: '📚'
  },
  {
    id: 'crypto-tracker',
    name: 'Crypto Tracker Agent',
    category: 'finance',
    description: 'A comprehensive cryptocurrency tracking agent that provides real-time market data, quotes, and detailed information about digital assets using CoinMarketCap Data.',
    featured: true,
    capabilities: [
      'Real-time crypto prices and market data',
      'Portfolio tracking and analysis',
      'Price alerts and notifications',
      'Historical data analysis',
      'Market trend predictions'
    ],
    requiredKeys: ['COINMARKETCAP_API_KEY'],
    tools: ['coinmarketcap-api', 'price-tracker', 'market-analyzer'],
    version: '1.0.0',
    status: 'active',
    icon: '₿'
  },
  {
    id: 'web-search',
    name: 'Web Search Agent',
    category: 'information-retrieval',
    description: 'A comprehensive web search agent that retrieves information from across the internet on any topic.',
    featured: true,
    capabilities: [
      'Search multiple search engines',
      'Extract and summarize results',
      'Fact verification',
      'Source credibility assessment',
      'Deep web exploration'
    ],
    requiredKeys: ['SEARCH_API_KEY'],
    tools: ['web-scraper', 'search-aggregator', 'fact-checker'],
    version: '1.0.0',
    status: 'active',
    icon: '🔍'
  },
  {
    id: 'news-agent',
    name: 'News Agent',
    category: 'information-retrieval',
    description: 'A specialized news search agent that retrieves current news articles and journalistic content.',
    featured: true,
    capabilities: [
      'Aggregate news from multiple sources',
      'Filter by topic, region, and sentiment',
      'Generate news summaries',
      'Track trending topics',
      'Create news briefings'
    ],
    requiredKeys: ['NEWS_API_KEY'],
    tools: ['news-api', 'article-analyzer', 'trend-detector'],
    version: '1.0.0',
    status: 'active',
    icon: '📰'
  },
  {
    id: 'calendar-zoom',
    name: 'Calendar & Zoom Meeting Agent',
    category: 'productivity',
    description: 'A professional calendar and meeting management assistant that helps schedule, list, and manage Zoom meetings. Perfect for organizing virtual meetings, checking your calendar, and accessing meeting details and recordings.',
    featured: true,
    capabilities: [
      'Schedule and manage Zoom meetings',
      'Calendar synchronization',
      'Meeting reminders and notifications',
      'Access recordings and transcripts',
      'Analyze meeting patterns'
    ],
    requiredKeys: ['ZOOM_API_KEY', 'CALENDAR_API_KEY'],
    tools: ['zoom-api', 'calendar-api', 'meeting-scheduler'],
    version: '1.0.0',
    status: 'active',
    icon: '📅'
  },
  {
    id: 'clickup-pm',
    name: 'ClickUp Project Management Agent',
    category: 'project-management',
    description: 'A comprehensive ClickUp project management assistant that helps manage tasks, workspaces, and projects. Capable of creating, updating, and organizing tasks, listing spaces and lists, and providing structured task management workflows. Perfect for project tracking, task organization, and team collaboration.',
    featured: true,
    capabilities: [
      'Create and manage tasks',
      'Organize workspaces and lists',
      'Track project progress',
      'Generate productivity reports',
      'Team collaboration workflows'
    ],
    requiredKeys: ['CLICKUP_API_KEY'],
    tools: ['clickup-api', 'task-manager', 'workflow-orchestrator'],
    version: '1.0.0',
    status: 'active',
    icon: '✅'
  },
  {
    id: 'jira-pm',
    name: 'JIRA Project Management Agent',
    category: 'project-management',
    description: 'A comprehensive JIRA project management assistant that helps manage issues, track projects, and coordinate team workflows. Capable of retrieving issue details, creating new issues, searching with JQL, and adding comments. Perfect for agile project management, issue tracking, and team coordination.',
    featured: true,
    capabilities: [
      'Manage JIRA issues and epics',
      'Execute JQL queries',
      'Track sprint progress',
      'Generate agile reports',
      'Automate workflow transitions'
    ],
    requiredKeys: ['JIRA_API_TOKEN', 'JIRA_DOMAIN'],
    tools: ['jira-api', 'agile-tracker', 'jql-engine'],
    version: '1.0.0',
    status: 'active',
    icon: '🎯'
  },
  {
    id: 'reasoning-agent',
    name: 'Reasoning Agent',
    category: 'analysis',
    description: 'A logic-driven problem solver that breaks down complex scenarios into clear, step-by-step conclusions. Whether evaluating arguments, making inferences, or troubleshooting issues, this agent excels at structured thinking and insightful analysis.',
    featured: true,
    capabilities: [
      'Logical reasoning and inference',
      'Problem decomposition',
      'Argument evaluation',
      'Decision tree analysis',
      'Root cause identification'
    ],
    requiredKeys: ['OPENAI_API_KEY'],
    tools: ['reasoning-engine', 'logic-analyzer', 'inference-system'],
    version: '1.0.0',
    status: 'active',
    icon: '🧠'
  },
  {
    id: 'summary-agent',
    name: 'Summary Agent',
    category: 'analysis',
    description: 'An expert in distilling large volumes of text into concise, meaningful summaries. Whether condensing reports, extracting key points from articles, or generating executive briefs, this agent ensures that critical information is delivered efficiently.',
    featured: true,
    capabilities: [
      'Multi-document summarization',
      'Extract key points and insights',
      'Generate executive summaries',
      'Adaptive summary length',
      'Maintain context and accuracy'
    ],
    requiredKeys: ['OPENAI_API_KEY'],
    tools: ['summarization-engine', 'key-point-extractor', 'context-analyzer'],
    version: '1.0.0',
    status: 'active',
    icon: '📝'
  },
  {
    id: 'sentiment-analysis',
    name: 'Sentiment Analysis Agent',
    category: 'analysis',
    description: 'A neutral and analytical evaluator of emotions embedded in text, this agent determines sentiment with precision—be it positive, negative, or neutral. Ideal for brand monitoring, customer feedback analysis, and social media insights, it provides an unbiased pulse on public opinion.',
    featured: true,
    capabilities: [
      'Multi-level sentiment detection',
      'Emotion classification',
      'Brand sentiment tracking',
      'Social media monitoring',
      'Trend analysis over time'
    ],
    requiredKeys: ['OPENAI_API_KEY'],
    tools: ['sentiment-classifier', 'emotion-detector', 'brand-monitor'],
    version: '1.0.0',
    status: 'active',
    icon: '😊'
  },
  {
    id: 'ner-agent',
    name: 'Named Entity Recognizer',
    category: 'analysis',
    description: 'A meticulous extractor of key entities such as names, dates, organizations, and locations from unstructured text. Whether used for information retrieval, knowledge graph construction, or document indexing, this agent enhances the understanding of textual data.',
    featured: true,
    capabilities: [
      'Extract entities (people, places, organizations)',
      'Date and time recognition',
      'Custom entity types',
      'Knowledge graph construction',
      'Entity relationship mapping'
    ],
    requiredKeys: ['OPENAI_API_KEY'],
    tools: ['ner-engine', 'entity-extractor', 'knowledge-graph-builder'],
    version: '1.0.0',
    status: 'active',
    icon: '🏷️'
  },
  {
    id: 'custom-agent',
    name: 'Custom Agent',
    category: 'general',
    description: 'A highly adaptable and versatile agent designed to handle a wide range of tasks with precision. Whether analyzing data, automating workflows, or assisting with decision-making, this agent is dynamic, resourceful, and ready to tackle whatever challenge comes its way.',
    featured: true,
    capabilities: [
      'Customizable workflows',
      'Multi-tool integration',
      'Adaptive task execution',
      'User-defined behaviors',
      'Extensible plugin system'
    ],
    requiredKeys: ['OPENAI_API_KEY'],
    tools: ['custom-executor', 'workflow-builder', 'plugin-manager'],
    version: '1.0.0',
    status: 'active',
    icon: '⚙️'
  },
  {
    id: 'moderation-agent',
    name: 'Moderation Agent',
    category: 'safety',
    description: 'An intelligent watchdog that ensures content remains safe, compliant, and aligned with community guidelines. From detecting harmful language to filtering inappropriate content, this agent is dedicated to maintaining a safe environment.',
    featured: true,
    capabilities: [
      'Content moderation and filtering',
      'Harmful language detection',
      'Policy compliance checking',
      'Automated content flagging',
      'Community guidelines enforcement'
    ],
    requiredKeys: ['OPENAI_API_KEY'],
    tools: ['content-moderator', 'policy-checker', 'safety-filter'],
    version: '1.0.0',
    status: 'active',
    icon: '🛡️'
  }
];

// Category definitions
const categories = {
  'project-management': {
    name: 'Project Management',
    description: 'Agents for managing projects, tasks, and team workflows',
    icon: '📊'
  },
  'content-analysis': {
    name: 'Content Analysis',
    description: 'Agents specialized in analyzing and understanding content',
    icon: '📄'
  },
  'knowledge-management': {
    name: 'Knowledge Management',
    description: 'Agents for organizing and managing knowledge bases',
    icon: '🗂️'
  },
  'finance': {
    name: 'Finance',
    description: 'Agents for financial tracking and analysis',
    icon: '💰'
  },
  'information-retrieval': {
    name: 'Information Retrieval',
    description: 'Agents for searching and retrieving information',
    icon: '🔎'
  },
  'productivity': {
    name: 'Productivity',
    description: 'Agents to enhance personal and team productivity',
    icon: '⚡'
  },
  'analysis': {
    name: 'Analysis',
    description: 'Agents for data analysis and insights',
    icon: '🔬'
  },
  'general': {
    name: 'General Purpose',
    description: 'Versatile agents for various tasks',
    icon: '🌟'
  },
  'safety': {
    name: 'Safety & Moderation',
    description: 'Agents for content safety and moderation',
    icon: '🔒'
  }
};

/**
 * Get all agents
 */
function getAllAgents() {
  return agents;
}

/**
 * Get featured agents
 */
function getFeaturedAgents() {
  return agents.filter(agent => agent.featured);
}

/**
 * Get agent by ID
 */
function getAgentById(id) {
  return agents.find(agent => agent.id === id);
}

/**
 * Search agents by query
 */
function searchAgents(query) {
  const lowerQuery = query.toLowerCase();
  return agents.filter(agent =>
    agent.name.toLowerCase().includes(lowerQuery) ||
    agent.description.toLowerCase().includes(lowerQuery) ||
    agent.capabilities.some(cap => cap.toLowerCase().includes(lowerQuery))
  );
}

/**
 * Filter agents by category
 */
function getAgentsByCategory(category) {
  return agents.filter(agent => agent.category === category);
}

/**
 * Get all categories
 */
function getAllCategories() {
  return categories;
}

/**
 * Get agent statistics
 */
function getAgentStats() {
  return {
    total: agents.length,
    featured: agents.filter(a => a.featured).length,
    active: agents.filter(a => a.status === 'active').length,
    byCategory: Object.keys(categories).reduce((acc, cat) => {
      acc[cat] = agents.filter(a => a.category === cat).length;
      return acc;
    }, {})
  };
}

module.exports = {
  getAllAgents,
  getFeaturedAgents,
  getAgentById,
  searchAgents,
  getAgentsByCategory,
  getAllCategories,
  getAgentStats
};
