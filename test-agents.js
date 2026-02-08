/**
 * Test script for Agent System
 * Tests the agent registry and executor functionality
 */

const agentRegistry = require('./agents/registry');
const { executeAgent } = require('./agents/executor');

console.log('\n=== Testing Agent Registry ===\n');

// Test 1: Get all agents
console.log('Test 1: Get all agents');
const allAgents = agentRegistry.getAllAgents();
console.log(`✓ Total agents: ${allAgents.length}`);

// Test 2: Get featured agents
console.log('\nTest 2: Get featured agents');
const featured = agentRegistry.getFeaturedAgents();
console.log(`✓ Featured agents: ${featured.length}`);
console.log('Featured agent names:', featured.map(a => a.name).join(', '));

// Test 3: Get agent by ID
console.log('\nTest 3: Get agent by ID');
const reasoningAgent = agentRegistry.getAgentById('reasoning-agent');
console.log(`✓ Found agent: ${reasoningAgent.name}`);
console.log(`  Description: ${reasoningAgent.description.substring(0, 100)}...`);

// Test 4: Search agents
console.log('\nTest 4: Search agents');
const searchResults = agentRegistry.searchAgents('project management');
console.log(`✓ Search results for "project management": ${searchResults.length}`);
console.log('Found:', searchResults.map(a => a.name).join(', '));

// Test 5: Get agents by category
console.log('\nTest 5: Get agents by category');
const analysisAgents = agentRegistry.getAgentsByCategory('analysis');
console.log(`✓ Analysis category agents: ${analysisAgents.length}`);
console.log('Agents:', analysisAgents.map(a => a.name).join(', '));

// Test 6: Get all categories
console.log('\nTest 6: Get all categories');
const categories = agentRegistry.getAllCategories();
console.log(`✓ Total categories: ${Object.keys(categories).length}`);
Object.entries(categories).forEach(([key, cat]) => {
  console.log(`  ${cat.icon} ${cat.name}`);
});

// Test 7: Get agent statistics
console.log('\nTest 7: Get agent statistics');
const stats = agentRegistry.getAgentStats();
console.log('✓ Statistics:');
console.log(`  Total: ${stats.total}`);
console.log(`  Featured: ${stats.featured}`);
console.log(`  Active: ${stats.active}`);
console.log('  By Category:');
Object.entries(stats.byCategory).forEach(([cat, count]) => {
  console.log(`    ${cat}: ${count}`);
});

console.log('\n=== Agent Registry Tests Complete ===\n');

// Test 8: Test agent execution (if OPENAI_API_KEY is available)
async function testAgentExecution() {
  console.log('\n=== Testing Agent Execution ===\n');

  if (!process.env.OPENAI_API_KEY) {
    console.log('⚠️  Skipping execution tests - OPENAI_API_KEY not set');
    return;
  }

  try {
    // Test Summary Agent
    console.log('Test 8: Execute Summary Agent');
    const summaryAgent = agentRegistry.getAgentById('summary-agent');
    const summaryTask = {
      input: `Artificial Intelligence (AI) is transforming how we work and live.
      Machine learning algorithms can now process vast amounts of data, recognize patterns,
      and make predictions with remarkable accuracy. From healthcare to finance, AI is being
      deployed to solve complex problems and improve decision-making. However, challenges remain
      around ethics, bias, and responsible AI development.`
    };

    const result = await executeAgent(summaryAgent, summaryTask, 'test-user');
    console.log('✓ Summary Agent executed successfully');
    console.log(`  Execution time: ${result.executionTime}ms`);
    console.log(`  Result: ${result.result.substring(0, 150)}...`);

    console.log('\n=== Agent Execution Tests Complete ===\n');
  } catch (error) {
    console.error('❌ Agent execution failed:', error.message);
  }
}

// Run execution tests
testAgentExecution().catch(console.error);
