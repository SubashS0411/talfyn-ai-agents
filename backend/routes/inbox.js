const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const authenticateToken = require('../middleware/auth');
const Invoice = require('../models/Invoice');
const Expense = require('../models/Expense');
const { ingestInvoiceAttachment } = require('../services/invoiceIngestService');
const { checkMailpitInbox } = require('../services/emailIntakeService');

const upload = multer({ storage: multer.memoryStorage() });

// GET: Unified Task Queue for the Inbox
router.get('/tasks', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;

    // Fetch invoices needing review
    const invoices = await Invoice.find({ 
      companyId: companyId, 
      status: { $in: ['needs_review', 'escalated', 'pending'] } 
    }).sort({ createdAt: -1 });

    // Fetch expenses needing review
    const expenses = await Expense.find({ 
      companyId: companyId, 
      status: { $in: ['needs_review', 'escalated'] }
    }).sort({ createdAt: -1 });

    // Format tasks into a unified structure for the frontend
    const tasks = [];

    invoices.forEach(inv => {
      const isEmailed = inv.source === 'email' || Boolean(inv.emailMetadata?.from);
      tasks.push({
        taskId: inv._id.toString(),
        type: isEmailed ? 'Email Invoice Intake' : 'Invoice Review',
        agent: isEmailed ? 'Email Intake AI' : 'Invoice AI',
        reference: inv.extractedData?.vendor || inv.fileName,
        risk: inv.risk_level,
        status: inv.status === 'needs_review' ? 'Needs Review' : (inv.status === 'pending' ? 'Processing' : 'Escalated'),
        assignedTo: 'Finance Team',
        date: inv.createdAt,
        route: `/invoices/${inv._id}`,
        source: inv.source || 'upload',
        senderEmail: inv.emailMetadata?.from || null
      });
    });

    expenses.forEach(exp => {
      tasks.push({
        taskId: exp._id.toString(),
        type: 'Expense Approval',
        agent: 'Expense AI',
        reference: exp.category,
        risk: exp.risk_level,
        status: exp.status === 'needs_review' ? 'Needs Review' : 'Escalated',
        assignedTo: 'Managers',
        date: exp.createdAt,
        route: `/expenses/${exp._id}`,
        source: 'upload'
      });
    });

    // Sort combined tasks by date descending
    tasks.sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json(tasks);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch inbox tasks' });
  }
});

// POST: Inbound Email Ingestion Webhook (receives from IMAP, n8n, Mailpit, or external webhook)
router.post('/email-ingest', upload.single('attachment'), async (req, res) => {
  try {
    let fileBuffer = null;
    let fileName = 'inbound_invoice.pdf';

    // 1. Multipart file upload
    if (req.file) {
      fileBuffer = req.file.buffer;
      fileName = req.file.originalname || 'inbound_invoice.pdf';
    } 
    // 2. Base64 JSON payload (common for n8n Webhook node & email relays)
    else if (req.body && req.body.attachment) {
      const att = req.body.attachment;
      fileName = att.filename || att.fileName || 'inbound_invoice.pdf';
      const base64Data = att.data || att.content || att.base64;
      if (base64Data) {
        fileBuffer = Buffer.from(base64Data, 'base64');
      }
    } else if (req.body && req.body.fileBase64) {
      fileBuffer = Buffer.from(req.body.fileBase64, 'base64');
      fileName = req.body.fileName || 'inbound_invoice.pdf';
    }

    if (!fileBuffer) {
      return res.status(400).json({ 
        error: 'No invoice attachment found in request. Provide "attachment" file or base64 JSON payload.' 
      });
    }

    const from = req.body.from || req.body.sender || 'vendor@example.com';
    const to = req.body.to || req.body.recipient || 'invoices@acmecorp.com';
    const subject = req.body.subject || 'Emailed Vendor Invoice';
    const source = req.body.source || (req.headers['x-source'] === 'n8n' ? 'n8n' : 'email');
    const messageId = req.body.messageId || `inbound-${Date.now()}`;
    const companyId = req.body.companyId || null;

    const invoice = await ingestInvoiceAttachment({
      buffer: fileBuffer,
      fileName,
      source,
      from,
      to,
      subject,
      messageId,
      companyId
    });

    res.status(201).json({
      success: true,
      message: `Invoice attachment "${fileName}" successfully ingested from ${from}`,
      invoice
    });

  } catch (err) {
    console.error('[inboxRoutes] Error in email-ingest:', err);
    res.status(500).json({ error: err.message || 'Failed to ingest invoice from email' });
  }
});

// POST: Manual/On-demand Inbound Email Sync (polls Mailpit / IMAP feed for new emails)
router.post('/sync-email', async (req, res) => {
  try {
    const ingested = await checkMailpitInbox();
    res.json({
      success: true,
      message: `Email intake check completed. ${ingested.length} new invoice(s) ingested.`,
      count: ingested.length,
      invoices: ingested
    });
  } catch (err) {
    console.error('[inboxRoutes] Error syncing email feed:', err);
    res.status(500).json({ error: 'Failed to sync inbound email feed' });
  }
});

module.exports = router;
