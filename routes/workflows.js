const express = require('express');
const router = express.Router();
const { Workflow, WorkflowExecution } = require('../models/workflow');
const { deductCredits } = require('./credits');
const { recordUsage } = require('./billing');

// Create a new workflow
router.post('/', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { name, description, category, nodes, edges, triggers, variables, settings, tags } = req.body;

        if (!name) {
            return res.status(400).json({ error: 'Workflow name is required' });
        }

        const workflow = new Workflow({
            userId,
            name,
            description,
            category: category || 'custom',
            status: 'draft',
            nodes: nodes || [],
            edges: edges || [],
            triggers: triggers || [],
            variables: variables || {},
            settings: settings || {},
            tags: tags || [],
            version: 1
        });

        await workflow.save();

        res.status(201).json({
            success: true,
            message: 'Workflow created successfully',
            workflow
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to create workflow', details: error.message });
    }
});

// Get user's workflows
router.get('/', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { status, category, limit = 50, offset = 0, search } = req.query;

        const query = { userId };

        if (status) {
            query.status = status;
        }

        if (category) {
            query.category = category;
        }

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } },
                { tags: { $in: [new RegExp(search, 'i')] } }
            ];
        }

        const workflows = await Workflow.find(query)
            .sort({ updatedAt: -1 })
            .limit(parseInt(limit))
            .skip(parseInt(offset))
            .select('-nodes -edges'); // Exclude heavy fields for list view

        const total = await Workflow.countDocuments(query);

        res.json({
            workflows,
            pagination: {
                total,
                limit: parseInt(limit),
                offset: parseInt(offset),
                hasMore: total > (parseInt(offset) + parseInt(limit))
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch workflows', details: error.message });
    }
});

// Get specific workflow by ID
router.get('/:id', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { id } = req.params;

        const workflow = await Workflow.findOne({ _id: id, userId });

        if (!workflow) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        res.json({ workflow });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch workflow', details: error.message });
    }
});

// Update workflow
router.put('/:id', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { id } = req.params;
        const updates = req.body;

        // Don't allow updating userId
        delete updates.userId;

        const workflow = await Workflow.findOne({ _id: id, userId });

        if (!workflow) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        // Update fields
        Object.keys(updates).forEach(key => {
            workflow[key] = updates[key];
        });

        await workflow.save();

        res.json({
            success: true,
            message: 'Workflow updated successfully',
            workflow
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update workflow', details: error.message });
    }
});

// Delete workflow
router.delete('/:id', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { id } = req.params;

        const workflow = await Workflow.findOneAndDelete({ _id: id, userId });

        if (!workflow) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        res.json({
            success: true,
            message: 'Workflow deleted successfully'
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete workflow', details: error.message });
    }
});

// Duplicate workflow
router.post('/:id/duplicate', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { id } = req.params;

        const original = await Workflow.findOne({ _id: id, userId });

        if (!original) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        const duplicate = new Workflow({
            userId,
            name: `${original.name} (Copy)`,
            description: original.description,
            category: original.category,
            status: 'draft',
            nodes: original.nodes,
            edges: original.edges,
            triggers: [],
            variables: original.variables,
            settings: original.settings,
            tags: original.tags,
            version: 1
        });

        await duplicate.save();

        res.status(201).json({
            success: true,
            message: 'Workflow duplicated successfully',
            workflow: duplicate
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to duplicate workflow', details: error.message });
    }
});

// Execute workflow
router.post('/:id/execute', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { id } = req.params;
        const { input, variables } = req.body;

        const workflow = await Workflow.findOne({ _id: id, userId });

        if (!workflow) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        if (workflow.status !== 'active' && workflow.status !== 'draft') {
            return res.status(400).json({ error: 'Workflow is not active' });
        }

        // Create execution record
        const execution = new WorkflowExecution({
            workflowId: id,
            userId,
            status: 'running',
            trigger: {
                type: 'manual',
                source: 'api',
                data: input
            },
            nodeExecutions: []
        });

        await execution.save();

        // Update workflow last run time
        workflow.lastRunAt = new Date();
        await workflow.save();

        // Execute workflow asynchronously
        executeWorkflowAsync(workflow, execution, input, variables)
            .catch(err => console.error('Workflow execution error:', err));

        res.status(202).json({
            success: true,
            message: 'Workflow execution started',
            executionId: execution._id,
            status: 'running'
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to execute workflow', details: error.message });
    }
});

// Get workflow execution status
router.get('/:id/executions/:executionId', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { id, executionId } = req.params;

        const execution = await WorkflowExecution.findOne({
            _id: executionId,
            workflowId: id,
            userId
        });

        if (!execution) {
            return res.status(404).json({ error: 'Execution not found' });
        }

        res.json({ execution });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch execution', details: error.message });
    }
});

// Get workflow execution history
router.get('/:id/executions', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { id } = req.params;
        const { limit = 20, offset = 0, status } = req.query;

        const query = { workflowId: id, userId };
        if (status) {
            query.status = status;
        }

        const executions = await WorkflowExecution.find(query)
            .sort({ startedAt: -1 })
            .limit(parseInt(limit))
            .skip(parseInt(offset))
            .select('-nodeExecutions -logs'); // Exclude heavy fields

        const total = await WorkflowExecution.countDocuments(query);

        res.json({
            executions,
            pagination: {
                total,
                limit: parseInt(limit),
                offset: parseInt(offset),
                hasMore: total > (parseInt(offset) + parseInt(limit))
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch executions', details: error.message });
    }
});

// Async workflow execution function
async function executeWorkflowAsync(workflow, execution, input, variables) {
    try {
        const startTime = Date.now();
        let currentData = input || {};
        let totalCredits = 0;

        // Simple sequential execution for now
        for (const node of workflow.nodes) {
            const nodeStart = Date.now();

            const nodeExecution = {
                nodeId: node.id,
                status: 'running',
                startedAt: new Date(),
                input: currentData
            };

            execution.nodeExecutions.push(nodeExecution);
            await execution.save();

            try {
                // Execute node based on type
                const result = await executeNode(node, currentData, variables, execution.userId);

                nodeExecution.status = 'completed';
                nodeExecution.completedAt = new Date();
                nodeExecution.duration = Date.now() - nodeStart;
                nodeExecution.output = result.output;
                nodeExecution.credits = result.credits || 0;

                totalCredits += result.credits || 0;
                currentData = result.output;

            } catch (error) {
                nodeExecution.status = 'failed';
                nodeExecution.error = error.message;
                nodeExecution.completedAt = new Date();
                nodeExecution.duration = Date.now() - nodeStart;

                execution.status = 'failed';
                execution.error = error.message;
                break;
            }

            await execution.save();
        }

        if (execution.status !== 'failed') {
            execution.status = 'completed';
            execution.result = currentData;
        }

        execution.completedAt = new Date();
        execution.duration = Date.now() - startTime;
        execution.totalCredits = totalCredits;

        await execution.save();

        // Deduct credits and record usage
        if (totalCredits > 0) {
            try {
                await deductCredits(
                    execution.userId,
                    totalCredits,
                    `Workflow execution: ${workflow.name}`,
                    { workflowId: workflow._id, executionId: execution._id }
                );

                await recordUsage(
                    execution.userId,
                    'workflow',
                    totalCredits,
                    {
                        endpoint: '/workflows/execute',
                        model: workflow.name,
                        duration: execution.duration
                    }
                );
            } catch (error) {
                console.error('Failed to deduct credits or record usage:', error);
            }
        }

    } catch (error) {
        execution.status = 'failed';
        execution.error = error.message;
        execution.completedAt = new Date();
        await execution.save();
    }
}

// Execute individual node (mock implementation)
async function executeNode(node, inputData, variables, userId) {
    // This is a simplified implementation
    // In a real system, you would have specific handlers for each node type

    switch (node.type) {
        case 'input':
            return { output: inputData, credits: 0 };

        case 'output':
            return { output: inputData, credits: 0 };

        case 'transform':
            // Apply transformations
            return { output: inputData, credits: 1 };

        case 'ai_model':
            // Call AI model (this would integrate with actual AI services)
            return { output: { result: 'AI processed output' }, credits: 10 };

        case 'api_call':
            // Make API call
            return { output: { result: 'API response' }, credits: 2 };

        case 'filter':
            // Filter data
            return { output: inputData, credits: 1 };

        case 'condition':
            // Evaluate condition
            return { output: inputData, credits: 1 };

        default:
            return { output: inputData, credits: 0 };
    }
}

module.exports = router;
