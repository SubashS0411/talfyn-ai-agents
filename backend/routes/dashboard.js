const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Invoice = require('../models/Invoice');
const Expense = require('../models/Expense');

// GET: Dashboard statistics for the company
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    if (!companyId && req.user.role !== 'Super Admin') {
      return res.status(403).json({ error: 'User does not belong to a valid company.' });
    }
    const filter = companyId ? { companyId } : {};

    // Strict isolation: only count documents belonging to the user's company
    const pendingInvoices = await Invoice.countDocuments({ ...filter, status: 'needs_review' });
    const pendingExpenses = await Expense.countDocuments({ ...filter, status: 'needs_review' });
    const totalPending = pendingInvoices + pendingExpenses;

    const invoicesProcessed = await Invoice.countDocuments({ ...filter, status: 'approved' });
    const expensesProcessed = await Expense.countDocuments({ ...filter, status: 'approved' });
    const totalProcessed = invoicesProcessed + expensesProcessed;

    const highRiskInvoices = await Invoice.countDocuments({ ...filter, risk_level: 'high' });
    const highRiskExpenses = await Expense.countDocuments({ ...filter, risk_level: 'high' });
    const totalRiskAlerts = highRiskInvoices + highRiskExpenses;

    res.json({
      pendingApprovals: totalPending,
      invoicesProcessed: totalProcessed,
      riskAlerts: totalRiskAlerts,
      aiTasksRunning: await Invoice.countDocuments({ ...filter, status: 'processing' })
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
});

module.exports = router;
