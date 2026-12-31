'use strict';

/**
 * routes/paymentAgentRoutes.js
 *
 * Thin HTTP adapter for the Payment Follow-up Agent.
 * Business logic lives entirely in agents/paymentAgent.
 *
 * Mounted in server.js as:
 *   app.use('/api/agent/payment', require('./routes/paymentAgentRoutes'));
 */

const express               = require('express');
const router                = express.Router();
const authenticateToken     = require('../middleware/auth');
const Payment               = require('../models/Payment');
const { handleBusinessEvent } = require('../orchestrator');
const { getSchedulerStatus }  = require('../agents/paymentAgent/followUpScheduler');

/**
 * POST /api/agent/payment/trigger
 *
 * Run an on-demand scan of all overdue payments for the authenticated tenant.
 * Default: async (202) via queue/worker.
 * Pass body { "sync": true } for immediate synchronous execution (testing/demo).
 */
router.post('/trigger', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const triggeredBy = req.user.sub || req.user.id;
    const payload = { companyId, triggeredBy };

    if (req.body?.sync === true) {
      const orchResult = await handleBusinessEvent('payment', payload, { sync: true });
      const summary = orchResult.steps?.[0]?.result || {};
      return res.json({
        message: 'Payment Follow-up Agent completed.',
        summary,
        orchestration: orchResult
      });
    }

    const queueResult = await handleBusinessEvent('payment', payload, { sync: false });
    return res.status(202).json({
      message: 'Payment follow-up scan scheduled.',
      jobId: queueResult.jobId,
      mode: queueResult.mode
    });

  } catch (err) {
    console.error('[paymentAgentRoutes] Error triggering agent:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

/**
 * POST /api/agent/payment/:id/follow-up
 *
 * Trigger an immediate follow-up on a specific payment.
 */
router.post('/:id/follow-up', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const paymentId = req.params.id;

    const payment = await Payment.findOne({ _id: paymentId, companyId });
    if (!payment) {
      return res.status(404).json({ error: 'Payment not found or access denied' });
    }

    const orchResult = await handleBusinessEvent('payment', {
      paymentId,
      companyId,
      triggeredBy: req.user.sub || req.user.id
    }, { sync: true });

    const step = orchResult.steps?.[0]?.result || {};
    return res.json({
      message: 'Follow-up processed for payment.',
      result: step.results?.[0] || step,
      orchestration: orchResult
    });

  } catch (err) {
    console.error('[paymentAgentRoutes] Error processing single payment:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

/**
 * GET /api/agent/payment/status
 *
 * Returns summary of overdue counts, follow-up metrics, and scheduler state.
 */
router.get('/status', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const now = new Date();

    const [overdueCount, followUpActiveCount, disputedCount, scheduler] = await Promise.all([
      Payment.countDocuments({ companyId, dueDate: { $lt: now }, status: { $ne: 'completed' } }),
      Payment.countDocuments({ companyId, status: 'follow_up' }),
      Payment.countDocuments({ companyId, status: 'disputed' }),
      getSchedulerStatus()
    ]);

    return res.json({
      overduePayments: overdueCount,
      activeFollowUps: followUpActiveCount,
      disputedPayments: disputedCount,
      scheduler
    });

  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

module.exports = router;
