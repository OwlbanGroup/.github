const express = require('express');
const router = express.Router();
const { SupportTicket, TicketMessage } = require('../models/support');

// Generate unique ticket number
function generateTicketNumber() {
    const prefix = 'TKT';
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${prefix}-${timestamp}-${random}`;
}

// Create a new support ticket
router.post('/tickets', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { subject, category, priority, description, attachments } = req.body;

        if (!subject || !category || !description) {
            return res.status(400).json({
                error: 'Subject, category, and description are required'
            });
        }

        const ticket = new SupportTicket({
            userId,
            ticketNumber: generateTicketNumber(),
            subject,
            category,
            priority: priority || 'medium',
            description,
            attachments: attachments || [],
            status: 'open'
        });

        await ticket.save();

        res.status(201).json({
            success: true,
            message: 'Support ticket created successfully',
            ticket
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to create ticket', details: error.message });
    }
});

// Get user's tickets
router.get('/tickets', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { status, category, limit = 50, offset = 0 } = req.query;

        const query = { userId };
        if (status) {
            query.status = status;
        }
        if (category) {
            query.category = category;
        }

        const tickets = await SupportTicket.find(query)
            .sort({ createdAt: -1 })
            .limit(parseInt(limit))
            .skip(parseInt(offset));

        const total = await SupportTicket.countDocuments(query);

        res.json({
            tickets,
            pagination: {
                total,
                limit: parseInt(limit),
                offset: parseInt(offset),
                hasMore: total > (parseInt(offset) + parseInt(limit))
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch tickets', details: error.message });
    }
});

// Get specific ticket by ID
router.get('/tickets/:id', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { id } = req.params;

        const ticket = await SupportTicket.findOne({ _id: id, userId });

        if (!ticket) {
            return res.status(404).json({ error: 'Ticket not found' });
        }

        // Get ticket messages
        const messages = await TicketMessage.find({ ticketId: id })
            .sort({ createdAt: 1 })
            .populate('userId', 'username');

        res.json({
            ticket,
            messages
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch ticket', details: error.message });
    }
});

// Add message to ticket
router.post('/tickets/:id/messages', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { id } = req.params;
        const { message, attachments } = req.body;

        if (!message) {
            return res.status(400).json({ error: 'Message is required' });
        }

        // Verify ticket belongs to user
        const ticket = await SupportTicket.findOne({ _id: id, userId });
        if (!ticket) {
            return res.status(404).json({ error: 'Ticket not found' });
        }

        // Create message
        const ticketMessage = new TicketMessage({
            ticketId: id,
            userId,
            message,
            attachments: attachments || [],
            isStaffReply: false
        });

        await ticketMessage.save();

        // Update ticket status if it was resolved or closed
        if (ticket.status === 'resolved' || ticket.status === 'closed') {
            ticket.status = 'open';
            await ticket.save();
        }

        res.status(201).json({
            success: true,
            message: 'Message added successfully',
            ticketMessage
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to add message', details: error.message });
    }
});

// Update ticket status
router.patch('/tickets/:id/status', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { id } = req.params;
        const { status } = req.body;

        if (!status) {
            return res.status(400).json({ error: 'Status is required' });
        }

        const validStatuses = ['open', 'in_progress', 'waiting_for_customer', 'resolved', 'closed'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ error: 'Invalid status' });
        }

        const ticket = await SupportTicket.findOne({ _id: id, userId });
        if (!ticket) {
            return res.status(404).json({ error: 'Ticket not found' });
        }

        ticket.status = status;
        if (status === 'resolved') {
            ticket.resolvedAt = new Date();
        } else if (status === 'closed') {
            ticket.closedAt = new Date();
        }

        await ticket.save();

        res.json({
            success: true,
            message: 'Ticket status updated successfully',
            ticket
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to update ticket', details: error.message });
    }
});

// Close ticket
router.post('/tickets/:id/close', async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const { id } = req.params;

        const ticket = await SupportTicket.findOne({ _id: id, userId });
        if (!ticket) {
            return res.status(404).json({ error: 'Ticket not found' });
        }

        ticket.status = 'closed';
        ticket.closedAt = new Date();
        await ticket.save();

        res.json({
            success: true,
            message: 'Ticket closed successfully',
            ticket
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to close ticket', details: error.message });
    }
});

// Admin: Get all tickets
router.get('/admin/tickets', async (req, res) => {
    try {
        // TODO: Add admin authentication check
        const { status, category, priority, limit = 50, offset = 0 } = req.query;

        const query = {};
        if (status) query.status = status;
        if (category) query.category = category;
        if (priority) query.priority = priority;

        const tickets = await SupportTicket.find(query)
            .populate('userId', 'username')
            .sort({ createdAt: -1 })
            .limit(parseInt(limit))
            .skip(parseInt(offset));

        const total = await SupportTicket.countDocuments(query);

        res.json({
            tickets,
            pagination: {
                total,
                limit: parseInt(limit),
                offset: parseInt(offset),
                hasMore: total > (parseInt(offset) + parseInt(limit))
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch tickets', details: error.message });
    }
});

// Admin: Assign ticket
router.post('/admin/tickets/:id/assign', async (req, res) => {
    try {
        // TODO: Add admin authentication check
        const { id } = req.params;
        const { assignedTo } = req.body;

        const ticket = await SupportTicket.findById(id);
        if (!ticket) {
            return res.status(404).json({ error: 'Ticket not found' });
        }

        ticket.assignedTo = assignedTo;
        ticket.status = 'in_progress';
        await ticket.save();

        res.json({
            success: true,
            message: 'Ticket assigned successfully',
            ticket
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to assign ticket', details: error.message });
    }
});

// Admin: Reply to ticket
router.post('/admin/tickets/:id/reply', async (req, res) => {
    try {
        // TODO: Add admin authentication check
        const staffUserId = req.user._id || req.user.id;
        const { id } = req.params;
        const { message, attachments } = req.body;

        if (!message) {
            return res.status(400).json({ error: 'Message is required' });
        }

        const ticket = await SupportTicket.findById(id);
        if (!ticket) {
            return res.status(404).json({ error: 'Ticket not found' });
        }

        // Create staff reply
        const ticketMessage = new TicketMessage({
            ticketId: id,
            userId: staffUserId,
            message,
            attachments: attachments || [],
            isStaffReply: true
        });

        await ticketMessage.save();

        // Update ticket status
        if (ticket.status === 'open') {
            ticket.status = 'in_progress';
        }

        await ticket.save();

        res.status(201).json({
            success: true,
            message: 'Reply sent successfully',
            ticketMessage
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to send reply', details: error.message });
    }
});

module.exports = router;
