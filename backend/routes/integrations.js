const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Integration = require('../models/Integration');

// GET: Fetch company integrations (All third-party connectors are strictly classified as Future Work)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;

    let integrations = await Integration.find({ companyId });

    if (integrations.length === 0) {
      const defaults = [
        { companyId, key: 'quickbooks', name: 'QuickBooks Online', status: 'future_work', lastSync: null },
        { companyId, key: 'xero', name: 'Xero', status: 'future_work', lastSync: null },
        { companyId, key: 'sap', name: 'SAP ERP', status: 'future_work', lastSync: null }
      ];
      integrations = await Integration.insertMany(defaults);
    }

    // Format for the frontend (cleanly relabel as Future Work)
    const formatted = integrations.map(i => ({
      id: i.key,
      name: i.name,
      status: 'future_work',
      isFutureWork: true,
      lastSync: null
    }));

    res.json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch integrations' });
  }
});

// PUT: Third-party connectors are future work, reject fake sync claims
router.put('/:key/toggle', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const integration = await Integration.findOne({ companyId, key: req.params.key });

    if (!integration) {
      return res.status(404).json({ error: 'Integration not found' });
    }

    // Explicitly maintain future_work status — do not simulate mock live sync
    integration.status = 'future_work';
    integration.lastSync = null;
    await integration.save();

    res.json({
      id: integration.key,
      name: integration.name,
      status: 'future_work',
      isFutureWork: true,
      message: `${integration.name} connector is scheduled as future work. Live sync requires production API credentials.`
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to toggle integration' });
  }
});

module.exports = router;
