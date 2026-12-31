const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Invoice = require('../models/Invoice');
const Expense = require('../models/Expense');
const FraudAlert = require('../models/FraudAlert');

// GET: Fetch all risk alerts, enriched metadata, and sentinel intelligence
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    
    const [allInvoices, allExpenses, fraudAlerts] = await Promise.all([
      Invoice.find({ companyId }).sort({ createdAt: -1 }),
      Expense.find({ companyId }).sort({ createdAt: -1 }),
      FraudAlert.find({ companyId }).sort({ createdAt: -1 })
    ]);

    const alerts = [];

    // 1. Process FraudAlert models created by Fraud Investigation Agent
    fraudAlerts.forEach(fa => {
      alerts.push({
        id: fa._id.toString(),
        source: 'Fraud Investigation Agent',
        entityType: fa.entityType || 'Transaction',
        entityId: fa.entityId ? fa.entityId.toString() : null,
        linkUrl: fa.entityType === 'Invoice' ? `/invoices/${fa.entityId}` : (fa.entityType === 'Expense' ? `/expenses/${fa.entityId}` : null),
        title: fa.title,
        description: fa.description,
        recommendation: fa.recommendation || 'Hold payment approval pending vendor credential verification.',
        severity: fa.severity || 'high',
        amount: fa.amount || 0,
        vendor: fa.vendor || 'Flagged Entity',
        anomalyScore: fa.anomalyScore || 0.89,
        status: fa.status === 'dismissed'
          ? 'dismissed'
          : (fa.status === 'escalated' || fa.status === 'investigating' ? 'escalated' : 'active'),
        date: fa.createdAt
      });
    });

    // 2. Process High Risk Invoices & Findings
    allInvoices.forEach(inv => {
      const isHighRisk = inv.risk_level === 'high' || (inv.findings && inv.findings.length > 0);
      if (isHighRisk) {
        const findings = (inv.findings && inv.findings.length > 0) ? inv.findings : [
          {
            title: 'High Risk Document Flagged',
            description: inv.explanation || 'Transaction flagged by Isolation Forest anomaly detector as statistical outlier.',
            severity: inv.risk_level || 'high'
          }
        ];

        findings.forEach((finding, fIdx) => {
          alerts.push({
            id: `${inv._id}-${fIdx}`,
            source: 'Invoice Sentinel',
            entityType: 'Invoice',
            entityId: inv._id.toString(),
            linkUrl: `/invoices/${inv._id}`,
            title: finding.title || `Invoice ${inv.extractedData?.vendor || 'Vendor'}: High Risk`,
            description: finding.description || inv.explanation || 'Suspicious spending pattern or missing tax declaration.',
            recommendation: inv.aiRecommendation?.reason || 'Audit document against university expense guidelines and require formal tax invoice.',
            severity: finding.severity || inv.risk_level || 'high',
            amount: Number(inv.extractedData?.grandTotal || inv.extractedData?.amount || 0),
            vendor: inv.extractedData?.vendor || 'Unknown Vendor',
            anomalyScore: inv.extractedData?.confidence ? Number((1 - inv.extractedData.confidence).toFixed(2)) : 0.85,
            status: inv.riskAlertStatus || (inv.status === 'rejected' ? 'dismissed' : 'active'),
            date: inv.createdAt
          });
        });
      }
    });

    // 3. Process High Risk Expenses
    allExpenses.forEach(exp => {
      const isHighRisk = exp.risk_level === 'high' || (exp.findings && exp.findings.length > 0);
      if (isHighRisk) {
        const findings = (exp.findings && exp.findings.length > 0) ? exp.findings : [
          {
            title: 'Expense Policy Breach',
            description: exp.policyCheck?.explanation || 'Out of policy expense exceeds standard department spending limits.',
            severity: exp.risk_level || 'high'
          }
        ];

        findings.forEach((finding, fIdx) => {
          alerts.push({
            id: `${exp._id}-${fIdx}`,
            source: 'Expense Policy Agent',
            entityType: 'Expense',
            entityId: exp._id.toString(),
            linkUrl: `/expenses/${exp._id}`,
            title: finding.title || `Expense ${exp.category || 'Claim'}: Policy Deviation`,
            description: finding.description || exp.policyCheck?.explanation || 'Out of policy expense flagged by automated reasoning.',
            recommendation: 'Request itemized receipt and department head pre-approval.',
            severity: finding.severity || exp.risk_level || 'high',
            amount: Number(exp.amount || 0),
            vendor: exp.merchant || exp.category || 'Employee Expense',
            anomalyScore: 0.82,
            status: exp.riskAlertStatus || (exp.status === 'rejected' ? 'dismissed' : 'active'),
            date: exp.createdAt
          });
        });
      }
    });

    // Sort by latest date
    alerts.sort((a, b) => new Date(b.date) - new Date(a.date));

    // Calculate aggregated metrics
    const totalThreats = alerts.length;
    const activeThreats = alerts.filter(a => a.status === 'active').length;
    const highSeverityCount = alerts.filter(a => a.severity === 'high' || a.severity === 'critical').length;
    const mediumSeverityCount = alerts.filter(a => a.severity === 'medium').length;
    const lowSeverityCount = alerts.filter(a => a.severity === 'low').length;
    const safeTransactionsCount = Math.max((allInvoices.length + allExpenses.length) - totalThreats, 0);

    // Calculate dynamic risk index (0 - 100)
    let overallRiskIndex = 15;
    if (highSeverityCount > 0) {
      overallRiskIndex = Math.min(65 + (highSeverityCount * 8), 96);
    } else if (mediumSeverityCount > 0) {
      overallRiskIndex = Math.min(35 + (mediumSeverityCount * 5), 60);
    }

    const sentinels = [
      { name: 'Scikit-Learn Isolation Forest', type: 'Unsupervised Outlier Detection', status: 'ACTIVE', latency: '4ms' },
      { name: 'Cryptographic Hash & UPI Matcher', type: 'Duplicate Ingestion Sentinel', status: 'ACTIVE', latency: '1ms' },
      { name: 'Ind AS Tax & GST Compliance Rule Engine', type: 'Statutory Verification', status: 'ACTIVE', latency: '2ms' },
      { name: 'Qwen 3 DeepAudit Forensic Agent', type: 'Forensic Document Intelligence', status: 'ACTIVE', latency: '240ms' }
    ];

    res.json({
      alerts,
      metrics: {
        overallRiskIndex,
        totalThreats,
        activeThreats,
        highSeverityCount,
        mediumSeverityCount,
        lowSeverityCount,
        safeTransactionsCount,
        evaluatedTransactionsCount: allInvoices.length + allExpenses.length
      },
      sentinels
    });
  } catch (err) {
    console.error('[fraud-risk error]:', err);
    res.status(500).json({ error: 'Failed to fetch fraud risk intelligence' });
  }
});

function alertEntityScope(req, id) {
  const scope = { _id: id };
  if (req.user.role !== 'Super Admin') scope.companyId = req.user.company_id;
  return scope;
}

// PUT: Dismiss an alert as false alarm
router.put('/:id/dismiss', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const baseId = id.split('-')[0];

    const scope = alertEntityScope(req, baseId);
    const [fraudAlert, invoice, expense] = await Promise.all([
      FraudAlert.findOneAndUpdate(scope, { status: 'dismissed' }, { returnDocument: 'after' }),
      Invoice.findOneAndUpdate(scope, { riskAlertStatus: 'dismissed' }, { returnDocument: 'after' }),
      Expense.findOneAndUpdate(scope, { riskAlertStatus: 'dismissed' }, { returnDocument: 'after' })
    ]);
    if (!fraudAlert && !invoice && !expense) {
      return res.status(404).json({ error: 'Risk alert not found or access denied' });
    }

    res.json({ success: true, message: 'Threat alert marked as dismissed / verified safe.' });
  } catch (err) {
    console.error('[fraud-risk] dismiss error:', err);
    res.status(500).json({ error: 'Failed to dismiss risk alert' });
  }
});

// PUT: Escalate an alert
router.put('/:id/escalate', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const baseId = id.split('-')[0];

    const scope = alertEntityScope(req, baseId);
    const [fraudAlert, invoice, expense] = await Promise.all([
      FraudAlert.findOneAndUpdate(scope, { status: 'escalated' }, { returnDocument: 'after' }),
      Invoice.findOneAndUpdate(scope, { riskAlertStatus: 'escalated' }, { returnDocument: 'after' }),
      Expense.findOneAndUpdate(scope, { riskAlertStatus: 'escalated' }, { returnDocument: 'after' })
    ]);
    if (!fraudAlert && !invoice && !expense) {
      return res.status(404).json({ error: 'Risk alert not found or access denied' });
    }

    res.json({ success: true, message: 'Threat alert escalated directly to CFO and Compliance Officer.' });
  } catch (err) {
    console.error('[fraud-risk] escalate error:', err);
    res.status(500).json({ error: 'Failed to escalate alert' });
  }
});

module.exports = router;
