const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');

router.get('/', authenticateToken, async (req, res) => {
  try {
    // Return mock audit trail data
    res.json([
      { id: 1, action: "User Login", user: "Acme Admin", date: new Date().toISOString(), details: "Logged in successfully" },
      { id: 2, action: "Policy Created", user: "Acme Admin", date: new Date(Date.now() - 3600000).toISOString(), details: "Created new policy 'Lunch'" }
    ]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch audit trail' });
  }
});

module.exports = router;
