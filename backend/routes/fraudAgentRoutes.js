'use strict';

/**
 * routes/fraudAgentRoutes.js
 *
 * Thin HTTP adapter for the Fraud Investigation Agent.
 * Business logic lives entirely in agents/fraudAgent.
 *
 * Mounted in server.js as:
 *   app.use('/api/agent/fraud', require('./routes/fraudAgentRoutes'));
 */

const express              = require('express');
const router               = express.Router();
const authenticateToken    = require('../middleware/auth');
const FraudAlert           = require('../models/FraudAlert');
const BankTransaction      = require('../models/BankTransaction');
const { handleBusinessEvent } = require('../orchestrator');

/**
 * POST /api/agent/fraud/:id/investigate
 *
 * Trigger fraud investigation on a transaction.
 * Default: async (202). Pass { "sync": true } for immediate response.
 */
router.post('/:id/investigate', authenticateToken, async (req, res) => {
  try {
    const txnId = req.params.id;
    const companyId = req.user.company_id;
    const triggeredBy = req.user.sub || req.user.id;

    const payload = {
      transactionId: txnId,
      companyId,
      triggeredBy
    };

    if (req.body?.sync === true) {
      const orchResult = await handleBusinessEvent('fraudCheck', payload, { sync: true });
      const step = orchResult.steps?.[0]?.result || {};
      return res.json({
        message: step.flagged ? 'Fraud investigation completed: ANOMALY FLAGGED.' : 'Fraud investigation completed: CLEARED.',
        result: step,
        orchestration: orchResult
      });
    }

    const queueResult = await handleBusinessEvent('fraudCheck', payload, { sync: false });
    return res.status(202).json({
      message: 'Fraud investigation initiated in background.',
      transactionId: txnId,
      jobId: queueResult.jobId
    });

  } catch (err) {
    console.error('[fraudAgentRoutes] Error investigating transaction:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

/**
 * POST /api/agent/fraud/scan
 *
 * Batch scan recent transactions for the company.
 */
router.post('/scan', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const triggeredBy = req.user.sub || req.user.id;

    const recentTxns = await BankTransaction.find({ companyId })
      .sort({ createdAt: -1 })
      .limit(10);

    if (req.body?.sync === true) {
      const findings = [];
      for (const txn of recentTxns) {
        try {
          const res = await runFraudAgent(txn._id.toString(), { triggeredBy });
          if (res.flagged) findings.push(res);
        } catch {
          // Continue scanning
        }
      }
      return res.json({
        scanned: recentTxns.length,
        flaggedCount: findings.length,
        findings
      });
    }

    setImmediate(async () => {
      for (const txn of recentTxns) {
        try {
          await runFraudAgent(txn._id.toString(), { triggeredBy });
        } catch (err) {
          console.error(`[fraudAgentRoutes] Scan failed for txn ${txn._id}:`, err.message);
        }
      }
    });

    return res.status(202).json({
      message: `Initiated fraud scan across ${recentTxns.length} recent transactions.`,
      count: recentTxns.length
    });

  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

/**
 * GET /api/agent/fraud/alerts
 *
 * List all active fraud alerts for the authenticated tenant.
 */
router.get('/alerts', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const alerts = await FraudAlert.find({
      companyId,
      status: { $in: ['open', 'investigating'] }
    }).sort({ riskScore: -1, createdAt: -1 });

    return res.json(alerts);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

/**
 * POST /api/agent/fraud/alerts/:id/resolve
 *
 * Mark a fraud alert as resolved or dismissed by human finance reviewer.
 */
router.post('/alerts/:id/resolve', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const { action } = req.body; // 'resolved' or 'dismissed'

    const alert = await FraudAlert.findOneAndUpdate(
      { _id: req.params.id, companyId },
      {
        status: action === 'dismissed' ? 'dismissed' : 'resolved',
        resolvedBy: req.user.sub || req.user.id,
        resolvedAt: new Date()
      },
      { returnDocument: 'after' }
    );

    if (!alert) return res.status(404).json({ error: 'Fraud alert not found' });
    return res.json({ message: `Alert marked as ${alert.status}`, alert });

  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

module.exports = router;
