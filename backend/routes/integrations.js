const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');

router.get('/', authenticateToken, async (req, res) => {
  try {
    // Return mock integrations
    res.json([
      { id: "quickbooks", name: "QuickBooks Online", status: "connected", lastSync: new Date().toISOString() },
      { id: "xero", name: "Xero", status: "disconnected", lastSync: null },
      { id: "sap", name: "SAP ERP", status: "disconnected", lastSync: null }
    ]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch integrations' });
  }
});

module.exports = router;
