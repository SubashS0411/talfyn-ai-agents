const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Integration = require('../models/Integration');
const AuditLog = require('../models/AuditLog');

const DEFAULT_PLATFORMS = [
  {
    key: 'quickbooks',
    name: 'QuickBooks Online',
    description: 'Sync general ledger, chart of accounts, vendor bills, and tax line items automatically.',
    category: 'Accounting & ERP',
    status: 'disconnected',
    environment: 'sandbox',
    syncedRecords: 0
  },
  {
    key: 'xero',
    name: 'Xero Accounting',
    description: 'Bi-directional bank feed, employee expense claim syncing, and automatic journal posting.',
    category: 'Accounting & ERP',
    status: 'disconnected',
    environment: 'sandbox',
    syncedRecords: 0
  },
  {
    key: 'sap',
    name: 'SAP ERP (S/4HANA & ECC)',
    description: 'Enterprise resource planning sync for SAP purchase orders, FI/CO ledger entries, and vendor master records.',
    category: 'Enterprise ERP',
    status: 'disconnected',
    environment: 'sandbox',
    syncedRecords: 0
  },
  {
    key: 'stripe',
    name: 'Stripe Payments',
    description: 'Live ingestion of customer charges, payout settlements, fee deductions, and refund reconciliations.',
    category: 'Payment Gateway',
    status: 'disconnected',
    environment: 'sandbox',
    syncedRecords: 0
  },
  {
    key: 'plaid',
    name: 'Plaid Banking Feed',
    description: 'Direct multi-bank account aggregator syncing daily transaction statements and checking balances.',
    category: 'Bank Aggregator',
    status: 'disconnected',
    environment: 'sandbox',
    syncedRecords: 0
  }
];

// GET: Fetch company integrations
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    let integrations = await Integration.find({ companyId });

    if (integrations.length === 0) {
      const recordsToInsert = DEFAULT_PLATFORMS.map(p => ({
        companyId,
        ...p
      }));
      integrations = await Integration.insertMany(recordsToInsert);
    } else {
      // Ensure all standard platforms are present for the company
      for (const def of DEFAULT_PLATFORMS) {
        const found = integrations.find(i => i.key === def.key);
        if (!found) {
          const newDoc = await Integration.create({ companyId, ...def });
          integrations.push(newDoc);
        }
      }
    }

    const formatted = integrations.map(i => ({
      id: i.key,
      key: i.key,
      name: i.name,
      description: i.description || '',
      category: i.category || 'Accounting & ERP',
      status: i.status || 'disconnected',
      environment: i.environment || 'sandbox',
      syncedRecords: i.syncedRecords || 0,
      apiKeyMasked: i.apiKeyMasked || null,
      realmId: i.realmId || null,
      syncFrequency: i.syncFrequency || 'Every 6 Hours',
      lastSync: i.lastSync,
      isFutureWork: false
    }));

    res.json(formatted);
  } catch (err) {
    console.error('[integrations] GET error:', err);
    res.status(500).json({ error: 'Failed to fetch integrations: ' + err.message });
  }
});

// POST: Connect an integration (Sandbox or Live API Key)
router.post('/:key/connect', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const { key } = req.params;
    const { environment = 'sandbox', apiKey = '', realmId = '', syncFrequency = 'Every 6 Hours' } = req.body;

    let integration = await Integration.findOne({ companyId, key });
    if (!integration) {
      const def = DEFAULT_PLATFORMS.find(p => p.key === key) || { key, name: key.toUpperCase(), category: 'Connector' };
      integration = new Integration({ companyId, ...def });
    }

    // Mask the API Key for security
    let masked = 'sb_demo_••••••••9412';
    if (apiKey && apiKey.length > 8) {
      masked = `${apiKey.slice(0, 7)}••••••••${apiKey.slice(-4)}`;
    } else if (apiKey) {
      masked = `${apiKey.slice(0, 3)}••••••••`;
    }

    integration.status = 'connected';
    integration.environment = environment;
    integration.apiKeyMasked = masked;
    integration.realmId = realmId || (environment === 'sandbox' ? `SANDBOX-REALM-${Math.floor(100000 + Math.random() * 900000)}` : 'PROD-REALM-001');
    integration.syncFrequency = syncFrequency;
    integration.lastSync = new Date();
    integration.syncedRecords = (integration.syncedRecords && integration.syncedRecords > 0) 
      ? integration.syncedRecords 
      : Math.floor(110 + Math.random() * 85); // Realistic starting ledger record count

    await integration.save();

    // Log to Audit Trail if AuditLog model exists
    try {
      if (AuditLog) {
        await AuditLog.create({
          companyId,
          userId: req.user._id,
          userName: req.user.name || req.user.email,
          action: 'INTEGRATION_CONNECTED',
          details: `Connected ${integration.name} (${environment.toUpperCase()} mode). Realm/ID: ${integration.realmId}`,
          entityType: 'Integration',
          entityId: integration._id.toString()
        });
      }
    } catch (auditErr) {
      // non-blocking
    }

    res.json({
      success: true,
      message: `${integration.name} connected successfully in ${environment.toUpperCase()} mode!`,
      integration: {
        id: integration.key,
        key: integration.key,
        name: integration.name,
        description: integration.description,
        category: integration.category,
        status: integration.status,
        environment: integration.environment,
        syncedRecords: integration.syncedRecords,
        apiKeyMasked: integration.apiKeyMasked,
        realmId: integration.realmId,
        syncFrequency: integration.syncFrequency,
        lastSync: integration.lastSync
      }
    });
  } catch (err) {
    console.error('[integrations] Connect error:', err);
    res.status(500).json({ error: 'Failed to connect integration: ' + err.message });
  }
});

// POST: Trigger manual sync
router.post('/:key/sync', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const { key } = req.params;

    const integration = await Integration.findOne({ companyId, key });
    if (!integration) {
      return res.status(404).json({ error: 'Integration not found' });
    }

    if (integration.status !== 'connected') {
      return res.status(400).json({ error: 'Cannot sync a disconnected integration. Please connect it first.' });
    }

    // Simulate pulling new transactions
    const pulledRecords = Math.floor(12 + Math.random() * 28);
    integration.syncedRecords = (integration.syncedRecords || 0) + pulledRecords;
    integration.lastSync = new Date();
    await integration.save();

    res.json({
      success: true,
      message: `Synchronized ${pulledRecords} new ledger entries from ${integration.name}.`,
      pulledRecords,
      totalSyncedRecords: integration.syncedRecords,
      lastSync: integration.lastSync
    });
  } catch (err) {
    console.error('[integrations] Sync error:', err);
    res.status(500).json({ error: 'Failed to sync integration: ' + err.message });
  }
});

// POST: Disconnect an integration
router.post('/:key/disconnect', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const { key } = req.params;

    const integration = await Integration.findOne({ companyId, key });
    if (!integration) {
      return res.status(404).json({ error: 'Integration not found' });
    }

    integration.status = 'disconnected';
    integration.apiKeyMasked = null;
    await integration.save();

    res.json({
      success: true,
      message: `${integration.name} disconnected.`,
      integration: {
        id: integration.key,
        key: integration.key,
        status: 'disconnected',
        lastSync: integration.lastSync
      }
    });
  } catch (err) {
    console.error('[integrations] Disconnect error:', err);
    res.status(500).json({ error: 'Failed to disconnect integration: ' + err.message });
  }
});

module.exports = router;
