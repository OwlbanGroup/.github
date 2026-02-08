/**
 * Agent Executor - Executes agent tasks and manages agent lifecycle
 */

const axios = require('axios');
const { OpenAI } = require('openai');
const { logger } = require('../logger');

/**
 * Agent execution context
 */
class AgentExecutionContext {
  constructor(agentId, userId, config = {}) {
    this.agentId = agentId;
    this.userId = userId;
    this.config = config;
    this.startTime = Date.now();
    this.logs = [];
    this.results = [];
  }

  log(message, level = 'info') {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      message
    };
    this.logs.push(entry);
    logger.log(level, `[Agent ${this.agentId}] ${message}`);
  }

  addResult(data) {
    this.results.push({
      timestamp: new Date().toISOString(),
      data
    });
  }

  getExecutionTime() {
    return Date.now() - this.startTime;
  }

  getSummary() {
    return {
      agentId: this.agentId,
      userId: this.userId,
      executionTime: this.getExecutionTime(),
      logsCount: this.logs.length,
      resultsCount: this.results.length,
      logs: this.logs,
      results: this.results
    };
  }
}

/**
 * Base Agent Executor
 */
class BaseAgentExecutor {
  constructor(agent, context) {
    this.agent = agent;
    this.context = context;
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });
  }

  async execute(task) {
    throw new Error('execute() must be implemented by subclass');
  }

  async callOpenAI(messages, options = {}) {
    try {
      const response = await this.openai.chat.completions.create({
        model: options.model || 'gpt-4',
        messages,
        temperature: options.temperature || 0.7,
        max_tokens: options.max_tokens || 2000,
        ...options
      });

      return response.choices[0].message.content;
    } catch (error) {
      this.context.log(`OpenAI API error: ${error.message}`, 'error');
      throw error;
    }
  }

  async callExternalAPI(url, method = 'GET', data = null, headers = {}) {
    try {
      const response = await axios({
        method,
        url,
        data,
        headers
      });
      return response.data;
    } catch (error) {
      this.context.log(`External API error: ${error.message}`, 'error');
      throw error;
    }
  }
}

/**
 * Reasoning Agent Executor
 */
class ReasoningAgentExecutor extends BaseAgentExecutor {
  async execute(task) {
    this.context.log('Starting reasoning task');

    const messages = [
      {
        role: 'system',
        content: `You are a logical reasoning agent. Break down complex problems into clear, step-by-step solutions.
        Use structured thinking, identify assumptions, evaluate evidence, and draw valid conclusions.`
      },
      {
        role: 'user',
        content: task.input
      }
    ];

    const response = await this.callOpenAI(messages);
    this.context.addResult({ reasoning: response });
    this.context.log('Reasoning task completed');

    return {
      success: true,
      result: response,
      executionTime: this.context.getExecutionTime()
    };
  }
}

/**
 * Summary Agent Executor
 */
class SummaryAgentExecutor extends BaseAgentExecutor {
  async execute(task) {
    this.context.log('Starting summary task');

    const messages = [
      {
        role: 'system',
        content: `You are an expert summarization agent. Extract key points, main ideas, and critical information.
        Provide concise, accurate summaries that preserve essential meaning while reducing length.`
      },
      {
        role: 'user',
        content: `Summarize the following text:\n\n${task.input}`
      }
    ];

    const response = await this.callOpenAI(messages);
    this.context.addResult({ summary: response });
    this.context.log('Summary task completed');

    return {
      success: true,
      result: response,
      executionTime: this.context.getExecutionTime()
    };
  }
}

/**
 * Sentiment Analysis Agent Executor
 */
class SentimentAnalysisExecutor extends BaseAgentExecutor {
  async execute(task) {
    this.context.log('Starting sentiment analysis');

    const messages = [
      {
        role: 'system',
        content: `You are a sentiment analysis agent. Analyze the emotional tone and sentiment of text.
        Classify sentiment as positive, negative, or neutral, and identify specific emotions. Provide confidence scores.`
      },
      {
        role: 'user',
        content: `Analyze the sentiment of the following text and provide a structured JSON response:\n\n${task.input}`
      }
    ];

    const response = await this.callOpenAI(messages, {
      response_format: { type: 'json_object' }
    });

    const sentiment = JSON.parse(response);
    this.context.addResult(sentiment);
    this.context.log('Sentiment analysis completed');

    return {
      success: true,
      result: sentiment,
      executionTime: this.context.getExecutionTime()
    };
  }
}

/**
 * Named Entity Recognition Agent Executor
 */
class NERAgentExecutor extends BaseAgentExecutor {
  async execute(task) {
    this.context.log('Starting named entity recognition');

    const messages = [
      {
        role: 'system',
        content: `You are a named entity recognition agent. Extract entities such as people, organizations,
        locations, dates, and other relevant named entities from text. Return structured JSON data.`
      },
      {
        role: 'user',
        content: `Extract named entities from the following text and return a JSON object:\n\n${task.input}`
      }
    ];

    const response = await this.callOpenAI(messages, {
      response_format: { type: 'json_object' }
    });

    const entities = JSON.parse(response);
    this.context.addResult(entities);
    this.context.log('Named entity recognition completed');

    return {
      success: true,
      result: entities,
      executionTime: this.context.getExecutionTime()
    };
  }
}

/**
 * Moderation Agent Executor
 */
class ModerationAgentExecutor extends BaseAgentExecutor {
  async execute(task) {
    this.context.log('Starting content moderation');

    try {
      // Use OpenAI's moderation endpoint
      const moderation = await this.openai.moderations.create({
        input: task.input
      });

      const result = moderation.results[0];
      this.context.addResult(result);
      this.context.log('Content moderation completed');

      return {
        success: true,
        result: {
          flagged: result.flagged,
          categories: result.categories,
          categoryScores: result.category_scores
        },
        executionTime: this.context.getExecutionTime()
      };
    } catch (error) {
      this.context.log(`Moderation error: ${error.message}`, 'error');
      throw error;
    }
  }
}

/**
 * Custom Agent Executor - General purpose with customizable behavior
 */
class CustomAgentExecutor extends BaseAgentExecutor {
  async execute(task) {
    this.context.log('Starting custom agent task');

    const systemPrompt = task.systemPrompt ||
      `You are a versatile AI agent. Execute the given task accurately and efficiently.`;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: task.input }
    ];

    const response = await this.callOpenAI(messages, task.options || {});
    this.context.addResult({ response });
    this.context.log('Custom agent task completed');

    return {
      success: true,
      result: response,
      executionTime: this.context.getExecutionTime()
    };
  }
}

/**
 * Factory function to create appropriate executor for an agent
 */
function createExecutor(agent, context) {
  const executorMap = {
    'reasoning-agent': ReasoningAgentExecutor,
    'summary-agent': SummaryAgentExecutor,
    'sentiment-analysis': SentimentAnalysisExecutor,
    'ner-agent': NERAgentExecutor,
    'moderation-agent': ModerationAgentExecutor,
    'custom-agent': CustomAgentExecutor
  };

  const ExecutorClass = executorMap[agent.id] || CustomAgentExecutor;
  return new ExecutorClass(agent, context);
}

/**
 * Main execution function
 */
async function executeAgent(agent, task, userId, config = {}) {
  const context = new AgentExecutionContext(agent.id, userId, config);
  context.log(`Executing agent: ${agent.name}`);

  try {
    // Check required API keys
    for (const key of agent.requiredKeys) {
      if (!process.env[key]) {
        throw new Error(`Missing required API key: ${key}`);
      }
    }

    const executor = createExecutor(agent, context);
    const result = await executor.execute(task);

    context.log('Agent execution completed successfully');
    return {
      ...result,
      context: context.getSummary()
    };
  } catch (error) {
    context.log(`Agent execution failed: ${error.message}`, 'error');
    return {
      success: false,
      error: error.message,
      context: context.getSummary()
    };
  }
}

module.exports = {
  executeAgent,
  AgentExecutionContext,
  BaseAgentExecutor,
  createExecutor
};
