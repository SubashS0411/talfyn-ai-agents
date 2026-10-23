'use strict';

/**
 * Fraud Investigation Agent
 *
 * Entry point: runFraudAgent(transactionId, options)
 *
 * Pipeline:
 *   1. LOAD: Resolves transaction document (BankTransaction, Payment, or Invoice).
 *   2. SCORE: Evaluates swappable heuristics in anomalyDetection.js.
 *   3. If cleared (riskScore < 50): Returns cleared verdict, logs audit trail.
 *   4. GATHER EVIDENCE: If flagged, queries Neo4j & ledger history in gatherEvidence.js.
 *   5. PERSIST: Saves comprehensive FraudAlert document with actionable recommendation.
 *   6. ESCALATE: Mandatorily escalates to human review via Approval model.
 *      (By design, this agent NEVER auto-resolves suspected fraud).
 *   7. AUDIT: Records full evidence trail in AuditLog.
 */

const BankTransaction  = require('../../models/BankTransaction');
const Payment          = require('../../models/Payment');
const Invoice          = require('../../models/Invoice');
const FraudAlert       = require('../../models/FraudAlert');
const Approval         = require('../../models/Approval');
const User             = require('../../models/User');
const { scoreAnomaly } = require('./anomalyDetection');
const { gatherEvidence } = require('./gatherEvidence');
const { logStep }      = require('../../services/auditService');

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Resolve transaction document from BankTransaction, Payment, or Invoice.
 */
async function resolveTransaction(transactionId) {
  let txn = await BankTransaction.findById(transactionId);
  if (txn) return { txn, entityType: 'BankTransaction' };

  txn = await Payment.findById(transactionId);
  if (txn) return { txn, entityType: 'Payment' };

  txn = await Invoice.findById(transactionId);
  if (txn) return { txn, entityType: 'Invoice' };

  return { txn: null, entityType: null };
}

/**
 * Create an Approval record to route suspected fraud to the human review queue.
 */
async function escalateToHuman(fraudAlert, txn, reason, severity, recommendation) {
  const assignee = await User.findOne({
    company_id: String(fraudAlert.companyId),
    role:       { $in: ['Manager', 'Admin', 'Finance Manager'] },
    status:     'active'
  });
  const fallbackUser = assignee || await User.findOne({ company_id: String(fraudAlert.companyId) }) || await User.findOne({});
  const requestedBy = fallbackUser?._id || new (require('mongoose').Types.ObjectId)();

  return await Approval.create({
    companyId:        fraudAlert.companyId,
    requestedBy:      requestedBy,
    assignedTo:       assignee?._id || undefined,
    entityType:       'FraudAlert',
    entityId:         fraudAlert._id,
    title:            `Fraud Alert: ${fraudAlert.title}`,
    amount:           txn.amount || 0,
    risk_level:       severity === 'critical' ? 'critical' : 'high',
    aiRecommendation: recommendation,
    reason
  });
}

// ─── Main Agent Function ──────────────────────────────────────────────────────

/**
 * Run the Fraud Investigation Agent for a transaction.
 *
 * @param {string} transactionId - MongoDB ObjectId string
 * @param {Object} [options]
 * @param {*}      [options.triggeredBy] - Optional user ID or 'system'
 * @returns {Promise<Object>}
 */
async function runFraudAgent(transactionId, options = {}) {
  const auditEntries = [];

  // ── STEP 1: LOAD ────────────────────────────────────────────────────────────
  const { txn, entityType } = await resolveTransaction(transactionId);
  if (!txn) {
    await logStep({
      agent:      'fraudAgent',
      action:     'LOAD',
      entityId:   transactionId,
      reasoning:  `Transaction not found: ${transactionId}`,
      decision:   'error'
    });
    throw new Error(`Transaction not found: ${transactionId}`);
  }

  const companyId = txn.companyId;

  const loadLog = await logStep({
    agent:      'fraudAgent',
    action:     'LOAD',
    companyId,
    entityType,
    entityId:   txn._id,
    input:      { amount: txn.amount, description: txn.description || txn.vendor },
    reasoning:  `Initiated fraud investigation on ${entityType} ${txn._id}.`,
    decision:   'info'
  });
  if (loadLog) auditEntries.push(loadLog);

  try {
    // ── STEP 2: ANOMALY SCORING ───────────────────────────────────────────────
    const anomalyResult = await scoreAnomaly(txn);

    const scoreLog = await logStep({
      agent:      'fraudAgent',
      action:     'ANOMALY_SCORED',
      companyId,
      entityType,
      entityId:   txn._id,
      input:      { riskScore: anomalyResult.riskScore, severity: anomalyResult.severity },
      reasoning:  `Scored transaction anomaly risk: ${anomalyResult.riskScore}/100 (${anomalyResult.severity}). Flagged ${anomalyResult.indicators.length} indicator(s).`,
      decision:   anomalyResult.isFlagged ? 'flagged' : 'approved',
      confidence: anomalyResult.riskScore / 100,
      metadata:   { indicators: anomalyResult.indicators }
    });
    if (scoreLog) auditEntries.push(scoreLog);

    // If risk score is below flagging threshold, clear transaction
    if (!anomalyResult.isFlagged) {
      return {
        flagged:     false,
        riskScore:   anomalyResult.riskScore,
        severity:    anomalyResult.severity,
        indicators:  anomalyResult.indicators,
        transaction: txn,
        auditEntries
      };
    }

    // ── STEP 3: GATHER EVIDENCE VIA NEO4J & LEDGER ────────────────────────────
    const evidenceReport = await gatherEvidence(txn, anomalyResult);

    const evidenceLog = await logStep({
      agent:      'fraudAgent',
      action:     'EVIDENCE_GATHERED',
      companyId,
      entityType,
      entityId:   txn._id,
      input:      { neo4jUsed: evidenceReport.neo4jUsed, evidenceCount: evidenceReport.evidence.length },
      reasoning:  `Corroborated anomaly with ${evidenceReport.evidence.length} piece(s) of evidence. Actionable recommendation generated.`,
      decision:   'flagged',
      confidence: evidenceReport.confidence,
      metadata:   { recommendation: evidenceReport.recommendation }
    });
    if (evidenceLog) auditEntries.push(evidenceLog);

    // ── STEP 4: PERSIST TO FRAUDALERT MODEL ───────────────────────────────────
    const fraudAlert = new FraudAlert({
      companyId,
      relatedTransactionId: txn._id,
      entityType,
      entityId:             txn._id,
      riskScore:            anomalyResult.riskScore,
      severity:             anomalyResult.severity,
      title:                evidenceReport.title,
      description:          evidenceReport.description,
      status:               'open',
      evidence:             evidenceReport.evidence,
      recommendation:       evidenceReport.recommendation,
      aiRecommendation:     evidenceReport.recommendation,
      confidence:           evidenceReport.confidence
    });

    await fraudAlert.save();

    const alertLog = await logStep({
      agent:      'fraudAgent',
      action:     'FRAUD_ALERT_CREATED',
      companyId,
      entityType: 'FraudAlert',
      entityId:   fraudAlert._id,
      reasoning:  `Created FraudAlert record ${fraudAlert._id} with riskScore ${anomalyResult.riskScore}.`,
      decision:   'flagged',
      confidence: evidenceReport.confidence
    });
    if (alertLog) auditEntries.push(alertLog);

    // ── STEP 5: MANDATORY HUMAN REVIEW ESCALATION ─────────────────────────────
    // By design, ANY suspected fraud always escalates to human review
    const approval = await escalateToHuman(
      fraudAlert,
      txn,
      evidenceReport.description,
      anomalyResult.severity,
      evidenceReport.recommendation
    );

    // Update target transaction status to prevent automated disbursement
    if (entityType === 'BankTransaction') {
      txn.status = 'exception';
      txn.aiMatchExplanation = `FRAUD INVESTIGATION: ${evidenceReport.title}`;
      await txn.save();
    } else if (entityType === 'Payment') {
      txn.status = 'disputed';
      txn.aiFollowUpRecommendation = `FRAUD SUSPECTED: ${evidenceReport.recommendation}`;
      await txn.save();
    } else if (entityType === 'Invoice') {
      txn.status = 'needs_review';
      txn.risk_level = anomalyResult.severity === 'critical' ? 'critical' : 'high';
      await txn.save();
    }

    const escLog = await logStep({
      agent:      'fraudAgent',
      action:     'ESCALATED_TO_HUMAN',
      companyId,
      entityType: 'FraudAlert',
      entityId:   fraudAlert._id,
      reasoning:  `Mandatorily escalated suspected fraud alert ${fraudAlert._id} to human approval queue (Approval ID: ${approval._id}).`,
      decision:   'escalated',
      confidence: evidenceReport.confidence,
      metadata:   { approvalId: approval._id }
    });
    if (escLog) auditEntries.push(escLog);

    return {
      flagged:        true,
      riskScore:      anomalyResult.riskScore,
      severity:       anomalyResult.severity,
      alert:          fraudAlert,
      approvalId:     approval._id,
      recommendation: evidenceReport.recommendation,
      evidenceCount:  evidenceReport.evidence.length,
      auditEntries
    };

  } catch (err) {
    console.error(`[fraudAgent] Error investigating txn ${transactionId}:`, err);

    await logStep({
      agent:      'fraudAgent',
      action:     'ERROR',
      companyId,
      entityType,
      entityId:   txn._id,
      reasoning:  `Error during fraud investigation: ${err.message}`,
      decision:   'error'
    });

    throw err;
  }
}

module.exports = { runFraudAgent };
