/**
 * Invoice Processing Agent
 *
 * Entry point: runInvoiceAgent(invoiceId, { triggeredBy })
 *
 * Pipeline:
 *   LOAD → EXTRACT → VALIDATE → DECIDE → [ESCALATE?] → PERSIST → AUDIT
 *
 * This module is stateless and has no HTTP / Express logic.
 * It is called from routes/invoiceRoutes.js (the thin HTTP layer).
 *
 * Escalation triggers:
 *   1. Extraction confidence < CONFIDENCE_THRESHOLD
 *   2. Supporting file is missing from disk
 *   3. validatePOMatch returns outcome === 'escalate'
 *   4. Any unhandled runtime error during the pipeline
 */

'use strict';

const Invoice  = require('../../models/Invoice');
const Approval = require('../../models/Approval');
const User     = require('../../models/User');
const { extractInvoiceData } = require('./extractInvoiceData');
const { validatePOMatch }    = require('./validatePOMatch');
const { logStep }            = require('../../services/auditService');
const { syncInvoice }        = require('../../services/neo4jSync');

// Confidence below this → automatic escalation regardless of validation outcome
const CONFIDENCE_THRESHOLD = 0.5;

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Persist an Approval request so the human-review queue gets populated.
 * @param {Object} invoice  - Mongoose Invoice document
 * @param {string} reason   - Why escalation was triggered
 * @param {string} riskLevel
 */
async function escalateToHuman(invoice, reason, riskLevel = 'medium') {
  // Find a manager/admin in the same company to assign to, if one exists
  const assignee = await User.findOne({
    company_id: String(invoice.companyId),
    role: { $in: ['Manager', 'Admin', 'Finance Manager'] },
    status: 'active'
  });

  await Approval.create({
    companyId:       invoice.companyId,
    requestedBy:     invoice.uploadedBy,
    assignedTo:      assignee?._id || undefined,
    entityType:      'Invoice',
    entityId:        invoice._id,
    title:           `Invoice from ${invoice.extractedData?.vendor || invoice.fileName} — human review required`,
    amount:          invoice.extractedData?.amount || 0,
    risk_level:      riskLevel,
    aiRecommendation:'Review the flagged issues and approve or reject this invoice.',
    reason
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Main agent function
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Run the full Invoice Processing Agent pipeline for a single invoice.
 *
 * @param {string} invoiceId   - MongoDB ObjectId string
 * @param {Object} [options]
 * @param {*}      [options.triggeredBy]  - User ObjectId that triggered the run (for audit)
 * @returns {Promise<Object>}  - { decision, invoice, auditEntries }
 */
async function runInvoiceAgent(invoiceId, options = {}) {
  const { triggeredBy } = options;
  const auditEntries = [];
  let invoice = null;

  // ── STEP 1: LOAD ────────────────────────────────────────────────────────────
  try {
    invoice = await Invoice.findById(invoiceId);
    if (!invoice) {
      throw new Error(`Invoice not found: ${invoiceId}`);
    }
  } catch (err) {
    await logStep({
      agent: 'invoiceAgent', action: 'LOAD',
      entityType: 'Invoice', entityId: invoiceId,
      input: { invoiceId },
      reasoning: err.message,
      decision: 'error'
    });
    throw err;
  }

  const companyId = invoice.companyId;

  // Mark as processing so the UI shows "processing" spinner
  invoice.status = 'processing';
  await invoice.save();

  const auditBase = { agent: 'invoiceAgent', companyId, entityType: 'Invoice', entityId: invoice._id };

  const loadEntry = await logStep({
    ...auditBase,
    action: 'LOAD',
    input:  { invoiceId, fileName: invoice.fileName, fileUrl: invoice.fileUrl },
    decision: 'info'
  });
  if (loadEntry) auditEntries.push(loadEntry);

  // ── STEP 2: EXTRACT ──────────────────────────────────────────────────────────
  let extracted;
  try {
    extracted = await extractInvoiceData(invoice);
  } catch (err) {
    // LLM / file-read failure → escalate immediately
    console.error('[invoiceAgent] Extraction failed:', err.message);

    invoice.status = 'escalated';
    await invoice.save();

    const escalateReason = `Data extraction failed: ${err.message}`;
    await escalateToHuman(invoice, escalateReason, invoice.risk_level);

    const entry = await logStep({
      ...auditBase,
      action: 'EXTRACT',
      input:  { fileName: invoice.fileName },
      reasoning: err.message,
      decision: 'escalated'
    });
    if (entry) auditEntries.push(entry);

    return {
      decision: 'escalated',
      reason:   escalateReason,
      invoice,
      auditEntries
    };
  }

  const extractEntry = await logStep({
    ...auditBase,
    action:    'EXTRACT',
    input:     { fileName: invoice.fileName, rawTextLength: extracted.rawText.length },
    reasoning: extracted.notes,
    decision:  'info',
    confidence: extracted.confidence,
    metadata:  {
      vendor:    extracted.vendor,
      amount:    extracted.amount,
      taxAmount: extracted.taxAmount,
      grandTotal: extracted.grandTotal,
      date:      extracted.date,
      poNumber:  extracted.poNumber,
      lineItems: extracted.lineItems.length
    }
  });
  if (extractEntry) auditEntries.push(extractEntry);

  // Persist extracted fields back onto the invoice document
  invoice.extractedData = {
    vendor:        extracted.vendor        || invoice.extractedData?.vendor,
    invoiceNumber: extracted.invoiceNumber || invoice.extractedData?.invoiceNumber,
    amount:        extracted.amount        ?? invoice.extractedData?.amount,
    subtotal:      extracted.subtotal      ?? invoice.extractedData?.subtotal,
    taxAmount:     extracted.taxAmount     ?? invoice.extractedData?.taxAmount,
    grandTotal:    extracted.grandTotal    ?? invoice.extractedData?.grandTotal,
    date:          extracted.date          ? new Date(extracted.date) : invoice.extractedData?.date,
    poNumber:      extracted.poNumber      || invoice.extractedData?.poNumber,
    confidence:    extracted.confidence,
    rawText:       invoice.extractedData?.rawText || extracted.rawText
  };

  // ── STEP 3: LOW CONFIDENCE ESCALATION ────────────────────────────────────────
  if (extracted.confidence < CONFIDENCE_THRESHOLD) {
    invoice.status = 'escalated';
    await invoice.save();

    const reason = `Extraction confidence is too low (${(extracted.confidence * 100).toFixed(0)}% < ${CONFIDENCE_THRESHOLD * 100}%). Document may be unclear or corrupted.`;
    await escalateToHuman(invoice, reason, invoice.risk_level || 'medium');

    const entry = await logStep({
      ...auditBase,
      action:    'CONFIDENCE_CHECK',
      reasoning: reason,
      decision:  'escalated',
      confidence: extracted.confidence
    });
    if (entry) auditEntries.push(entry);

    return { decision: 'escalated', reason, invoice, auditEntries };
  }

  // ── STEP 4: VALIDATE (PO match + LLM reasoning) ──────────────────────────────
  let validation;
  try {
    validation = await validatePOMatch(extracted, invoice);
  } catch (err) {
    console.error('[invoiceAgent] Validation failed:', err.message);
    invoice.status = 'escalated';
    await invoice.save();

    const reason = `Validation step failed: ${err.message}`;
    await escalateToHuman(invoice, reason, invoice.risk_level || 'high');

    const entry = await logStep({
      ...auditBase,
      action:    'VALIDATE',
      reasoning: err.message,
      decision:  'escalated'
    });
    if (entry) auditEntries.push(entry);

    return { decision: 'escalated', reason, invoice, auditEntries };
  }

  const validateEntry = await logStep({
    ...auditBase,
    action:    'VALIDATE',
    input:     { mismatches: validation.mismatches },
    reasoning: validation.llmReasoning,
    decision:  validation.outcome === 'approve'  ? 'approved'  :
               validation.outcome === 'correct'  ? 'corrected' : 'escalated',
    confidence: validation.confidence,
    metadata:  { mismatches: validation.mismatches, corrections: validation.corrections }
  });
  if (validateEntry) auditEntries.push(validateEntry);

  // ── STEP 5: DECIDE ────────────────────────────────────────────────────────────
  invoice.aiRecommendation = {
    action: validation.outcome,
    reason: validation.reason
  };

  if (validation.outcome === 'approve') {
    // Fully automated approval: agent is confident, no issues
    invoice.status = 'needs_review'; // Still surfaces in the approval queue for human sign-off
    await invoice.save();

    const entry = await logStep({
      ...auditBase,
      action:    'DECIDE',
      reasoning: `Agent recommends approval. Reason: ${validation.reason}`,
      decision:  'approved',
      confidence: validation.confidence
    });
    if (entry) auditEntries.push(entry);

    return {
      decision:   'approve',
      reason:     validation.reason,
      invoice,
      auditEntries
    };

  } else if (validation.outcome === 'correct') {
    // Minor auto-corrections applied; still surface for lightweight human review
    if (validation.corrections) {
      if (validation.corrections.vendor)   invoice.extractedData.vendor   = validation.corrections.vendor;
      if (validation.corrections.amount)   invoice.extractedData.amount   = validation.corrections.amount;
      if (validation.corrections.date)     invoice.extractedData.date     = new Date(validation.corrections.date);
      if (validation.corrections.poNumber) invoice.extractedData.poNumber = validation.corrections.poNumber;
    }
    invoice.status = 'needs_review';
    await invoice.save();

    const entry = await logStep({
      ...auditBase,
      action:    'DECIDE',
      reasoning: `Minor corrections applied. Reason: ${validation.reason}`,
      decision:  'corrected',
      confidence: validation.confidence,
      metadata:  { corrections: validation.corrections }
    });
    if (entry) auditEntries.push(entry);

    return {
      decision:   'correct',
      reason:     validation.reason,
      corrections: validation.corrections,
      invoice,
      auditEntries
    };

  } else {
    // escalate
    invoice.status = 'escalated';
    await invoice.save();

    const escalateReason = validation.reason || 'Unresolved mismatch or missing data';
    await escalateToHuman(invoice, escalateReason, invoice.risk_level || 'high');

    const entry = await logStep({
      ...auditBase,
      action:    'ESCALATE',
      reasoning: escalateReason,
      decision:  'escalated',
      confidence: validation.confidence,
      metadata:  { mismatches: validation.mismatches }
    });
    if (entry) auditEntries.push(entry);

    return {
      decision:    'escalated',
      reason:      escalateReason,
      invoice,
      auditEntries
    };
  }
}

module.exports = { runInvoiceAgent };
