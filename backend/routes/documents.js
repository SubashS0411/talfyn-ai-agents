const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const authenticateToken = require('../middleware/auth');
const Document = require('../models/Document');
const Invoice = require('../models/Invoice');
const User = require('../models/User');

// Configure multer storage for uploaded documents
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'doc-' + uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage: storage });

// Pre-seed default corporate documents if collection is empty
async function ensureSeedDocuments() {
  try {
    const count = await Document.countDocuments({ companyId: 'all' });
    if (count === 0) {
      await Document.insertMany([
        {
          companyId: 'all',
          name: 'Q3_Financial_Summary.pdf',
          type: 'pdf',
          category: 'Reports',
          size: '2.4 MB',
          uploadedBy: 'Finance Lead',
          archived: false,
          date: new Date(),
          notes: 'Quarterly financial overview, budget allocations, and departmental cash flow summaries.',
          data: {
            reportingQuarter: 'Q3 2026',
            preparedBy: 'Financial Operations Team',
            auditStatus: 'Pre-Audit Approved',
            totalRevenue: '₹4,850,000',
            totalExpenditure: '₹3,210,000',
            netMargin: '+33.8%',
            complianceNotes: 'Compliant with Indian Accounting Standards (Ind AS).'
          }
        },
        {
          companyId: 'all',
          name: 'Vendor_Master_Contract_2026.pdf',
          type: 'pdf',
          category: 'Contracts',
          size: '3.8 MB',
          uploadedBy: 'Legal Ops',
          archived: false,
          date: new Date(Date.now() - 86400000),
          notes: 'Standard enterprise vendor services agreement, SLAs, and liability frameworks.',
          data: {
            contractId: 'VEND-MASTER-2026-09',
            governingLaw: 'Corporate Commercial Jurisdiction',
            paymentTerms: 'Net 30 from invoice receipt',
            confidentialityClause: 'Standard Mutual Non-Disclosure Agreement (M-NDA)',
            effectiveDate: '2026-01-01',
            renewalDate: '2026-12-31'
          }
        },
        {
          companyId: 'all',
          name: 'Corporate_Expense_Policy_Manual.docx',
          type: 'docx',
          category: 'Policies',
          size: '1.1 MB',
          uploadedBy: 'HR Department',
          archived: false,
          date: new Date(Date.now() - 172800000),
          notes: 'Employee travel, subsistence, software subscription, and reimbursement guidelines.',
          data: {
            policyVersion: 'v4.2',
            mealPerDiem: '₹1,500 / day',
            hotelCap: '₹6,000 / night',
            receiptRequiredAbove: '₹200',
            approvalHierarchy: 'Direct Manager up to ₹25,000; VP above ₹25,000'
          }
        }
      ]);
    }
  } catch (err) {
    console.warn('[documents] seed error:', err.message);
  }
}

// GET: List all documents for the company (including invoices with extracted data)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    await ensureSeedDocuments();

    // 1. Fetch corporate & uploaded documents for this company (and shared 'all')
    const query = companyId 
      ? { $or: [{ companyId: 'all' }, { companyId: companyId }] }
      : { companyId: 'all' };

    const storedDocs = await Document.find(query).sort({ date: -1 }).lean();

    const formattedDocs = storedDocs.map(d => ({
      id: d._id.toString(),
      companyId: d.companyId,
      name: d.name,
      type: d.type || 'pdf',
      category: d.category || 'Corporate Documents',
      size: d.size || '1.5 MB',
      date: d.date || d.createdAt,
      uploadedBy: d.uploadedBy || 'Company Admin',
      archived: Boolean(d.archived),
      fileUrl: d.fileUrl || null,
      data: d.data || {},
      extractedData: d.extractedData || null,
      notes: d.notes || '',
      status: d.status || 'verified',
      isInvoice: false
    }));

    // 2. Also include uploaded invoices as searchable, viewable documents
    let invoiceDocs = [];
    if (companyId) {
      const invoices = await Invoice.find({ companyId })
        .populate('uploadedBy', 'name email')
        .sort({ createdAt: -1 })
        .lean();

      invoiceDocs = invoices.map(inv => {
        const ext = path.extname(inv.fileName || inv.fileUrl || '').replace('.', '').toLowerCase();
        return {
          id: inv._id.toString(),
          companyId: companyId,
          name: inv.fileName || `Invoice_${inv._id}.pdf`,
          type: ext || 'pdf',
          category: 'Invoices',
          size: '1.2 MB',
          date: inv.createdAt,
          uploadedBy: inv.uploadedBy?.name || 'Accounts Payable',
          archived: inv.status === 'rejected' || inv.status === 'archived',
          fileUrl: inv.fileUrl,
          status: inv.status,
          risk_level: inv.risk_level || 'low',
          extractedData: inv.extractedData || {},
          findings: inv.findings || [],
          aiRecommendation: inv.aiRecommendation || null,
          explanation: inv.explanation || '',
          detailedAnalysis: inv.detailedAnalysis || '',
          data: {
            vendor: inv.extractedData?.vendor || 'Unknown Vendor',
            invoiceNumber: inv.extractedData?.invoiceNumber || `INV-${String(inv._id).slice(-6).toUpperCase()}`,
            amount: inv.extractedData?.amount || inv.extractedData?.grandTotal || 0,
            date: inv.extractedData?.date || inv.createdAt,
            poNumber: inv.extractedData?.poNumber || 'N/A'
          },
          isInvoice: true
        };
      });
    }

    res.json([...formattedDocs, ...invoiceDocs]);
  } catch (err) {
    console.error('[documents] GET error:', err);
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
});

// GET /:id: Get full document data and preview info
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const companyId = req.user.company_id;

    const isSuperAdmin = req.user.role === 'Super Admin';

    // Company users can view their own documents and shared platform documents.
    const documentQuery = isSuperAdmin
      ? { _id: id }
      : { _id: id, companyId: { $in: [companyId, 'all'] } };
    let doc = await Document.findOne(documentQuery).lean();
    if (doc) {
      return res.json({
        id: doc._id.toString(),
        companyId: doc.companyId,
        name: doc.name,
        type: doc.type,
        category: doc.category,
        size: doc.size,
        date: doc.date,
        uploadedBy: doc.uploadedBy,
        archived: doc.archived,
        fileUrl: doc.fileUrl,
        data: doc.data || {},
        extractedData: doc.extractedData || null,
        notes: doc.notes || '',
        status: doc.status || 'verified',
        isInvoice: false
      });
    }

    // Check Invoice collection
    const invoiceQuery = isSuperAdmin ? { _id: id } : { _id: id, companyId };
    let inv = await Invoice.findOne(invoiceQuery).populate('uploadedBy', 'name email').lean();
    if (inv) {
      return res.json({
        id: inv._id.toString(),
        companyId: inv.companyId,
        name: inv.fileName,
        type: 'pdf',
        category: 'Invoices',
        size: '1.2 MB',
        date: inv.createdAt,
        uploadedBy: inv.uploadedBy?.name || 'Accounts Payable',
        archived: inv.status === 'rejected' || inv.status === 'archived',
        fileUrl: inv.fileUrl,
        status: inv.status,
        risk_level: inv.risk_level,
        extractedData: inv.extractedData,
        findings: inv.findings,
        aiRecommendation: inv.aiRecommendation,
        explanation: inv.explanation,
        data: {
          vendor: inv.extractedData?.vendor || 'Unknown Vendor',
          invoiceNumber: inv.extractedData?.invoiceNumber || `INV-${String(inv._id).slice(-6).toUpperCase()}`,
          amount: inv.extractedData?.amount || inv.extractedData?.grandTotal || 0,
          date: inv.extractedData?.date || inv.createdAt
        },
        isInvoice: true
      });
    }

    res.status(404).json({ error: 'Document not found' });
  } catch (err) {
    console.error('[documents] GET /:id error:', err);
    res.status(500).json({ error: 'Failed to retrieve document details' });
  }
});

// POST: Upload a new corporate or financial document (supports file upload or JSON metadata)
router.post('/', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    const companyId = req.user.company_id || 'all';
    const user = await User.findOne({ email: req.user.sub });
    const uploaderName = user?.name || req.user.sub || 'Company User';

    let name = req.body.name;
    let type = req.body.type || 'pdf';
    let size = req.body.size || '1.5 MB';
    let fileUrl = null;
    let category = req.body.category || 'Corporate Documents';
    let notes = req.body.notes || '';

    if (req.file) {
      name = name || req.file.originalname;
      const ext = path.extname(req.file.originalname).replace('.', '').toLowerCase();
      type = ext || 'pdf';
      size = (req.file.size / (1024 * 1024)).toFixed(2) + ' MB';
      fileUrl = '/uploads/' + req.file.filename;

      if (['csv', 'xlsx', 'xls'].includes(type)) {
        category = category === 'Corporate Documents' ? 'Bank Statements' : category;
      }
    }

    if (!name) {
      return res.status(400).json({ error: 'Document name or file is required' });
    }

    const newDoc = new Document({
      companyId,
      name,
      type,
      category,
      size,
      fileUrl,
      uploadedBy: uploaderName,
      archived: false,
      date: new Date(),
      notes,
      data: {
        originalFilename: req.file ? req.file.originalname : name,
        uploadTimestamp: new Date().toISOString(),
        securityClassification: 'Confidential Internal',
        retentionPolicy: '7 Years (Regulatory Standard)'
      }
    });

    await newDoc.save();

    res.status(201).json({
      message: 'Document uploaded successfully',
      document: {
        id: newDoc._id.toString(),
        companyId: newDoc.companyId,
        name: newDoc.name,
        type: newDoc.type,
        category: newDoc.category,
        size: newDoc.size,
        fileUrl: newDoc.fileUrl,
        date: newDoc.date,
        uploadedBy: newDoc.uploadedBy,
        archived: newDoc.archived
      }
    });
  } catch (err) {
    console.error('[documents] POST upload error:', err);
    res.status(500).json({ error: 'Failed to upload document' });
  }
});

// PUT /:id/archive: Toggle archive status
router.put('/:id/archive', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const companyId = req.user.company_id;

    // Role check: only managers/admins can archive
    const allowedRoles = ['Super Admin', 'Admin', 'Finance Manager', 'Manager'];
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied: Insufficient permissions to archive documents.' });
    }

    // Try Document model with tenant isolation
    const doc = await Document.findOne({ _id: id, companyId: { $in: [companyId, 'all'] } });
    if (doc) {
      if (doc.companyId === 'all' && req.user.role !== 'Super Admin') {
        return res.status(403).json({ error: 'Cannot archive shared platform documents' });
      }
      doc.archived = !doc.archived;
      await doc.save();
      return res.json({
        message: `Document ${doc.archived ? 'archived' : 'restored'}`,
        document: doc
      });
    }

    // Try Invoice model with tenant isolation
    const inv = await Invoice.findOne({ _id: id, companyId });
    if (inv) {
      const isArchived = inv.status === 'archived';
      inv.status = isArchived ? 'approved' : 'archived';
      await inv.save();
      return res.json({
        message: `Invoice ${isArchived ? 'restored' : 'archived'}`,
        document: inv
      });
    }

    res.status(404).json({ error: 'Document not found or access denied' });
  } catch (err) {
    console.error('[documents] archive error:', err);
    res.status(500).json({ error: 'Failed to update archive status' });
  }
});

// DELETE /:id: Delete document
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const companyId = req.user.company_id;

    // Role check: only managers/admins can delete
    const allowedRoles = ['Super Admin', 'Admin', 'Finance Manager', 'Manager'];
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied: Insufficient permissions to delete documents.' });
    }

    // Tenant check: strictly isolated to the user's company (cannot delete 'all' or another company's docs)
    const doc = await Document.findOneAndDelete({ _id: id, companyId: companyId });
    if (doc) {
      // If there's an associated file on disk, remove it if safe
      if (doc.fileUrl && doc.fileUrl.startsWith('/uploads/')) {
        const filePath = path.join(__dirname, '..', doc.fileUrl);
        if (fs.existsSync(filePath)) {
          try { fs.unlinkSync(filePath); } catch (e) { /* ignore */ }
        }
      }
      return res.json({ message: 'Document deleted successfully' });
    }

    // If it's an invoice, archive/reject rather than deleting outright to preserve audit integrity
    const inv = await Invoice.findOne({ _id: id, companyId });
    if (inv) {
      inv.status = 'rejected';
      await inv.save();
      return res.json({ message: 'Invoice marked rejected / archived successfully' });
    }

    res.status(404).json({ error: 'Document not found or access denied' });
  } catch (err) {
    console.error('[documents] delete error:', err);
    res.status(500).json({ error: 'Failed to delete document' });
  }
});

module.exports = router;
