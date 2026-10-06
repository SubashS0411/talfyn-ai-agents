const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Invoice = require('../models/Invoice');
const Expense = require('../models/Expense');

// GET: Dashboard statistics for the company
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;

    // Strict isolation: only count documents belonging to the user's company
    const pendingInvoices = await Invoice.countDocuments({ companyId: companyId, status: 'needs_review' });
    const pendingExpenses = await Expense.countDocuments({ companyId: companyId, status: 'needs_review' });
    const totalPending = pendingInvoices + pendingExpenses;

    const invoicesProcessed = await Invoice.countDocuments({ companyId: companyId, status: 'approved' });
    const expensesProcessed = await Expense.countDocuments({ companyId: companyId, status: 'approved' });
    const totalProcessed = invoicesProcessed + expensesProcessed;

    const highRiskInvoices = await Invoice.countDocuments({ companyId: companyId, risk_level: 'high' });
    const highRiskExpenses = await Expense.countDocuments({ companyId: companyId, risk_level: 'high' });
    const totalRiskAlerts = highRiskInvoices + highRiskExpenses;

    res.json({
      pendingApprovals: totalPending,
      invoicesProcessed: totalProcessed,
      riskAlerts: totalRiskAlerts,
      aiTasksRunning: await Invoice.countDocuments({ companyId: companyId, status: 'processing' })
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
});

module.exports = router;
