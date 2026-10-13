/**
 * Expense Management Agent
 *
 * Entry point: runExpenseAgent(expenseId, { triggeredBy })
 *
 * Pipeline:
 *   LOAD → POLICY_REASON → DECIDE → [ESCALATE?] → PERSIST → AUDIT
 *
 * Stateless — no HTTP / Express logic here.
 * Called from routes/expenseAgentRoutes.js (thin HTTP layer) and
 * hooked into routes/expenses.js after an expense is submitted.
 *
 * Escalation triggers (beyond the LLM's own judgement):
 *   1. No active policies found and amount > SAFE_THRESHOLD
 *   2. LLM confidence below CONFIDENCE_THRESHOLD
 *   3. policyReasoning returns decision === 'escalate'
 *   4. Receipt is missing for amounts above RECEIPT_REQUIRED_THRESHOLD
 *   5. Any unhandled runtime error in the pipeline
 */

'use strict';

const Expense  = require('../../models/Expense');
const Approval = require('../../models/Approval');
const User     = require('../../models/User');
const { policyReasoning } = require('./policyReasoning');
const { logStep }         = require('../../services/auditService');

// ─── Thresholds ──────────────────────────────────────────────────────────────
const CONFIDENCE_THRESHOLD       = 0.5;   // below this → always escalate
const SAFE_THRESHOLD             = 1_000; // if no policies + amount > this → escalate
const RECEIPT_REQUIRED_THRESHOLD = 5_000; // missing receipt + amount > this → escalate

// ─────────────────────────────────────────────────────────────────────────────
// Helper — write an Approval record for human-review queue
// ─────────────────────────────────────────────────────────────────────────────
async function escalateToHuman(expense, reason, riskLevel = 'medium', aiRecommendation = 'Human review required.') {
  // Find a manager in the same company to assign to
  const assignee = await User.findOne({
    company_id: String(expense.companyId),
    role:       { $in: ['Manager', 'Admin', 'Finance Manager'] },
    status:     'active'
  });

  await Approval.create({
    companyId:        expense.companyId,
    requestedBy:      expense.uploadedBy,
    assignedTo:       assignee?._id || undefined,
    entityType:       'Expense',
    entityId:         expense._id,
    title:            `Expense: ${expense.category} — ₹${expense.amount} — human review required`,
    amount:           expense.amount,
    risk_level:       riskLevel,
    aiRecommendation,
    reason
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Main agent function
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Run the Expense Management Agent pipeline for a single expense.
 *
 * @param {string} expenseId   - MongoDB ObjectId string
 * @param {Object} [options]
 * @param {*}      [options.triggeredBy]  - Email/ID of user who triggered run (for audit)
 * @returns {Promise<Object>}  - { decision, reason, expense, auditEntries }
 */
async function runExpenseAgent(expenseId, options = {}) {
  const auditEntries = [];
  let expense = null;

  // ── STEP 1: LOAD ────────────────────────────────────────────────────────────
  try {
    expense = await Expense.findById(expenseId).populate('uploadedBy', 'name email');
    if (!expense) throw new Error(`Expense not found: ${expenseId}`);
  } catch (err) {
    await logStep({
      agent:      'expenseAgent',
      action:     'LOAD',
      entityType: 'Expense',
      entityId:   expenseId,
      input:      { expenseId },
      reasoning:  err.message,
      decision:   'error'
    });
    throw err;
  }

  const companyId = expense.companyId;
  const auditBase = { agent: 'expenseAgent', companyId, entityType: 'Expense', entityId: expense._id };

  // Mark as processing
  expense.status = 'processing';
  await expense.save();

  const loadEntry = await logStep({
    ...auditBase,
    action:  'LOAD',
    input:   { expenseId, category: expense.category, amount: expense.amount, date: expense.date },
    decision: 'info'
  });
  if (loadEntry) auditEntries.push(loadEntry);

  // ── STEP 2: MISSING RECEIPT CHECK ────────────────────────────────────────────
  if (!expense.receiptUrl && expense.amount > RECEIPT_REQUIRED_THRESHOLD) {
    expense.status   = 'escalated';
    expense.risk_level = 'high';
    expense.policyCheck = {
      violations:  ['Receipt missing for high-value expense'],
      confidence:  1.0,
      explanation: `Receipt is required for expenses above ₹${RECEIPT_REQUIRED_THRESHOLD}. No receipt was attached.`
    };
    await expense.save();

    const reason = `Missing receipt for ₹${expense.amount} expense (threshold: ₹${RECEIPT_REQUIRED_THRESHOLD})`;
    await escalateToHuman(expense, reason, 'high', 'Request receipt from employee before approving.');

    const entry = await logStep({
      ...auditBase,
      action:    'RECEIPT_CHECK',
      reasoning: reason,
      decision:  'escalated',
      confidence: 1.0
    });
    if (entry) auditEntries.push(entry);

    return { decision: 'escalated', reason, expense, auditEntries };
  }

  const receiptEntry = await logStep({
    ...auditBase,
    action:    'RECEIPT_CHECK',
    input:     { receiptAttached: !!expense.receiptUrl, amount: expense.amount },
    reasoning: expense.receiptUrl ? 'Receipt present' : `No receipt, but amount ≤ ₹${RECEIPT_REQUIRED_THRESHOLD} — proceeding`,
    decision:  'info'
  });
  if (receiptEntry) auditEntries.push(receiptEntry);

  // ── STEP 3: POLICY REASONING (core LLM step) ─────────────────────────────────
  let reasoning;
  try {
    reasoning = await policyReasoning(expense);
  } catch (err) {
    console.error('[expenseAgent] policyReasoning failed:', err.message);

    expense.status = 'escalated';
    expense.policyCheck = {
      violations:  [`Policy reasoning failed: ${err.message}`],
      confidence:  0,
      explanation: 'Agent encountered an error during policy reasoning; escalating for human review.'
    };
    await expense.save();

    const reason = `Policy reasoning step failed: ${err.message}`;
    await escalateToHuman(expense, reason, 'medium');

    const entry = await logStep({
      ...auditBase,
      action:    'POLICY_REASON',
      reasoning: err.message,
      decision:  'escalated'
    });
    if (entry) auditEntries.push(entry);

    return { decision: 'escalated', reason, expense, auditEntries };
  }

  // Persist the raw reasoning on the expense document
  expense.policyCheck = {
    violations:  reasoning.violations,
    confidence:  reasoning.confidence,
    explanation: reasoning.explanation
  };

  const reasonEntry = await logStep({
    ...auditBase,
    action:    'POLICY_REASON',
    input: {
      category:     expense.category,
      amount:       expense.amount,
      policiesUsed: reasoning.policiesUsed,
      preFindings:  reasoning.preFindings
    },
    reasoning:  reasoning.llmRawOutput,
    decision:   reasoning.decision === 'approve'   ? 'approved'  :
                reasoning.decision === 'reject'    ? 'flagged'   : 'escalated',
    confidence: reasoning.confidence,
    metadata: {
      violations:  reasoning.violations,
      isAmbiguous: reasoning.isAmbiguous,
      policiesUsed: reasoning.policiesUsed
    }
  });
  if (reasonEntry) auditEntries.push(reasonEntry);

  // ── STEP 4: CONFIDENCE GATE ───────────────────────────────────────────────────
  if (reasoning.confidence < CONFIDENCE_THRESHOLD) {
    expense.status     = 'escalated';
    expense.risk_level = 'high';
    await expense.save();

    const reason = `Policy reasoning confidence too low (${(reasoning.confidence * 100).toFixed(0)}% < ${CONFIDENCE_THRESHOLD * 100}%). Decision is uncertain.`;
    await escalateToHuman(expense, reason, 'high', reasoning.explanation);

    const entry = await logStep({
      ...auditBase,
      action:    'CONFIDENCE_CHECK',
      reasoning: reason,
      decision:  'escalated',
      confidence: reasoning.confidence
    });
    if (entry) auditEntries.push(entry);

    return { decision: 'escalated', reason, expense, auditEntries };
  }

  // ── STEP 5: DECIDE ────────────────────────────────────────────────────────────
  const { decision } = reasoning;

  if (decision === 'approve') {
    expense.status     = 'approved';
    expense.risk_level = reasoning.violations.length > 0 ? 'medium' : 'low';
    await expense.save();

    const entry = await logStep({
      ...auditBase,
      action:    'DECIDE',
      reasoning: `Approved. ${reasoning.explanation}`,
      decision:  'approved',
      confidence: reasoning.confidence
    });
    if (entry) auditEntries.push(entry);

    return {
      decision:   'approve',
      reason:     reasoning.explanation,
      expense,
      auditEntries
    };

  } else if (decision === 'reject') {
    expense.status     = 'rejected';
    expense.risk_level = 'high';
    await expense.save();

    const entry = await logStep({
      ...auditBase,
      action:    'DECIDE',
      reasoning: `Rejected. ${reasoning.explanation}`,
      decision:  'flagged',
      confidence: reasoning.confidence,
      metadata:  { violations: reasoning.violations }
    });
    if (entry) auditEntries.push(entry);

    return {
      decision:   'reject',
      reason:     reasoning.explanation,
      violations: reasoning.violations,
      expense,
      auditEntries
    };

  } else {
    // escalate — ambiguous, borderline, or LLM instructed escalation
    expense.status     = 'escalated';
    expense.risk_level = reasoning.isAmbiguous ? 'medium' : 'high';
    await expense.save();

    const escalateReason = reasoning.explanation || 'Ambiguous or borderline expense — requires human judgement';
    await escalateToHuman(
      expense,
      escalateReason,
      expense.risk_level,
      `LLM reasoning: ${reasoning.explanation}`
    );

    const entry = await logStep({
      ...auditBase,
      action:    'ESCALATE',
      reasoning: escalateReason,
      decision:  'escalated',
      confidence: reasoning.confidence,
      metadata:  { isAmbiguous: reasoning.isAmbiguous, violations: reasoning.violations }
    });
    if (entry) auditEntries.push(entry);

    return {
      decision:    'escalated',
      reason:      escalateReason,
      isAmbiguous: reasoning.isAmbiguous,
      expense,
      auditEntries
    };
  }
}

module.exports = { runExpenseAgent };
