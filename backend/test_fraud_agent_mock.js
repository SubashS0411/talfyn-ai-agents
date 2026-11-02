'use strict';

/**
 * test_fraud_agent_mock.js
 *
 * Standalone in-memory integration test suite for Fraud Investigation Agent (Agent 5).
 * Tests anomaly detection heuristics, Neo4j & ledger evidence gathering,
 * FraudAlert model persistence, mandatory human review escalation, and audit logging.
 */

const assert = require('assert');

async function runTests() {
  console.log('=====================================================');
  console.log('STARTING FRAUD INVESTIGATION AGENT IN-MEMORY TESTS   ');
  console.log('=====================================================\n');

  const BankTransaction = require('./models/BankTransaction');
  const FraudAlert      = require('./models/FraudAlert');
  const Approval        = require('./models/Approval');
  const User            = require('./models/User');
  const AuditLog        = require('./models/AuditLog');
  const { scoreAnomaly } = require('./agents/fraudAgent/anomalyDetection');
  const { gatherEvidence } = require('./agents/fraudAgent/gatherEvidence');
  const { runFraudAgent } = require('./agents/fraudAgent/index');

  const companyId = '507f1f77bcf86cd799439011';

  const Invoice         = require('./models/Invoice');
  const Payment         = require('./models/Payment');

  Invoice.countDocuments = async () => 0;
  Payment.countDocuments = async () => 0;
  BankTransaction.countDocuments = async () => 0;

  Payment.find = () => ({ limit: () => ({ lean: async () => [] }) });
  BankTransaction.find = () => ({ sort: () => ({ limit: () => ({ lean: async () => [] }) }) });

  // Mock User
  User.findOne = async () => ({
    _id: 'user_ciso',
    name: 'Compliance Officer',
    role: 'Admin'
  });

  // Mock Approval.create
  let createdApprovals = [];
  Approval.create = async (doc) => {
    createdApprovals.push(doc);
    return { _id: 'appr_' + Date.now(), ...doc };
  };

  // Mock FraudAlert.prototype.save
  let createdAlerts = [];
  FraudAlert.prototype.save = async function() {
    createdAlerts.push(this.toObject ? this.toObject() : this);
    return this;
  };

  // Mock AuditLog.prototype.save
  let auditLogs = [];
  AuditLog.prototype.save = async function() {
    auditLogs.push(this.toObject ? this.toObject() : this);
    return this;
  };

  // ── TEST 1: Normal Low-Risk Transaction ─────────────────────────────────────
  console.log('--- TEST 1: Low-Risk Normal Transaction ---');
  const normalTxn = {
    _id: 'txn_normal_01',
    companyId,
    amount: 145.50,
    date: new Date('2026-10-12T14:30:00Z'), // 2:30 PM business hours
    description: 'OFFICE SUPPLIES STORE',
    vendor: 'Staples Inc',
    status: 'unmatched',
    save: async function() { return this; }
  };

  const score1 = await scoreAnomaly(normalTxn);
  console.log(`Risk Score: ${score1.riskScore}/100, Flagged: ${score1.isFlagged}`);
  assert.strictEqual(score1.isFlagged, false);
  assert(score1.riskScore < 50);

  BankTransaction.findById = async () => normalTxn;
  const res1 = await runFraudAgent('txn_normal_01');
  assert.strictEqual(res1.flagged, false);
  assert.strictEqual(createdAlerts.length, 0);
  assert.strictEqual(createdApprovals.length, 0);
  console.log('✓ TEST 1 PASSED: Low-risk transaction cleared without alert\n');

  // ── TEST 2: Threshold-Structuring Anomaly (₹4,950) ───────────────────────────
  console.log('--- TEST 2: Structuring Anomaly (₹4,950 just below ₹5,000) ---');
  const structuredTxn = {
    _id: 'txn_struct_02',
    companyId,
    amount: 4950,
    date: new Date('2026-10-12T02:15:00Z'), // 2:15 AM off-hours
    description: 'CONSULTING SERVICES OUTFLOW',
    vendor: 'QuickPay Advisory',
    status: 'unmatched',
    save: async function() { return this; }
  };

  const score2 = await scoreAnomaly(structuredTxn);
  console.log(`Risk Score: ${score2.riskScore}/100, Severity: ${score2.severity}, Indicators: ${score2.indicators.length}`);
  assert(score2.riskScore >= 50);
  assert(score2.indicators.some(i => i.name === 'STRUCTURING_BELOW_THRESHOLD'));
  assert(score2.indicators.some(i => i.name === 'OFF_HOURS_TIMESTAMP'));
  console.log('✓ TEST 2 PASSED: Structuring and off-hours detected\n');

  // ── TEST 3: Typosquatting / Vendor Impersonation ────────────────────────────
  console.log('--- TEST 3: Typosquatting Vendor Impersonation ---');
  const typosquatTxn = {
    _id: 'txn_spoof_03',
    companyId,
    amount: 10000, // Round number
    date: new Date('2026-10-12T11:00:00Z'),
    description: 'LICENSE RENEWAL',
    vendor: 'Micr0s0ft Cloud Global', // Zero instead of 'o'
    status: 'unmatched',
    save: async function() { return this; }
  };

  const score3 = await scoreAnomaly(typosquatTxn);
  console.log(`Risk Score: ${score3.riskScore}/100, Indicators: ${score3.indicators.map(i => i.name).join(', ')}`);
  assert(score3.indicators.some(i => i.name === 'SUSPICIOUS_VENDOR_NAMING'));
  assert(score3.indicators.some(i => i.name === 'EXACT_ROUND_NUMBER'));
  assert(score3.riskScore >= 55);
  console.log('✓ TEST 3 PASSED: Typosquatting vendor impersonation flagged\n');

  // ── TEST 4: Evidence Gathering & Actionable Recommendation ──────────────────
  console.log('--- TEST 4: Evidence Gathering & Actionable Recommendation ---');
  const evidenceReport = await gatherEvidence(typosquatTxn, score3);
  console.log(`Report Title: "${evidenceReport.title}"`);
  console.log(`Evidence items count: ${evidenceReport.evidence.length}`);
  console.log(`Recommendation: "${evidenceReport.recommendation}"`);

  assert(evidenceReport.evidence.length >= 2);
  assert(evidenceReport.recommendation.length > 20);
  assert(evidenceReport.title.length > 5);
  console.log('✓ TEST 4 PASSED: Evidence list and actionable recommendation generated\n');

  // ── TEST 5: Full Pipeline Execution with Mandatory Escalation ───────────────
  console.log('--- TEST 5: Full Agent Pipeline & Mandatory Human Escalation ---');
  createdAlerts = [];
  createdApprovals = [];

  BankTransaction.findById = async () => structuredTxn;

  const agentRes = await runFraudAgent('txn_struct_02');
  assert.strictEqual(agentRes.flagged, true);
  assert(agentRes.riskScore >= 50);

  // Verify FraudAlert was created with all user-specified fields
  assert.strictEqual(createdAlerts.length, 1);
  const alert = createdAlerts[0];
  assert.strictEqual(alert.relatedTransactionId, 'txn_struct_02');
  assert.strictEqual(alert.riskScore, score2.riskScore);
  assert.strictEqual(alert.status, 'open');
  assert(Array.isArray(alert.evidence));
  assert(typeof alert.recommendation === 'string' && alert.recommendation.length > 0);

  // Verify mandatory human escalation in Approval collection
  assert.strictEqual(createdApprovals.length, 1);
  const approval = createdApprovals[0];
  assert.strictEqual(approval.entityType, 'FraudAlert');
  assert.strictEqual(approval.entityId.toString(), alert._id.toString());
  assert(['high', 'critical'].includes(approval.risk_level));

  // Verify transaction status updated to 'exception'
  assert.strictEqual(structuredTxn.status, 'exception');
  assert(structuredTxn.aiMatchExplanation.includes('FRAUD INVESTIGATION'));

  console.log(`FraudAlert ID: ${alert._id}`);
  console.log(`Approval ID: ${approval._id} (Risk Level: ${approval.risk_level})`);
  console.log(`Transaction Status: ${structuredTxn.status}`);
  console.log('✓ TEST 5 PASSED: Suspected fraud never auto-resolved; escalated to human review\n');

  // ── TEST 6: Audit Trail Logging Verification ────────────────────────────────
  console.log('--- TEST 6: Audit Trail Verification ---');
  assert(auditLogs.length >= 4);
  const actions = [...new Set(auditLogs.map(l => l.action))];
  console.log(`Recorded Audit Actions: ${actions.join(', ')}`);
  assert(actions.includes('ANOMALY_SCORED'));
  assert(actions.includes('EVIDENCE_GATHERED'));
  assert(actions.includes('FRAUD_ALERT_CREATED'));
  assert(actions.includes('ESCALATED_TO_HUMAN'));
  console.log('✓ TEST 6 PASSED: Complete evidence trail logged in AuditLog\n');

  console.log('=====================================================');
  console.log('ALL 6 FRAUD AGENT TESTS PASSED SUCCESSFULLY! (6/6)   ');
  console.log('=====================================================');
  process.exit(0);
}

runTests().catch(err => {
  console.error('Test Suite Failed:', err);
  process.exit(1);
});
