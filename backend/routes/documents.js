const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const Invoice = require('../models/Invoice');

// In-memory corporate document store per company
let corporateDocs = [
  { id: 'doc-1', companyId: 'all', name: "Q3_Financial_Summary.pdf", type: "pdf", size: "2.4 MB", date: new Date().toISOString(), uploadedBy: "Finance Lead", archived: false },
  { id: 'doc-2', companyId: 'all', name: "Vendor_Master_Contract_2026.pdf", type: "pdf", size: "3.8 MB", date: new Date(Date.now() - 86400000).toISOString(), uploadedBy: "Legal Ops", archived: false },
  { id: 'doc-3', companyId: 'all', name: "Corporate_Expense_Policy_Manual.docx", type: "word", size: "1.1 MB", date: new Date(Date.now() - 172800000).toISOString(), uploadedBy: "HR Department", archived: false }
];

router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    // Combine corporate documents and invoices
    const userDocs = corporateDocs.filter(d => d.companyId === 'all' || d.companyId === companyId);
    
    // Also include uploaded invoices as searchable documents
    if (companyId) {
      const invoices = await Invoice.find({ companyId }).sort({ createdAt: -1 });
      const invoiceDocs = invoices.map(inv => ({
        id: inv._id.toString(),
        companyId: companyId,
        name: inv.fileName || `Invoice_${inv._id}.pdf`,
        type: 'pdf',
        size: '1.2 MB',
        date: inv.createdAt,
        uploadedBy: 'Accounts Payable',
        archived: inv.status === 'rejected' || inv.status === 'archived'
      }));
      res.json([...userDocs, ...invoiceDocs]);
    } else {
      res.json(userDocs);
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
});

// Upload document
router.post('/', authenticateToken, (req, res) => {
  const { name, type, size } = req.body;
  if (!name) return res.status(400).json({ error: 'Document name is required' });
  
  const newDoc = {
    id: `doc-${Date.now()}`,
    companyId: req.user.company_id || 'all',
    name,
    type: type || 'pdf',
    size: size || '1.5 MB',
    date: new Date().toISOString(),
    uploadedBy: req.user.sub || 'Company User',
    archived: false
  };
  corporateDocs.unshift(newDoc);
  res.status(201).json({ message: 'Document uploaded successfully', document: newDoc });
});

// Toggle Archive
router.put('/:id/archive', authenticateToken, (req, res) => {
  const doc = corporateDocs.find(d => d.id === req.params.id);
  if (doc) {
    doc.archived = !doc.archived;
    return res.json({ message: `Document ${doc.archived ? 'archived' : 'restored'}`, document: doc });
  }
  res.json({ message: 'Document status updated' });
});

// Delete document
router.delete('/:id', authenticateToken, (req, res) => {
  corporateDocs = corporateDocs.filter(d => d.id !== req.params.id);
  res.json({ message: 'Document deleted successfully' });
});

module.exports = router;
