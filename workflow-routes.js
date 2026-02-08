/**
 * Workflow API Routes
 * CRUD operations and execution for agentic workflows
 */

const express = require('express');
const router = express.Router();
const { Workflow, WorkflowRun } = require('./workflow-models');
const { executeWorkflow } = require('./middleware/workflowEngine');

/**
 * GET /api/workflows
 * List all workflows for the authenticated user
 */
router.get('/', async (req, res) => {
  try {
    const workflows = await Workflow.find({ userId: req.user.username })
      .sort({ updatedAt: -1 })
      .select('name description status nodes edges lastAutoSaved createdAt updatedAt');

    res.json({
      workflows: workflows.map(w => ({
        id: w._id,
        name: w.name,
        description: w.description,
        status: w.status,
        nodeCount: w.nodes.length,
        edgeCount: w.edges.length,
        lastAutoSaved: w.lastAutoSaved,
        createdAt: w.createdAt,
        updatedAt: w.updatedAt
      }))
    });
  } catch (error) {
    console.error('Error listing workflows:', error.message);
    res.status(500).json({ error: 'Failed to list workflows', details: error.message });
  }
});

/**
 * GET /api/workflows/:id
 * Get a single workflow by ID
 */
router.get('/:id', async (req, res) => {
  try {
    const workflow = await Workflow.findOne({
      _id: req.params.id,
      userId: req.user.username
    });

    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    res.json({ workflow });
  } catch (error) {
    console.error('Error fetching workflow:', error.message);
    res.status(500).json({ error: 'Failed to fetch workflow', details: error.message });
  }
});

/**
 * POST /api/workflows
 * Create a new workflow
 */
router.post('/', async (req, res) => {
  try {
    const { name, description, nodes, edges } = req.body;

    const workflow = new Workflow({
      name: name || 'Untitled',
      description: description || '',
      userId: req.user.username,
      nodes: nodes || [],
      edges: edges || [],
      status: 'draft'
    });

    await workflow.save();

    res.status(201).json({
      workflow: {
        id: workflow._id,
        name: workflow.name,
        description: workflow.description,
        status: workflow.status,
        nodes: workflow.nodes,
        edges: workflow.edges,
        createdAt: workflow.createdAt,
        updatedAt: workflow.updatedAt
      }
    });
  } catch (error) {
    console.error('Error creating workflow:', error.message);
    res.status(500).json({ error: 'Failed to create workflow', details: error.message });
  }
});

/**
 * PUT /api/workflows/:id
 * Update a workflow (used for auto-save and manual save)
 */
router.put('/:id', async (req, res) => {
  try {
    const { name, description, nodes, edges, status } = req.body;

    const updateData = {
      updatedAt: new Date(),
      lastAutoSaved: new Date()
    };

    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (nodes !== undefined) updateData.nodes = nodes;
    if (edges !== undefined) updateData.edges = edges;
    if (status !== undefined) updateData.status = status;

    const workflow = await Workflow.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.username },
      { $set: updateData },
      { new: true }
    );

    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    res.json({
      workflow: {
        id: workflow._id,
        name: workflow.name,
        description: workflow.description,
        status: workflow.status,
        nodes: workflow.nodes,
        edges: workflow.edges,
        lastAutoSaved: workflow.lastAutoSaved,
        updatedAt: workflow.updatedAt
      }
    });
  } catch (error) {
    console.error('Error updating workflow:', error.message);
    res.status(500).json({ error: 'Failed to update workflow', details: error.message });
  }
});

/**
 * DELETE /api/workflows/:id
 * Delete a workflow
 */
router.delete('/:id', async (req, res) => {
  try {
    const workflow = await Workflow.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.username
    });

    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    // Also delete associated runs
    await WorkflowRun.deleteMany({ workflowId: req.params.id });

    res.json({ message: 'Workflow deleted successfully' });
  } catch (error) {
    console.error('Error deleting workflow:', error.message);
    res.status(500).json({ error: 'Failed to delete workflow', details: error.message });
  }
});

/**
 * POST /api/workflows/:id/run
 * Execute a workflow
 */
router.post('/:id/run', async (req, res) => {
  try {
    const workflow = await Workflow.findOne({
      _id: req.params.id,
      userId: req.user.username
    });

    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    if (!workflow.nodes || workflow.nodes.length === 0) {
      return res.status(400).json({ error: 'Workflow has no nodes to execute' });
    }

    // Create a run record
    const run = new WorkflowRun({
      workflowId: workflow._id,
      userId: req.user.username,
      status: 'running',
      input: req.body.input || {},
      startedAt: new Date()
    });
    await run.save();

    // Execute the workflow
    try {
      const result = await executeWorkflow(workflow, req.body.input || {});

      run.status = result.status;
      run.nodeResults = result.nodeResults;
      run.output = result.output;
      run.error = result.error;
      run.completedAt = new Date();
      run.duration = run.completedAt - run.startedAt;
      await run.save();

      res.json({
        runId: run._id,
        status: result.status,
        nodeResults: result.nodeResults,
        output: result.output,
        error: result.error,
        duration: run.duration
      });
    } catch (execError) {
      run.status = 'failed';
      run.error = execError.message;
      run.completedAt = new Date();
      run.duration = run.completedAt - run.startedAt;
      await run.save();

      res.status(500).json({
        runId: run._id,
        status: 'failed',
        error: execError.message,
        duration: run.duration
      });
    }
  } catch (error) {
    console.error('Error running workflow:', error.message);
    res.status(500).json({ error: 'Failed to run workflow', details: error.message });
  }
});

/**
 * GET /api/workflows/:id/runs
 * Get execution history for a workflow
 */
router.get('/:id/runs', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 20, 100);
    const offset = parseInt(req.query.offset) || 0;

    const runs = await WorkflowRun.find({
      workflowId: req.params.id,
      userId: req.user.username
    })
      .sort({ startedAt: -1 })
      .skip(offset)
      .limit(limit);

    const total = await WorkflowRun.countDocuments({
      workflowId: req.params.id,
      userId: req.user.username
    });

    res.json({
      runs: runs.map(r => ({
        id: r._id,
        status: r.status,
        nodeResults: r.nodeResults,
        output: r.output,
        error: r.error,
        startedAt: r.startedAt,
        completedAt: r.completedAt,
        duration: r.duration
      })),
      total,
      limit,
      offset
    });
  } catch (error) {
    console.error('Error fetching workflow runs:', error.message);
    res.status(500).json({ error: 'Failed to fetch workflow runs', details: error.message });
  }
});

module.exports = router;
