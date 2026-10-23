const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const authenticateToken = require('../middleware/auth');
const AuditLog = require('../models/AuditLog');

// Helper to guarantee array semantics
function ensureArray(value) {
  return Array.isArray(value) ? value : [];
}

const AGENT_LABELS = {
  invoiceAgent: 'Invoice Agent',
  expenseAgent: 'Expense Agent',
  bankReconAgent: 'Bank Recon Agent',
  paymentAgent: 'Payment Agent',
  fraudAgent: 'Fraud Detection Agent',
  reportingAgent: 'Reporting Agent',
  orchestrator: 'Autonomous Orchestrator',
  system: 'System Audit'
};

router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    let filter = {};

    if (companyId) {
      const ids = [companyId.toString()];
      if (mongoose.Types.ObjectId.isValid(companyId)) {
        ids.push(new mongoose.Types.ObjectId(companyId));
      }
      filter = { companyId: { $in: ids } };
    }

    // Fetch real audit log entries from the database
    const rawLogs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(200);
    const logs = ensureArray(rawLogs);

    // Format audit logs with rich data for real scenarios
    const formatted = logs.map(log => {
      const agentKey = log.agent || 'system';
      const userLabel = AGENT_LABELS[agentKey] || log.agent || 'System';
      const createdDate = log.createdAt 
        ? (typeof log.createdAt === 'string' ? log.createdAt : log.createdAt.toISOString())
        : new Date().toISOString();

      return {
        id: log._id,
        action: log.action,
        rawAction: log.action,
        agent: agentKey,
        user: userLabel,
        entityType: log.entityType || 'General',
        entityId: log.entityId || null,
        decision: log.decision || 'info',
        confidence: log.confidence != null ? log.confidence : null,
        reasoning: log.reasoning || null,
        input: log.input || null,
        metadata: log.metadata || null,
        date: createdDate,
        details: log.reasoning || (log.decision ? `Decision: ${log.decision}` : null) || (log.entityType ? `${log.entityType} ${log.entityId || ''}`.trim() : null) || 'Action recorded in audit ledger'
      };
    });

    res.json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch audit trail' });
  }
});

module.exports = router;
