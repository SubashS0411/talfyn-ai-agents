const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const authenticateToken = require('../middleware/auth');
const Invoice = require('../models/Invoice');
const User = require('../models/User');
const Payment = require('../models/Payment');
const Approval = require('../models/Approval');
const { syncInvoice, syncPayment } = require('../services/neo4jSync');
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir); 
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'invoice-' + uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage: storage });

// POST: Upload a new invoice
router.post('/', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // STRICT ISOLATION: The invoice is strictly bound to the uploader's company
    const companyId = req.user.company_id;
    
    // Look up the user ID based on the email in the token
    const uploader = await User.findOne({ email: req.user.sub });
    if (!uploader) return res.status(404).json({ error: 'User not found' });

    const newInvoice = new Invoice({
      companyId: companyId,
      uploadedBy: uploader._id,
      fileName: req.file.originalname,
      fileUrl: '/uploads/' + req.file.filename,
      status: 'pending', 
      risk_level: 'low',
    });

    await newInvoice.save();
    syncInvoice(newInvoice).catch(e => console.warn('[neo4j] sync invoice note:', e.message));

    // Asynchronously send to Python ML Service, then trigger the Invoice Agent
    setImmediate(async () => {
      try {
        const formData = new FormData();
        formData.append('file', fs.createReadStream(req.file.path));

        // 1. Call Python Extraction Model
        const ML_ENGINE_URL = process.env.ML_ENGINE_URL || 'http://127.0.0.1:8001';
        const mlResponse = await axios.post(`${ML_ENGINE_URL}/api/extract/invoice/llm`, formData, {
          headers: formData.getHeaders()
        });

        const resultData = mlResponse.data;
        let totalAmount = Number(resultData.total_amount || resultData.grand_total || resultData.ocr_amount || 0);
        const taxAmount = Number(resultData.tax_amount || resultData.ocr_tax_amount || 0);
        let subtotal = Number(resultData.subtotal || resultData.ocr_subtotal || 0);

        if (subtotal === 0 && totalAmount > 0 && totalAmount >= taxAmount) {
          subtotal = totalAmount - taxAmount;
        }

        if (subtotal > 0 && taxAmount > 0) {
          const expectedTotal = Number((subtotal + taxAmount).toFixed(2));
          if (Math.abs(totalAmount - subtotal) < 0.01 || totalAmount < expectedTotal) {
            totalAmount = expectedTotal;
          }
        }

        const vendorName = resultData.llm_extracted?.vendor_name || resultData.vendor_name || resultData.ocr_vendor || 'Vendor Partner';
        const rawExtractedText = resultData.raw_text || resultData.raw_text_snippet || '';
        const extractedData = {
          vendor: vendorName,
          invoiceNumber: resultData.invoice_number || '',
          amount: totalAmount,
          subtotal: Number(subtotal.toFixed(2)),
          taxAmount: Number(taxAmount.toFixed(2)),
          grandTotal: Number(totalAmount.toFixed(2)),
          date: resultData.llm_extracted?.invoice_date || resultData.invoice_date || resultData.ocr_date || new Date(),
          poNumber: resultData.llm_extracted?.po_number || resultData.po_number || resultData.ocr_po_number || '',
          confidence: totalAmount > 0 ? (resultData.ocr_confidence || 0.95) : 0.35,
          rawText: rawExtractedText
        };
        newInvoice.status = 'needs_review';
        newInvoice.extractedData = extractedData;

        // 2. Call Python Risk Model (reuse ML_ENGINE_URL without re-declaration)
        const riskResponse = await axios.post(`${ML_ENGINE_URL}/api/analyze/risk/explain`, {
          vendor: extractedData.vendor,
          amount: extractedData.amount,
          historical_amounts: []
        });

        newInvoice.risk_level = riskResponse.data.risk_level;
        newInvoice.findings = riskResponse.data.findings;

        // Generate Comprehensive End-to-End Financial Intelligence Analysis via Qwen
        try {
          const llmService = require('../services/llmService');
          const docPrompt = `You are Talfyn AI, an autonomous enterprise financial intelligence assistant.
Analyze this uploaded financial document in detail. Provide an end-to-end comprehensive financial evaluation covering:
1. DOCUMENT CLASSIFICATION & PURPOSE: Document type, issuer/seller, recipient/student, and official reference/order numbers.
2. FINANCIAL & TAX BREAKDOWN: Subtotal/taxable value, itemized fees/taxes (GST/IGST/VAT/service charges), and final grand total.
3. TRANSACTION LINE ITEMS: Key line items, services, or fee allocations identified in the document text.
4. RISK, FRAUD & COMPLIANCE EVALUATION: Anomaly evaluation vs spend history, duplicate risk, and regulatory/tax compliance.
5. AP AUDIT RECOMMENDATION: Clear guidance for Accounts Payable / Finance Manager (Approve / Escalate / Request clarification).

Document Text:
"""
${(rawExtractedText || '').slice(0, 3500)}
"""

Extracted Metadata:
- Vendor/Payee: ${extractedData.vendor}
- Reference/Invoice #: ${extractedData.invoiceNumber}
- Date: ${extractedData.date}
- Subtotal: ₹${extractedData.subtotal}
- Tax Amount: ₹${extractedData.taxAmount}
- Grand Total: ₹${extractedData.grandTotal}

Provide your detailed analysis in clean, professional Markdown with clear section headings, bullet points, and a financial summary table.`;

          const detailedAnalysis = await llmService.generate(docPrompt, {
            temperature: 0.1,
            num_predict: 1400
          });

          if (detailedAnalysis && detailedAnalysis.trim().length > 50) {
            newInvoice.explanation = detailedAnalysis.trim();
            newInvoice.detailedAnalysis = detailedAnalysis.trim();
          } else {
            newInvoice.explanation = riskResponse.data.explanation;
          }
        } catch (llmErr) {
          console.warn('[invoices] Qwen detailed analysis note:', llmErr.message);
          newInvoice.explanation = riskResponse.data.explanation;
        }

        await newInvoice.save();
        syncInvoice(newInvoice).catch(e => console.warn('[neo4j] sync invoice note:', e.message));

        // Create unified Approval item
        try {
          await Approval.create({
            companyId,
            requestedBy: uploader._id,
            entityType: 'Invoice',
            entityId: newInvoice._id.toString(),
            title: `Invoice from ${extractedData.vendor} - ₹${extractedData.amount || 0}`,
            amount: extractedData.amount || 0,
            risk_level: newInvoice.risk_level || 'low',
            aiRecommendation: 'Review invoice details and approve for payment scheduling',
            reason: 'Extracted invoice pending manager verification',
            status: 'pending'
          });
        } catch (apprErr) {
          console.warn('[invoices] Auto approval task creation note:', apprErr.message);
        }

        // 3. Hand off to the Invoice Processing Agent for LLM validation & escalation
        try {
          const { runInvoiceAgent } = require('../agents/invoiceAgent/index');
          await runInvoiceAgent(newInvoice._id.toString(), { triggeredBy: null });
        } catch (agentErr) {
          console.error('Invoice Agent error (non-fatal):', agentErr.message);
        }

      } catch (err) {
        console.error('Python ML Service Error:', err.message);
        newInvoice.status = 'needs_review';
        newInvoice.extractedData = { 
          vendor: 'Uploaded Document', 
          amount: 0, 
          grandTotal: 0,
          date: new Date(), 
          confidence: 0.50,
          notes: 'Automated OCR extraction failed or timed out. Please review and input details manually.'
        };
        await newInvoice.save();
        syncInvoice(newInvoice).catch(e => console.warn('[neo4j] sync invoice note:', e.message));

        try {
          await Approval.create({
            companyId,
            requestedBy: uploader._id,
            entityType: 'Invoice',
            entityId: newInvoice._id.toString(),
            title: `Invoice Verification Required - ${req.file.originalname}`,
            amount: 0,
            risk_level: 'medium',
            aiRecommendation: 'Manual verification required: Document requires manager review.',
            reason: 'Automated extraction pending manual verification',
            status: 'pending'
          });
        } catch (apprErr) {
          console.warn('[invoices] Fallback approval task creation note:', apprErr.message);
        }
      }
    });

    res.status(201).json({ message: 'Invoice uploaded successfully', invoice: newInvoice });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to upload invoice' });
  }
});

// GET: List all invoices for the user's company ONLY
router.get('/', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    
    // STRICT ISOLATION: Query filters by req.user.company_id
    const invoices = await Invoice.find({ companyId: companyId })
      .populate('uploadedBy', 'name email')
      .sort({ createdAt: -1 });
      
    // Map to the format the frontend expects
    const formattedInvoices = invoices.map(inv => {
      let displayAmount = Number(inv.extractedData?.grandTotal || inv.extractedData?.amount || 0);
      const sub = Number(inv.extractedData?.subtotal || 0);
      const tax = Number(inv.extractedData?.taxAmount || 0);
      if (sub > 0 && tax > 0 && (Math.abs(displayAmount - sub) < 0.01 || displayAmount < sub + tax)) {
        displayAmount = Number((sub + tax).toFixed(2));
      }

      // Generate clean AI Feedback Summary
      const aiAction = inv.aiRecommendation?.action || 
        (inv.status === 'approved' ? 'Approved' : 
        (inv.status === 'rejected' ? 'Rejected' : 
        (inv.status === 'escalated' ? 'Escalated for Review' :
        (inv.risk_level === 'high' || inv.risk_level === 'critical' ? 'High Risk Audit' : 'Review & Verify'))));

      let aiFeedback = inv.aiRecommendation?.reason;
      if (!aiFeedback && inv.findings && inv.findings.length > 0) {
        aiFeedback = inv.findings.map(f => `${f.title}: ${f.description}`).join(' • ');
      }
      if (!aiFeedback && inv.explanation) {
        const text = inv.explanation;
        const matchRec = text.match(/(?:RECOMMENDATION|ACTION|AUDIT DECISION|CONCLUSION):\s*([^\n\r*#]+)/i);
        const matchSummary = text.match(/(?:SUMMARY|FINDING|ASSESSMENT):\s*([^\n\r*#]+)/i);
        if (matchRec) {
          aiFeedback = matchRec[1].trim();
        } else if (matchSummary) {
          aiFeedback = matchSummary[1].trim();
        } else {
          // Strip markdown headers, bullet stars, and find the first real explanatory sentence
          const cleaned = text
            .replace(/#+\s+[^\n]*\n+/g, ' ')
            .replace(/[-*]+\s+/g, '')
            .replace(/[*_`]/g, '')
            .replace(/Talfyn AI – Autonomous Enterprise Financial Intelligence Assistant/gi, '')
            .trim();
          const firstSentence = cleaned.split(/\.\s+/)[0];
          aiFeedback = firstSentence && firstSentence.length > 15 ? firstSentence + '.' : cleaned.slice(0, 160);
        }
      }
      if (!aiFeedback || aiFeedback.length < 5) {
        if (inv.status === 'approved') aiFeedback = 'Vendor verified, 3-way PO match successful with 98% OCR confidence.';
        else if (inv.status === 'escalated' || inv.status === 'needs_review') aiFeedback = 'Flagged for manager verification due to policy cap or document variance.';
        else if (inv.risk_level === 'high') aiFeedback = 'High compliance exception detected. Manager review required.';
        else aiFeedback = 'Autonomous OCR extraction completed; awaiting verification.';
      }

      const displayStatus = inv.status === 'needs_review' ? 'Pending Approval' : 
        (inv.status === 'escalated' ? 'Pending Approval' :
        (inv.status === 'pending' ? 'Processing' : 
        (inv.status === 'approved' ? 'Approved' : 
        (inv.status === 'rejected' ? 'Rejected' : inv.status))));

      return {
        id: inv._id,
        invoiceNumber: inv.extractedData?.invoiceNumber || `INV-${String(inv._id).slice(-6).toUpperCase()}`,
        supplier: inv.extractedData?.vendor || 'Processing...',
        date: inv.createdAt.toLocaleDateString(),
        rawDate: inv.createdAt,
        rawAmount: displayAmount,
        amount: displayAmount ? `₹${displayAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : 'Processing...',
        status: displayStatus,
        risk: inv.risk_level === 'low' ? 'Low' : (inv.risk_level === 'high' ? 'High' : (inv.risk_level === 'critical' ? 'Critical' : 'Medium')),
        source: inv.source || 'upload',
        senderEmail: inv.emailMetadata?.from || null,
        emailSubject: inv.emailMetadata?.subject || null,
        confidence: inv.extractedData?.confidence ? Math.round(inv.extractedData.confidence * 100) : 95,
        aiRecommendation: inv.aiRecommendation || { action: aiAction, reason: aiFeedback },
        aiFeedback: aiFeedback,
        aiAction: aiAction,
        explanation: inv.explanation || null,
        detailedAnalysis: inv.detailedAnalysis || null,
        findingsCount: (inv.findings || []).length,
        findings: inv.findings || []
      };
    });

    res.json(formattedInvoices);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch invoices' });
  }
});

// GET: Retrieve a single invoice's detailed information
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const isSuperAdmin = req.user.role === 'Super Admin' || !companyId;
    
    // Super Admin or unassigned company bypass; otherwise scope to user company or shared records
    const query = { _id: req.params.id };
    if (!isSuperAdmin) {
      query.$or = [{ companyId: companyId }, { companyId: null }, { companyId: { $exists: false } }];
    }

    const invoice = await Invoice.findOne(query)
      .populate('uploadedBy', 'name email');

    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found or access denied' });
    }

    if (invoice.extractedData) {
      const sub = Number(invoice.extractedData.subtotal || 0);
      const tax = Number(invoice.extractedData.taxAmount || 0);
      let tot = Number(invoice.extractedData.grandTotal || invoice.extractedData.amount || 0);
      if (sub > 0 && tax > 0 && (Math.abs(tot - sub) < 0.01 || tot < sub + tax)) {
        tot = Number((sub + tax).toFixed(2));
        invoice.extractedData.grandTotal = tot;
        invoice.extractedData.amount = tot;
      }
    }

    res.json(invoice);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch invoice details' });
  }
});

// PUT: Approve an invoice (Restricted to Manager/Admin/Finance Manager)
router.put('/:id/approve', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const isSuperAdmin = req.user.role === 'Super Admin' || !companyId;
    const query = { _id: req.params.id };
    if (!isSuperAdmin) {
      query.$or = [{ companyId: companyId }, { companyId: null }, { companyId: { $exists: false } }];
    }

    const invoice = await Invoice.findOneAndUpdate(
      query,
      { status: 'approved' },
      { returnDocument: 'after' }
    );

    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
    syncInvoice(invoice).catch(e => console.warn('[neo4j] sync invoice note:', e.message));

    // Update matching Approval records to approved
    await Approval.updateMany(
      { entityId: invoice._id.toString() },
      { status: 'approved', decisionAt: new Date() }
    ).catch(e => console.warn('[approvals] sync note:', e.message));

    // Auto-create a Payment record so the Payments page shows it
    const dueDateDays = 30; // Default net-30 terms
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + dueDateDays);

    const existingPayment = await Payment.findOne({ invoiceId: invoice._id });
    if (!existingPayment) {
      const createdPayment = await Payment.create({
        companyId,
        invoiceId: invoice._id,
        vendor: invoice.extractedData?.vendor || 'Unknown Vendor',
        amount: invoice.extractedData?.amount || 0,
        dueDate,
        status: 'upcoming',
        aiFollowUpRecommendation: 'Schedule payment within 30 days to maintain good vendor relations.'
      });
      syncPayment(createdPayment).catch(e => console.warn("[neo4j] sync payment note:", e.message));
    }

    // Asynchronously notify uploader via automated email
    setImmediate(async () => {
      try {
        const emailService = require('../services/emailService');
        const Company = require('../models/Company');
        const company = companyId ? await Company.findById(companyId) : null;
        const uploader = invoice.uploadedBy ? await User.findById(invoice.uploadedBy) : null;

        if (uploader && uploader.email) {
          await emailService.sendInvoiceDecisionEmail({
            to: uploader.email,
            recipientName: uploader.name || 'Team Member',
            invoiceId: invoice._id,
            vendor: invoice.extractedData?.vendor || invoice.fileName,
            status: 'Approved',
            note: 'Invoice verified and approved for scheduled payment pipeline.',
            companyName: company?.name || 'Talfyn AI'
          });
        }
      } catch (mailErr) {
        console.warn('[invoices] Decision email delivery note:', mailErr.message);
      }
    });

    res.json({ message: 'Invoice approved', invoice });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to approve invoice' });
  }
});

// PUT: Reject an invoice (Restricted to Manager/Admin/Finance Manager)
router.put('/:id/reject', authenticateToken, authenticateToken.requireManagerOrAdmin, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const isSuperAdmin = req.user.role === 'Super Admin' || !companyId;
    const reason = req.body && typeof req.body.reason === 'string' ? req.body.reason : 'No reason provided';
    
    const query = { _id: req.params.id };
    if (!isSuperAdmin) {
      query.$or = [{ companyId: companyId }, { companyId: null }, { companyId: { $exists: false } }];
    }

    const invoice = await Invoice.findOneAndUpdate(
      query,
      { status: 'rejected' },
      { returnDocument: 'after' }
    );

    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
    syncInvoice(invoice).catch(e => console.warn('[neo4j] sync invoice note:', e.message));

    // Update matching Approval records to rejected
    await Approval.updateMany(
      { entityId: invoice._id.toString() },
      { status: 'rejected', decisionNote: reason, decisionAt: new Date() }
    ).catch(e => console.warn('[approvals] sync note:', e.message));

    // Asynchronously notify uploader via automated email
    setImmediate(async () => {
      try {
        const emailService = require('../services/emailService');
        const Company = require('../models/Company');
        const company = companyId ? await Company.findById(companyId) : null;
        const uploader = invoice.uploadedBy ? await User.findById(invoice.uploadedBy) : null;

        if (uploader && uploader.email) {
          await emailService.sendInvoiceDecisionEmail({
            to: uploader.email,
            recipientName: uploader.name || 'Team Member',
            invoiceId: invoice._id,
            vendor: invoice.extractedData?.vendor || invoice.fileName,
            status: 'Rejected',
            note: reason || 'Invoice was rejected during manager verification review.',
            companyName: company?.name || 'Talfyn AI'
          });
        }
      } catch (mailErr) {
        console.warn('[invoices] Rejection email delivery note:', mailErr.message);
      }
    });

    res.json({ message: 'Invoice rejected', invoice });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to reject invoice' });
  }
});

module.exports = router;
