'use strict';

/**
 * routes/bankReconAgentRoutes.js
 *
 * Thin HTTP adapter for the Bank Reconciliation Agent.
 * Business logic lives entirely in agents/bankReconAgent — this file only:
 *   - Authenticates the request
 *   - Validates ownership (tenant isolation)
 *   - Shapes HTTP responses
 *
 * Mounted in server.js as:
 *   app.use('/api/agent/bank-recon', require('./routes/bankReconAgentRoutes'));
 */

const express                = require('express');
const router                 = express.Router();
const authenticateToken      = require('../middleware/auth');
const BankTransaction        = require('../models/BankTransaction');
const { handleBusinessEvent } = require('../orchestrator');
const { logStep }             = require('../services/auditService');

/**
 * POST /api/agent/bank-recon/:id/process
 *
 * Trigger the Bank Reconciliation Agent for an existing transaction.
 * Default: async (202) — returns immediately, agent runs in background.
 * Pass body { "sync": true } for synchronous execution (useful for testing/demo).
 */
router.post('/:id/process', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const txnId     = req.params.id;

    // Tenant isolation check
    const txn = await BankTransaction.findOne({ _id: txnId, companyId });
    if (!txn) {
      return res.status(404).json({ error: 'Bank transaction not found or access denied' });
    }

    // Prevent re-running already finalized matches
    if (txn.status === 'matched') {
      return res.status(409).json({
        error:       'Transaction is already matched. Re-reconciliation not permitted.',
        status:      txn.status,
        matchedTo:   txn.matchedTo,
        explanation: txn.aiMatchExplanation
      });
    }

    const payload = {
      transactionId: txnId,
      companyId,
      triggeredBy: req.user.sub || req.user.id
    };

    if (req.body?.sync === true) {
      // ── Synchronous mode ───────────────────────────────────────────────────
      const orchResult = await handleBusinessEvent('bankTransaction', payload, { sync: true });
      const step = orchResult.steps?.[0]?.result || {};
      return res.json({
        message:     `Bank recon agent completed: ${step.decision || 'completed'}`,
        decision:    step.decision,
        explanation: step.explanation,
        confidence:  step.confidence,
        transaction: step.transaction,
        orchestration: orchResult
      });
    }

    // ── Asynchronous mode (default) ──────────────────────────────────────────
    const queueResult = await handleBusinessEvent('bankTransaction', payload, { sync: false });
    return res.status(202).json({
      message:       'Bank reconciliation initiated. Polling status available.',
      status:        'processing',
      transactionId: txnId,
      jobId:         queueResult.jobId
    });

  } catch (err) {
    console.error('[bankReconAgentRoutes] Route error:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

/**
 * POST /api/agent/bank-recon/batch
 *
 * Batch process all unmatched bank transactions for the company.
 */
router.post('/batch', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const unmatched = await BankTransaction.find({
      companyId,
      status: { $in: ['unmatched', 'needs_review'] }
    });

    if (unmatched.length === 0) {
      return res.json({ message: 'No unmatched transactions to reconcile.', count: 0 });
    }

    const runOptions = { triggeredBy: req.user.sub || req.user.id };

    if (req.body?.sync === true) {
      const results = [];
      for (const txn of unmatched) {
        try {
          const res = await runBankReconAgent(txn._id.toString(), runOptions);
          results.push({ id: txn._id, decision: res.decision, confidence: res.confidence });
        } catch (err) {
          results.push({ id: txn._id, error: err.message });
        }
      }
      return res.json({ message: `Reconciled ${results.length} transactions.`, results });
    }

    // Async batch execution
    setImmediate(async () => {
      for (const txn of unmatched) {
        try {
          await runBankReconAgent(txn._id.toString(), runOptions);
        } catch (err) {
          console.error(`[bankReconAgentRoutes] Batch failed for txn ${txn._id}:`, err.message);
        }
      }
    });

    return res.status(202).json({
      message: `Batch reconciliation initiated for ${unmatched.length} transactions.`,
      count: unmatched.length
    });

  } catch (err) {
    console.error('[bankReconAgentRoutes] Batch route error:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

/**
 * GET /api/agent/bank-recon/:id/status
 *
 * Query the latest reconciliation status, confidence, and AI explanation.
 */
router.get('/:id/status', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const txn = await BankTransaction.findOne({ _id: req.params.id, companyId });

    if (!txn) {
      return res.status(404).json({ error: 'Bank transaction not found or access denied' });
    }

    return res.json({
      transactionId:      txn._id,
      status:             txn.status,
      matchedTo:          txn.matchedTo,
      aiMatchConfidence:  txn.aiMatchConfidence,
      aiMatchExplanation: txn.aiMatchExplanation,
      amount:             txn.amount,
      description:        txn.description,
      date:               txn.date
    });

  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

module.exports = router;
