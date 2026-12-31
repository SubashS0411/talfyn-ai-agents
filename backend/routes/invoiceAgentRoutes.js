/**
 * routes/invoiceAgentRoutes.js
 *
 * Thin HTTP adapter that calls into agents/invoiceAgent.
 * All business logic lives in the agent; this file only handles:
 *   - Authentication
 *   - HTTP request/response shaping
 *   - 202 async kick-off vs 200 sync result
 *
 * Mounted in server.js as:
 *   app.use('/api/agent/invoice', require('./routes/invoiceAgentRoutes'));
 */

'use strict';

const express            = require('express');
const router             = express.Router();
const authenticateToken  = require('../middleware/auth');
const Invoice            = require('../models/Invoice');
const { handleBusinessEvent } = require('../orchestrator');
const { logStep }             = require('../services/auditService');

/**
 * POST /api/agent/invoice/:id/process
 *
 * Trigger the Invoice Processing Agent for an existing invoice.
 * Returns 202 immediately and runs the agent asynchronously so the
 * HTTP request is not held open during LLM inference.
 *
 * Body (optional):
 *   { "sync": true }  →  runs synchronously and returns the full result
 */
router.post('/:id/process', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const invoiceId = req.params.id;

    // Verify the invoice exists and belongs to this company (tenant isolation)
    const invoice = await Invoice.findOne({ _id: invoiceId, companyId });
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found or access denied' });
    }

    const payload = {
      invoiceId,
      companyId,
      triggeredBy: req.user.sub || req.user.id
    };

    if (req.body?.sync === true) {
      // ── Synchronous mode (for testing / demo) ──────────────────────────────
      const orchResult = await handleBusinessEvent('invoice', payload, { sync: true });
      const step = orchResult.steps?.[0]?.result || {};
      return res.json({
        message:  `Invoice agent completed: ${step.decision || 'completed'}`,
        decision: step.decision,
        reason:   step.reason,
        invoice:  step.invoice,
        orchestration: orchResult
      });
    }

    // ── Asynchronous mode (default — returns 202 immediately) ─────────────────
    const queueResult = await handleBusinessEvent('invoice', payload, { sync: false });
    return res.status(202).json({
      message:   'Invoice Processing Agent triggered. Check invoice status for updates.',
      invoiceId,
      jobId:     queueResult.jobId
    });

  } catch (err) {
    console.error('[invoiceAgentRoutes] Unexpected error:', err);
    res.status(500).json({ error: 'Failed to trigger Invoice Processing Agent' });
  }
});

/**
 * GET /api/agent/invoice/:id/status
 *
 * Returns the current processing status and AI decision for an invoice.
 * Lightweight — no agent logic here, just a DB read.
 */
router.get('/:id/status', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const invoice   = await Invoice.findOne({ _id: req.params.id, companyId })
      .select('status risk_level extractedData aiRecommendation explanation findings updatedAt');

    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found or access denied' });
    }

    res.json(invoice);
  } catch (err) {
    console.error('[invoiceAgentRoutes] Status error:', err);
    res.status(500).json({ error: 'Failed to fetch invoice agent status' });
  }
});

module.exports = router;
