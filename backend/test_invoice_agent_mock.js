'use strict';

/**
 * test_invoice_agent_mock.js
 *
 * Standalone in-memory integration test suite for Invoice Processing Agent (Agent 1).
 * Tests OCR/LLM extraction, rule-based and LLM PO matching validation,
 * confidence-threshold escalation, corrections handling, and audit logging.
 */

const assert = require('assert');

async function runTests() {
  console.log('=====================================================');
  console.log('STARTING INVOICE PROCESSING AGENT IN-MEMORY TESTS    ');
  console.log('=====================================================\n');

  const Invoice  = require('./models/Invoice');
  const Approval = require('./models/Approval');
  const User     = require('./models/User');
  const AuditLog = require('./models/AuditLog');
  const llmService = require('./services/llmService');
  const { runInvoiceAgent } = require('./agents/invoiceAgent/index');
  const { validatePOMatch } = require('./agents/invoiceAgent/validatePOMatch');

  const companyId = '507f1f77bcf86cd799439011';

  // Mock User
  User.findOne = async () => ({
    _id: 'user_fin_officer',
    name: 'Finance Manager',
    role: 'Finance Manager'
  });

  // Mock Approval.create
  let createdApprovals = [];
  Approval.create = async (doc) => {
    createdApprovals.push(doc);
    return { _id: 'appr_' + Date.now(), ...doc };
  };

  // Mock AuditLog.prototype.save
  let auditLogs = [];
  AuditLog.prototype.save = async function() {
    auditLogs.push(this.toObject ? this.toObject() : this);
    return this;
  };

  // ── TEST 1: Standard Clean Invoice Auto-Approval ─────────────────────────────
  console.log('--- TEST 1: Standard Clean Invoice Approval ---');
  createdApprovals = [];
  auditLogs = [];

  const cleanInvoice = {
    _id: 'inv_clean_01',
    companyId,
    fileName: 'acme_inv_101.pdf',
    fileUrl: '/uploads/acme_inv_101.pdf',
    uploadedBy: 'user_uploader_1',
    status: 'pending',
    extractedData: {
      vendor: 'Acme Cloud Solutions',
      amount: 1250.00,
      date: new Date('2026-10-15'),
      poNumber: 'PO-9921',
      confidence: 0.95
    },
    save: async function() { return this; }
  };

  Invoice.findById = async () => cleanInvoice;

  // Mock LLM extraction and validation
  llmService.generate = async (prompt) => {
    if (prompt.includes('extract structured data')) {
      return JSON.stringify({
        vendor: 'Acme Cloud Solutions',
        amount: 1250.00,
        date: '2026-10-15',
        poNumber: 'PO-9921',
        lineItems: [{ description: 'Cloud compute services', quantity: 1, unitPrice: 1250, total: 1250 }],
        confidence: 0.96,
        notes: 'Clean standard invoice matching PO.'
      });
    }
    // Validation prompt
    return JSON.stringify({
      outcome: 'approve',
      reason: 'Invoice data fully verified against PO-9921 with 96% confidence.',
      mismatches: [],
      confidence: 0.96
    });
  };

  const res1 = await runInvoiceAgent('inv_clean_01');
  assert.strictEqual(res1.decision, 'approve');
  assert.strictEqual(cleanInvoice.status, 'needs_review');
  assert.strictEqual(createdApprovals.length, 0); // Clean invoices don't force escalation approval
  console.log(`Decision: ${res1.decision}, Reason: "${res1.reason}"`);
  console.log('✓ TEST 1 PASSED: Clean invoice successfully approved\n');

  // ── TEST 2: Low Confidence Extraction Triggers Escalation ───────────────────
  console.log('--- TEST 2: Low Confidence Extraction (<0.5) Escalation ---');
  createdApprovals = [];

  const blurryInvoice = {
    _id: 'inv_blurry_02',
    companyId,
    fileName: 'blurry_receipt_scan.png',
    fileUrl: '/uploads/blurry_receipt_scan.png',
    uploadedBy: 'user_uploader_2',
    status: 'pending',
    extractedData: { confidence: 0.35 },
    save: async function() { return this; }
  };

  Invoice.findById = async () => blurryInvoice;

  llmService.generate = async () => JSON.stringify({
    vendor: 'Uncertain Corp',
    amount: 450.00,
    date: '2026-10-10',
    poNumber: null,
    lineItems: [],
    confidence: 0.38, // < 0.5 threshold
    notes: 'Low resolution scan, text obscured.'
  });

  const res2 = await runInvoiceAgent('inv_blurry_02');
  assert.strictEqual(res2.decision, 'escalated');
  assert.strictEqual(blurryInvoice.status, 'escalated');
  assert.strictEqual(createdApprovals.length, 1);
  assert(createdApprovals[0].title.includes('human review required'));
  console.log(`Decision: ${res2.decision}, Escalation Reason: "${res2.reason}"`);
  console.log('✓ TEST 2 PASSED: Low-confidence extraction correctly escalated to human review\n');

  // ── TEST 3: PO Number Mismatch Escalation ───────────────────────────────────
  console.log('--- TEST 3: PO Number Mismatch Escalation ---');
  createdApprovals = [];

  const poMismatchInvoice = {
    _id: 'inv_mismatch_03',
    companyId,
    fileName: 'vendor_inv_po_conflict.pdf',
    fileUrl: '/uploads/vendor_inv_po_conflict.pdf',
    uploadedBy: 'user_uploader_3',
    status: 'pending',
    extractedData: {
      vendor: 'Global Supplies Ltd',
      amount: 5000.00,
      poNumber: 'PO-1001',
      confidence: 0.90
    },
    save: async function() { return this; }
  };

  Invoice.findById = async () => poMismatchInvoice;

  llmService.generate = async (prompt) => {
    if (prompt.includes('extract structured data')) {
      return JSON.stringify({
        vendor: 'Global Supplies Ltd',
        amount: 5000.00,
        date: '2026-10-12',
        poNumber: 'PO-8888', // Differs from invoice OCR record 'PO-1001'
        lineItems: [],
        confidence: 0.90,
        notes: 'Document specifies PO-8888.'
      });
    }
    return JSON.stringify({
      outcome: 'escalate',
      reason: 'PO number mismatch between OCR and invoice body.',
      mismatches: ['PO number mismatch: OCR said "PO-1001", LLM said "PO-8888"'],
      confidence: 0.90
    });
  };

  const res3 = await runInvoiceAgent('inv_mismatch_03');
  assert.strictEqual(res3.decision, 'escalated');
  assert.strictEqual(poMismatchInvoice.status, 'escalated');
  assert.strictEqual(createdApprovals.length, 1);
  console.log(`Decision: ${res3.decision}, Reason: "${res3.reason}"`);
  console.log('✓ TEST 3 PASSED: PO number conflict caught and escalated\n');

  // ── TEST 4: Missing Critical Fields Rule Check ──────────────────────────────
  console.log('--- TEST 4: Missing Vendor / Zero Amount Rule Validation ---');
  const invalidExtracted = {
    vendor: null,
    amount: 0,
    date: null,
    confidence: 0.85
  };

  const valRes = await validatePOMatch(invalidExtracted, { extractedData: {} });
  assert.strictEqual(valRes.outcome, 'escalate');
  assert(valRes.mismatches.includes('Vendor name is missing'));
  assert(valRes.mismatches.includes('Invoice amount is zero or missing'));
  assert(valRes.mismatches.includes('Invoice date is missing'));
  console.log(`Rule check caught ${valRes.mismatches.length} critical missing fields: ${valRes.mismatches.join('; ')}`);
  console.log('✓ TEST 4 PASSED: Rule-based validation caught missing mandatory fields\n');

  // ── TEST 5: Auto-Correction Handling ────────────────────────────────────────
  console.log('--- TEST 5: Minor Corrections Handled Gracefully ---');
  createdApprovals = [];

  const correctableInvoice = {
    _id: 'inv_correct_05',
    companyId,
    fileName: 'tech_invoice.pdf',
    fileUrl: '/uploads/tech_invoice.pdf',
    uploadedBy: 'user_uploader_5',
    status: 'pending',
    extractedData: {
      vendor: 'Tech Corp Inc',
      amount: 800,
      confidence: 0.88
    },
    save: async function() { return this; }
  };

  Invoice.findById = async () => correctableInvoice;

  llmService.generate = async (prompt) => {
    if (prompt.includes('extract structured data')) {
      return JSON.stringify({
        vendor: 'Tech Corp Inc.',
        amount: 800.00,
        date: '2026-10-18',
        poNumber: 'PO-3030',
        lineItems: [],
        confidence: 0.88,
        notes: 'Standard invoice with minor vendor suffix variation.'
      });
    }
    return JSON.stringify({
      outcome: 'correct',
      reason: 'Normalized legal entity suffix for vendor.',
      corrections: {
        vendor: 'Tech Corp, Inc.'
      },
      mismatches: [],
      confidence: 0.91
    });
  };

  const res5 = await runInvoiceAgent('inv_correct_05');
  assert.strictEqual(res5.decision, 'correct');
  assert.strictEqual(correctableInvoice.extractedData.vendor, 'Tech Corp, Inc.');
  console.log(`Decision: ${res5.decision}, Normalized Vendor: "${correctableInvoice.extractedData.vendor}"`);
  console.log('✓ TEST 5 PASSED: Auto-corrections accurately applied to invoice document\n');

  // ── TEST 6: Audit Trail Recording ───────────────────────────────────────────
  console.log('--- TEST 6: Audit Trail Verification ---');
  assert(auditLogs.length >= 6);
  const actions = auditLogs.map(l => l.action);
  console.log(`Captured ${auditLogs.length} audit logs. Actions: ${[...new Set(actions)].join(', ')}`);
  assert(actions.includes('LOAD'));
  assert(actions.includes('EXTRACT'));
  console.log('✓ TEST 6 PASSED: Audit trail complete\n');

  console.log('=====================================================');
  console.log('ALL 6 INVOICE AGENT TESTS PASSED SUCCESSFULLY! (6/6) ');
  console.log('=====================================================');
  process.exit(0);
}

runTests().catch(err => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
