const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Invoice = require('../models/Invoice');
const Expense = require('../models/Expense');
const Report  = require('../models/Report');

// GET: Fetch Financial Report Data
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    
    // Check if the Financial Reporting Agent has generated a report
    const latestReport = await Report.findOne({ companyId }).sort({ createdAt: -1 });

    // 1. Total Approved Invoices amount
    const approvedInvoices = await Invoice.find({ companyId, status: 'approved' });
    const totalInvoices = approvedInvoices.reduce((sum, inv) => sum + (inv.extractedData?.amount || 0), 0);

    // 2. Expenses grouped by category (for pie chart/bar chart)
    const approvedExpenses = await Expense.find({ companyId, status: 'approved' });
    const expensesByCategory = {};
    let totalExpenses = 0;

    approvedExpenses.forEach(exp => {
      const cat = exp.category || 'Uncategorized';
      if (!expensesByCategory[cat]) expensesByCategory[cat] = 0;
      expensesByCategory[cat] += exp.amount;
      totalExpenses += exp.amount;
    });

    const expenseCategories = Object.keys(expensesByCategory).map(key => ({
      category: key,
      amount: expensesByCategory[key]
    }));

    res.json({
      totalInvoices,
      totalExpenses,
      expenseCategories,
      cashFlowDelta: totalInvoices + totalExpenses, // Total cash out
      aiSummary: latestReport?.aiSummary || null,
      isReliable: latestReport?.isReliable ?? true,
      reportStatus: latestReport?.status || 'published',
      inconsistencies: latestReport?.inconsistencies || [],
      reconciliationRate: latestReport?.metrics?.bankRecon?.matchRate || 100
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to generate reports' });
  }
});

module.exports = router;
