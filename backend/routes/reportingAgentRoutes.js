'use strict';

/**
 * routes/reportingAgentRoutes.js
 *
 * Thin HTTP adapter for the Financial Reporting Agent.
 * Business logic lives entirely in agents/reportingAgent.
 *
 * Mounted in server.js as:
 *   app.use('/api/agent/reporting', require('./routes/reportingAgentRoutes'));
 */

const express                = require('express');
const router                 = express.Router();
const authenticateToken      = require('../middleware/auth');
const Report                 = require('../models/Report');
const { handleBusinessEvent } = require('../orchestrator');

/**
 * POST /api/agent/reporting/generate
 *
 * Generate financial report for the given period.
 * Default: async (202). Pass body { "sync": true } for immediate response.
 */
router.post('/generate', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const triggeredBy = req.user.sub || req.user.id;
    const { startDate, endDate, label, sync } = req.body || {};

    const payload = {
      dateRange: { startDate, endDate, label },
      companyId,
      triggeredBy
    };

    if (sync === true) {
      const orchResult = await handleBusinessEvent('report', payload, { sync: true });
      const step = orchResult.steps?.[0]?.result || {};
      return res.json({
        message: step.isReliable ? 'Report generated and published.' : 'Report generated with inconsistencies: FLAGGED.',
        report: step.report,
        isReliable: step.isReliable,
        status: step.status,
        summary: step.summary,
        inconsistencies: step.inconsistencies,
        orchestration: orchResult
      });
    }

    const queueResult = await handleBusinessEvent('report', payload, { sync: false });
    return res.status(202).json({
      message: 'Financial report generation initiated in background.',
      status: 'processing',
      jobId: queueResult.jobId
    });

  } catch (err) {
    console.error('[reportingAgentRoutes] Error generating report:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

/**
 * GET /api/agent/reporting/latest
 *
 * Retrieve the latest generated financial report for the company.
 */
router.get('/latest', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const latestReport = await Report.findOne({ companyId })
      .sort({ createdAt: -1 });

    if (!latestReport) {
      return res.status(404).json({ message: 'No financial reports generated yet.' });
    }

    return res.json(latestReport);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

/**
 * GET /api/agent/reporting/history
 *
 * List all historical reports generated for the company.
 */
router.get('/history', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const reports = await Report.find({ companyId })
      .sort({ createdAt: -1 })
      .limit(20);

    return res.json(reports);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

module.exports = router;
