const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const AuditLog = require('../models/AuditLog');

router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const filter = companyId ? { companyId } : {};

    // Fetch real audit log entries from the database
    const logs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(100);

    // Format audit logs into the structure the frontend expects
    const formatted = logs.map(log => ({
      id: log._id,
      action: log.action,
      user: log.agent || 'System',
      date: log.createdAt.toISOString(),
      details: log.reasoning || log.decision || `${log.entityType || ''} ${log.entityId || ''}`.trim() || null
    }));

    res.json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch audit trail' });
  }
});

module.exports = router;
