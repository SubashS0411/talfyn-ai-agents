'use strict';

/**
 * routes/expenseAgentRoutes.js
 *
 * Thin HTTP adapter for the Expense Management Agent.
 * Business logic lives entirely in agents/expenseAgent — this file only:
 *   - Authenticates the request
 *   - Validates ownership (tenant isolation)
 *   - Shapes HTTP response
 *
 * Mounted in server.js as:
 *   app.use('/api/agent/expense', require('./routes/expenseAgentRoutes'));
 */

const express            = require('express');
const router             = express.Router();
const authenticateToken  = require('../middleware/auth');
const Expense            = require('../models/Expense');
const { runExpenseAgent }= require('../agents/expenseAgent/index');
const { logStep }        = require('../services/auditService');

/**
 * POST /api/agent/expense/:id/process
 *
 * Trigger the Expense Management Agent for an existing expense.
 * Default: async (202) — returns immediately, agent runs in background.
 * Pass body { "sync": true } for synchronous execution (useful for demo/testing).
 */
router.post('/:id/process', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const expenseId = req.params.id;

    // Tenant isolation check
    const expense = await Expense.findOne({ _id: expenseId, companyId });
    if (!expense) {
      return res.status(404).json({ error: 'Expense not found or access denied' });
    }

    // Prevent re-running on already-terminal states
    if (['approved', 'rejected'].includes(expense.status)) {
      return res.status(409).json({
        error:  `Expense is already ${expense.status}. Re-run not permitted.`,
        status: expense.status
      });
    }

    const runOptions = { triggeredBy: req.user.sub };

    if (req.body?.sync === true) {
      // ── Synchronous mode ───────────────────────────────────────────────────
      const result = await runExpenseAgent(expenseId, runOptions);
      return res.json({
        message:    `Expense agent completed: ${result.decision}`,
        decision:   result.decision,
        reason:     result.reason,
        violations: result.violations || [],
        expense:    result.expense
      });
    }

    // ── Asynchronous mode (default) ─────────────────────────────────────────
    res.status(202).json({
      message:   'Expense Management Agent triggered. Check expense status for updates.',
      expenseId
    });

    setImmediate(async () => {
      try {
        await runExpenseAgent(expenseId, runOptions);
      } catch (err) {
        console.error(`[expenseAgentRoutes] Agent run failed for expense ${expenseId}:`, err.message);
        await logStep({
          agent:      'expenseAgent',
          action:     'RUN_ERROR',
          companyId,
          entityType: 'Expense',
          entityId:   expenseId,
          reasoning:  err.message,
          decision:   'error'
        });
      }
    });

  } catch (err) {
    console.error('[expenseAgentRoutes] Unexpected error:', err);
    res.status(500).json({ error: 'Failed to trigger Expense Management Agent' });
  }
});

/**
 * GET /api/agent/expense/:id/status
 *
 * Lightweight status poll — no agent logic, just a DB read.
 */
router.get('/:id/status', authenticateToken, async (req, res) => {
  try {
    const expense = await Expense.findOne({
      _id:       req.params.id,
      companyId: req.user.company_id
    }).select('status risk_level policyCheck updatedAt');

    if (!expense) {
      return res.status(404).json({ error: 'Expense not found or access denied' });
    }

    res.json(expense);
  } catch (err) {
    console.error('[expenseAgentRoutes] Status error:', err);
    res.status(500).json({ error: 'Failed to fetch expense agent status' });
  }
});

module.exports = router;
