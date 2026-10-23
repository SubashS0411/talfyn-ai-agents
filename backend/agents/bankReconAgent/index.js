'use strict';

/**
 * Bank Reconciliation Agent
 *
 * Entry point: runBankReconAgent(transactionId, { triggeredBy })
 *
 * Pipeline:
 *   LOAD → TIER1_MATCH → (if unmatched: GRAPH_TRACE) → DECIDE → [ESCALATE?] → PERSIST → AUDIT
 *
 * Stateless — no HTTP / Express logic here.
 * Called from routes/bankReconAgentRoutes.js (thin HTTP layer) and
 * hooked into routes/bank.js after a bank feed is uploaded.
 *
 * Decisions:
 *   1. matched: Direct 1-to-1 match found via reference, exact amount, or fuzzy heuristics.
 *   2. explained-unmatched: No direct match, but relational graph traversal (Neo4j + LLM)
 *      uncovered a valid explanation (e.g. split payment, vendor alias).
 *   3. escalate: Escalated to human review queue via Approval model when:
 *      - Relational traversal uncovers contradictory records.
 *      - Transaction is above MATERIALITY_THRESHOLD ($5,000 / ₹5,000) with no explanation.
 *      - Pipeline error occurs.
 */

const BankTransaction       = require('../../models/BankTransaction');
const Approval              = require('../../models/Approval');
const User                  = require('../../models/User');
const { matchTransactions } = require('./matchTransactions');
const { traceRelatedRecords } = require('./traceRelatedRecords');
const { logStep }           = require('../../services/auditService');
const { syncBankTransaction, markBankMatch } = require('../../services/neo4jSync');

// ─── Thresholds ──────────────────────────────────────────────────────────────
const MATERIALITY_THRESHOLD = 5_000; // Unexplained txns above this trigger automatic escalation
const CONFIDENCE_THRESHOLD  = 0.5;   // Below this triggers review

// ─── Escalation Helper ────────────────────────────────────────────────────────
async function escalateToHuman(txn, reason, riskLevel = 'medium', aiRecommendation = 'Human review required.') {
  const assignee = await User.findOne({
    company_id: String(txn.companyId),
    role:       { $in: ['Manager', 'Admin', 'Finance Manager'] },
    status:     'active'
  });

  // Fallback to any user if no manager exists
  const fallbackUser = assignee || await User.findOne({ company_id: String(txn.companyId) }) || await User.findOne({});
  const requestedBy = fallbackUser?._id || new (require('mongoose').Types.ObjectId)();

  await Approval.create({
    companyId:        txn.companyId,
    requestedBy:      requestedBy,
    assignedTo:       assignee?._id || undefined,
    entityType:       'BankTransaction',
    entityId:         txn._id,
    title:            `Bank Recon: ${txn.description} — ₹${txn.amount} — review required`,
    amount:           txn.amount,
    risk_level:       riskLevel,
    aiRecommendation,
    reason
  });
}

// ─── Main Agent Function ──────────────────────────────────────────────────────

/**
 * Run the Bank Reconciliation Agent pipeline for a single bank transaction.
 *
 * @param {string} transactionId - MongoDB ObjectId string
 * @param {Object} [options]
 * @param {*}      [options.triggeredBy] - User ID or 'system'
 * @returns {Promise<Object>} - { decision, transaction, explanation, confidence, auditEntries }
 */
async function runBankReconAgent(transactionId, options = {}) {
  const auditEntries = [];
  let txn = null;

  // ── STEP 1: LOAD ────────────────────────────────────────────────────────────
  try {
    txn = await BankTransaction.findById(transactionId);
    if (!txn) {
      throw new Error(`BankTransaction not found: ${transactionId}`);
    }
  } catch (err) {
    await logStep({
      agent:      'bankReconAgent',
      action:     'LOAD',
      entityType: 'BankTransaction',
      entityId:   transactionId,
      input:      { transactionId },
      reasoning:  err.message,
      decision:   'error'
    });
    throw err;
  }

  const companyId = txn.companyId;

  const loadEntry = await logStep({
    agent:      'bankReconAgent',
    action:     'LOAD',
    companyId,
    entityType: 'BankTransaction',
    entityId:   txn._id,
    input:      { description: txn.description, amount: txn.amount, type: txn.type, date: txn.date },
    reasoning:  `Loaded bank transaction for reconciliation. Amount: ${txn.amount}, Description: "${txn.description}".`,
    decision:   'info'
  });
  if (loadEntry) auditEntries.push(loadEntry);

  let finalDecision = 'unmatched';
  let explanation = '';
  let confidence = 0;

  try {
    // ── STEP 2: TIER-1 DETERMINISTIC MATCHING ─────────────────────────────────
    const tier1Result = await matchTransactions(txn);

    const matchLog = await logStep({
      agent:      'bankReconAgent',
      action:     'TIER1_MATCH',
      companyId,
      entityType: 'BankTransaction',
      entityId:   txn._id,
      input:      { matchType: tier1Result.matchType, candidateId: tier1Result.matchedEntityId },
      reasoning:  tier1Result.explanation,
      decision:   tier1Result.matched ? 'approved' : 'info',
      confidence: tier1Result.confidence
    });
    if (matchLog) auditEntries.push(matchLog);

    if (tier1Result.matched && tier1Result.confidence >= 0.6) {
      // Direct Match Confirmed
      finalDecision = 'matched';
      confidence = tier1Result.confidence;
      explanation = tier1Result.explanation;

      txn.status = 'matched';
      txn.matchedTo = {
        modelType: tier1Result.matchedEntityType,
        entityId:  tier1Result.matchedEntityId
      };
      txn.aiMatchConfidence = confidence;
      txn.aiMatchExplanation = explanation;

      await txn.save();

      // Write relationship in Neo4j
      await markBankMatch(txn._id.toString(), tier1Result.matchedEntityId, tier1Result.matchedEntityType);

      const confirmLog = await logStep({
        agent:      'bankReconAgent',
        action:     'MATCH_CONFIRMED',
        companyId,
        entityType: 'BankTransaction',
        entityId:   txn._id,
        reasoning:  `Bank transaction directly matched to ${tier1Result.matchedEntityType} (${tier1Result.matchedEntityId}).`,
        decision:   'approved',
        confidence
      });
      if (confirmLog) auditEntries.push(confirmLog);

      return {
        decision:    finalDecision,
        transaction: txn,
        explanation,
        confidence,
        auditEntries
      };
    }

    // ── STEP 3: TIER-2 GRAPH RELATIONSHIP TRACE ───────────────────────────────
    const traceResult = await traceRelatedRecords(txn);

    const traceLog = await logStep({
      agent:      'bankReconAgent',
      action:     'GRAPH_TRACE',
      companyId,
      entityType: 'BankTransaction',
      entityId:   txn._id,
      input:      { traversalDetails: traceResult.traversalDetails },
      reasoning:  traceResult.explanation,
      decision:   traceResult.contradiction ? 'flagged' : (traceResult.explained ? 'info' : 'flagged'),
      confidence: traceResult.confidence,
      metadata:   { explanationType: traceResult.explanationType }
    });
    if (traceLog) auditEntries.push(traceLog);

    // ── STEP 4: DECISION ROUTING ──────────────────────────────────────────────
    if (traceResult.contradiction) {
      // 4A: Contradictory Records Detected -> Escalate immediately
      finalDecision = 'escalate';
      confidence = traceResult.confidence;
      explanation = traceResult.explanation;

      txn.status = 'exception';
      txn.aiMatchConfidence = confidence;
      txn.aiMatchExplanation = `CONTRADICTION: ${explanation}`;
      await txn.save();

      await escalateToHuman(
        txn,
        traceResult.contradictionReason || explanation,
        'high',
        'Investigate duplicate reference or conflicting ledger settlement claims.'
      );

      const escLog = await logStep({
        agent:      'bankReconAgent',
        action:     'ESCALATE',
        companyId,
        entityType: 'BankTransaction',
        entityId:   txn._id,
        reasoning:  `Escalated to human review due to contradiction in ledger/graph: ${explanation}`,
        decision:   'escalated',
        confidence
      });
      if (escLog) auditEntries.push(escLog);

    } else if (traceResult.explained) {
      // 4B: Explained-Unmatched (e.g. Split Payment or Vendor Alias)
      finalDecision = 'explained-unmatched';
      confidence = traceResult.confidence;
      explanation = traceResult.explanation;

      txn.status = 'needs_review';
      txn.aiMatchConfidence = confidence;
      txn.aiMatchExplanation = explanation;
      await txn.save();

      const explainLog = await logStep({
        agent:      'bankReconAgent',
        action:     'EXPLAINED_UNMATCHED',
        companyId,
        entityType: 'BankTransaction',
        entityId:   txn._id,
        reasoning:  `Transaction left unmatched but successfully explained via graph: ${explanation}`,
        decision:   'flagged',
        confidence,
        metadata:   { candidateEntities: traceResult.candidateEntities }
      });
      if (explainLog) auditEntries.push(explainLog);

    } else if (txn.amount > MATERIALITY_THRESHOLD) {
      // 4C: High Materiality Unexplained -> Escalate
      finalDecision = 'escalate';
      confidence = traceResult.confidence;
      explanation = `Unreconciled high-value transaction (${txn.amount} exceeds materiality threshold of ${MATERIALITY_THRESHOLD}). ${traceResult.explanation}`;

      txn.status = 'exception';
      txn.aiMatchConfidence = confidence;
      txn.aiMatchExplanation = explanation;
      await txn.save();

      await escalateToHuman(
        txn,
        `Unexplained transaction of ₹${txn.amount} exceeds materiality threshold of ₹${MATERIALITY_THRESHOLD}.`,
        'medium',
        'Review bank transaction and manually reconcile or allocate to GL.'
      );

      const matLog = await logStep({
        agent:      'bankReconAgent',
        action:     'ESCALATE',
        companyId,
        entityType: 'BankTransaction',
        entityId:   txn._id,
        reasoning:  `Transaction amount (${txn.amount}) exceeds materiality limit (${MATERIALITY_THRESHOLD}) with no matching explanation.`,
        decision:   'escalated',
        confidence
      });
      if (matLog) auditEntries.push(matLog);

    } else {
      // 4D: Ordinary Unmatched
      finalDecision = 'unmatched';
      confidence = traceResult.confidence;
      explanation = traceResult.explanation;

      txn.status = 'unmatched';
      txn.aiMatchConfidence = confidence;
      txn.aiMatchExplanation = explanation;
      await txn.save();

      const unmatchLog = await logStep({
        agent:      'bankReconAgent',
        action:     'UNMATCHED',
        companyId,
        entityType: 'BankTransaction',
        entityId:   txn._id,
        reasoning:  explanation,
        decision:   'flagged',
        confidence
      });
      if (unmatchLog) auditEntries.push(unmatchLog);
    }

    // ── STEP 5: SYNC GRAPH ────────────────────────────────────────────────────
    await syncBankTransaction(txn);

    return {
      decision:    finalDecision,
      transaction: txn,
      explanation,
      confidence,
      auditEntries
    };

  } catch (err) {
    console.error(`[bankReconAgent] Fatal error processing txn ${transactionId}:`, err);

    await logStep({
      agent:      'bankReconAgent',
      action:     'ERROR',
      companyId,
      entityType: 'BankTransaction',
      entityId:   txn?._id || transactionId,
      reasoning:  `Unhandled error during reconciliation: ${err.message}`,
      decision:   'error'
    });

    if (txn) {
      txn.status = 'exception';
      txn.aiMatchExplanation = `Agent error: ${err.message}`;
      await txn.save().catch(() => null);
    }

    throw err;
  }
}

module.exports = { runBankReconAgent };
