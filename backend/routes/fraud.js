const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Invoice = require('../models/Invoice');
const Expense = require('../models/Expense');

// GET: Fetch all high-risk items and their findings
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    
    const highRiskInvoices = await Invoice.find({ companyId, risk_level: 'high' }).sort({ createdAt: -1 });
    const highRiskExpenses = await Expense.find({ companyId, risk_level: 'high' }).sort({ createdAt: -1 });

    const alerts = [];

    highRiskInvoices.forEach(inv => {
      if (inv.findings && inv.findings.length > 0) {
        inv.findings.forEach(finding => {
          alerts.push({
            id: inv._id,
            source: 'Invoice',
            title: `Invoice ${inv.extractedData?.vendor || 'Unknown'}: ${finding.title}`,
            description: finding.description,
            severity: finding.severity,
            date: inv.createdAt
          });
        });
      }
    });

    highRiskExpenses.forEach(exp => {
      if (exp.findings && exp.findings.length > 0) {
        exp.findings.forEach(finding => {
          alerts.push({
            id: exp._id,
            source: 'Expense',
            title: `Expense ${exp.category || 'Unknown'}: ${finding.title}`,
            description: finding.description,
            severity: finding.severity,
            date: exp.createdAt
          });
        });
      }
    });

    alerts.sort((a, b) => new Date(b.date) - new Date(a.date));
    res.json(alerts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch fraud risk alerts' });
  }
});

module.exports = router;
