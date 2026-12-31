'use strict';

/**
 * routes/orchestratorRoutes.js
 *
 * Central HTTP adapter for the Talfyn AI Orchestrator.
 * Routes incoming business events through `handleBusinessEvent(...)`.
 *
 * Mounted in server.js as:
 *   app.use('/api/orchestrator', require('./routes/orchestratorRoutes'));
 */

const express = require('express');
const router  = express.Router();
const authenticateToken = require('../middleware/auth');
const orchestrator = require('../orchestrator');

/**
 * POST /api/orchestrator/event
 *
 * Universal business event dispatcher.
 * Body:
 *   {
 *     "eventType": "invoice" | "expense" | "bankTransaction" | "payment" | "fraudCheck" | "report",
 *     "payload": { ... },
 *     "sync": false
 *   }
 */
router.post('/event', authenticateToken, async (req, res) => {
  try {
    const { eventType, payload = {}, sync } = req.body || {};

    if (!eventType) {
      return res.status(400).json({ error: "Missing required 'eventType' field in body." });
    }

    const companyId   = req.user?.role === 'Super Admin' 
      ? (payload.companyId || req.user?.company_id) 
      : req.user?.company_id;
    const triggeredBy = req.user?.sub || req.user?.id || 'api';

    const enrichedPayload = {
      ...payload,
      companyId,
      triggeredBy
    };

    const isSync = sync === true || req.query?.sync === 'true';
    const result = await orchestrator.handleBusinessEvent(eventType, enrichedPayload, { sync: isSync });

    if (isSync) {
      return res.status(200).json(result);
    }

    return res.status(202).json(result);

  } catch (err) {
    console.error('[orchestratorRoutes] Error handling event:', err);
    return res.status(500).json({ error: err.message || 'Internal orchestrator error' });
  }
});

/**
 * POST /api/orchestrator/event/:eventType
 *
 * Convenient parameterized event endpoint.
 * Example: POST /api/orchestrator/event/invoice
 */
router.post('/event/:eventType', authenticateToken, async (req, res) => {
  try {
    const { eventType } = req.params;
    const { sync, ...bodyPayload } = req.body || {};

    // Allow payload directly in body or nested inside 'payload' key
    const payload = bodyPayload.payload ? bodyPayload.payload : bodyPayload;

    const companyId   = req.user?.role === 'Super Admin' 
      ? (payload.companyId || req.user?.company_id) 
      : req.user?.company_id;
    const triggeredBy = req.user?.sub || req.user?.id || 'api';

    const enrichedPayload = {
      ...payload,
      companyId,
      triggeredBy
    };

    const isSync = sync === true || req.query?.sync === 'true';
    const result = await handleBusinessEvent(eventType, enrichedPayload, { sync: isSync });

    if (isSync) {
      return res.status(200).json(result);
    }

    return res.status(202).json(result);

  } catch (err) {
    console.error(`[orchestratorRoutes] Error handling event ${req.params.eventType}:`, err);
    return res.status(500).json({ error: err.message || 'Internal orchestrator error' });
  }
});

module.exports = router;
