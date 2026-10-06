const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Invoice = require('../models/Invoice');
const Expense = require('../models/Expense');

// GET: Unified Task Queue for the Inbox
router.get('/tasks', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;

    // Fetch invoices needing review
    const invoices = await Invoice.find({ 
      companyId: companyId, 
      status: { $in: ['needs_review', 'escalated'] } 
    }).sort({ createdAt: -1 });

    // Fetch expenses needing review
    const expenses = await Expense.find({ 
      companyId: companyId, 
      status: { $in: ['needs_review', 'escalated'] } // Assuming expense might get these statuses later
    }).sort({ createdAt: -1 });

    // Format tasks into a unified structure for the frontend
    const tasks = [];

    invoices.forEach(inv => {
      tasks.push({
        taskId: inv._id.toString(),
        type: 'Invoice Review',
        agent: 'Invoice AI',
        reference: inv.extractedData?.vendor || inv.fileName,
        risk: inv.risk_level,
        status: inv.status === 'needs_review' ? 'Needs Review' : 'Escalated',
        assignedTo: 'Finance Team',
        date: inv.createdAt,
        route: `/invoices/${inv._id}`
      });
    });

    expenses.forEach(exp => {
      tasks.push({
        taskId: exp._id.toString(),
        type: 'Expense Approval',
        agent: 'Expense AI',
        reference: exp.category,
        risk: exp.risk_level,
        status: exp.status === 'needs_review' ? 'Needs Review' : 'Escalated',
        assignedTo: 'Managers',
        date: exp.createdAt,
        route: `/expenses/${exp._id}` // If expense detail page is made later
      });
    });

    // Sort combined tasks by date descending
    tasks.sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json(tasks);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch inbox tasks' });
  }
});

module.exports = router;
