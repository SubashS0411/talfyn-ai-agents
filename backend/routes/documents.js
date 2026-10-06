const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');

router.get('/', authenticateToken, async (req, res) => {
  try {
    // Return mock documents
    res.json([
      { id: 1, name: "Q3_Financial_Report.pdf", type: "pdf", size: "2.4 MB", date: new Date().toISOString(), uploadedBy: "Acme Admin" },
      { id: 2, name: "Employee_Handbook.docx", type: "word", size: "1.1 MB", date: new Date(Date.now() - 86400000).toISOString(), uploadedBy: "HR Department" }
    ]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
});

module.exports = router;
