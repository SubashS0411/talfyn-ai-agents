const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Integration = require('../models/Integration');

// GET: Fetch company integrations
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;

    // Fetch integrations for this company from the database
    let integrations = await Integration.find({ companyId });

    // If no integrations exist yet for this company, seed the default options as disconnected
    if (integrations.length === 0) {
      const defaults = [
        { companyId, key: 'quickbooks', name: 'QuickBooks Online', status: 'disconnected', lastSync: null },
        { companyId, key: 'xero', name: 'Xero', status: 'disconnected', lastSync: null },
        { companyId, key: 'sap', name: 'SAP ERP', status: 'disconnected', lastSync: null }
      ];
      integrations = await Integration.insertMany(defaults);
    }

    // Format for the frontend (use 'key' as 'id')
    const formatted = integrations.map(i => ({
      id: i.key,
      name: i.name,
      status: i.status,
      lastSync: i.lastSync ? i.lastSync.toISOString() : null
    }));

    res.json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch integrations' });
  }
});

// PUT: Toggle integration connection status
router.put('/:key/toggle', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const integration = await Integration.findOne({ companyId, key: req.params.key });

    if (!integration) {
      return res.status(404).json({ error: 'Integration not found' });
    }

    integration.status = integration.status === 'connected' ? 'disconnected' : 'connected';
    integration.lastSync = integration.status === 'connected' ? new Date() : null;
    await integration.save();

    res.json({
      id: integration.key,
      name: integration.name,
      status: integration.status,
      lastSync: integration.lastSync ? integration.lastSync.toISOString() : null
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to toggle integration' });
  }
});

module.exports = router;
