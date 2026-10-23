'use strict';

/**
 * test_reporting_agent_mock.js
 *
 * Standalone in-memory integration test suite for Financial Reporting Agent (Agent 6).
 * Tests multi-source metrics aggregation, data consistency audits, Qwen narrative
 * synthesis, Report model persistence, human review escalation, and audit logging.
 */

const assert = require('assert');

async function runTests() {
  console.log('=====================================================');
  console.log('STARTING FINANCIAL REPORTING AGENT IN-MEMORY TESTS   ');
  console.log('=====================================================\n');

  const Invoice         = require('./models/Invoice');
  const Expense         = require('./models/Expense');
  const BankTransaction = require('./models/BankTransaction');
  const Payment         = require('./models/Payment');
  const FraudAlert      = require('./models/FraudAlert');
  const Report          = require('./models/Report');
  const Approval        = require('./models/Approval');
  const Company         = require('./models/Company');
  const User            = require('./models/User');
  const AuditLog        = require('./models/AuditLog');
  const { aggregateMetrics } = require('./agents/reportingAgent/aggregateMetrics');
  const { runReportingAgent, synthesizeReportSummary } = require('./agents/reportingAgent/index');

  const companyId = '507f1f77bcf86cd799439011';

  // Mock Company
  Company.findOne = async () => ({ _id: companyId, name: 'Talfyn Global Corp' });
  Company.findById = async () => ({ _id: companyId, name: 'Talfyn Global Corp' });

  // Mock User
  User.findOne = async () => ({
    _id: 'user_cfo',
    name: 'CFO Lead',
    role: 'Finance Manager'
  });

  // Mock Approval.create
  let createdApprovals = [];
  Approval.create = async (doc) => {
    createdApprovals.push(doc);
    return { _id: 'appr_' + Date.now(), ...doc };
  };

  // Mock Report.prototype.save
  let createdReports = [];
  Report.prototype.save = async function() {
    createdReports.push(this.toObject ? this.toObject() : this);
    return this;
  };

  // Mock AuditLog.prototype.save
  let auditLogs = [];
  AuditLog.prototype.save = async function() {
    auditLogs.push(this.toObject ? this.toObject() : this);
    return this;
  };

  // ── TEST 1: Multi-Source Metrics Aggregation ────────────────────────────────
  console.log('--- TEST 1: Multi-Source Metrics Aggregation ---');
  // Seed sample mock ledger items
  Invoice.find = () => ({
    lean: async () => [
      { _id: 'inv_1', status: 'approved', extractedData: { amount: 5000, vendor: 'AWS' }, createdAt: new Date() },
      { _id: 'inv_2', status: 'pending', extractedData: { amount: 2000, vendor: 'Figma' }, createdAt: new Date() }
    ]
  });

  Expense.find = () => ({
    lean: async () => [
      { _id: 'exp_1', status: 'approved', category: 'Software', amount: 800, date: new Date() },
      { _id: 'exp_2', status: 'approved', category: 'Travel', amount: 450, date: new Date() }
    ]
  });

  BankTransaction.find = () => ({
    lean: async () => [
      { _id: 'txn_1', status: 'matched', type: 'debit', amount: 5000, date: new Date() },
      { _id: 'txn_2', status: 'unmatched', type: 'credit', amount: 15000, date: new Date() }
    ]
  });

  Payment.find = () => ({
    lean: async () => [
      { _id: 'pay_1', status: 'due', amount: 1200, dueDate: new Date(Date.now() + 86400000) }
    ]
  });

  FraudAlert.find = () => ({
    lean: async () => [
      { _id: 'fa_1', status: 'open', severity: 'medium', riskScore: 60, createdAt: new Date() }
    ]
  });

  Invoice.exists = async () => true;
  Payment.exists = async () => true;
  Expense.exists = async () => true;

  const aggResult = await aggregateMetrics(companyId);
  const m = aggResult.metrics;

  console.log(`Invoices Total: $${m.invoices.totalAmount} (${m.invoices.count} count, Approved: $${m.invoices.approvedAmount})`);
  console.log(`Expenses Total: $${m.expenses.totalAmount} across ${m.expenses.categories.length} categories`);
  console.log(`Recon Rate: ${m.bankRecon.matchRate}%, Total Inflow: $${m.cashFlow.totalInflow}`);
  console.log(`Net Cash Flow: $${m.cashFlow.netCashFlow}`);

  assert.strictEqual(m.invoices.count, 2);
  assert.strictEqual(m.invoices.totalAmount, 7000);
  assert.strictEqual(m.invoices.approvedAmount, 5000);
  assert.strictEqual(m.expenses.count, 2);
  assert.strictEqual(m.expenses.totalAmount, 1250);
  assert.strictEqual(m.cashFlow.totalInflow, 15000);
  assert.strictEqual(m.bankRecon.matchRate, 50); // 1 of 2 matched
  assert.strictEqual(aggResult.inconsistencies.length, 0);
  console.log('✓ TEST 1 PASSED: Multi-source metrics correctly calculated\n');

  // ── TEST 2: Narrative Synthesis ─────────────────────────────────────────────
  console.log('--- TEST 2: Qwen LLM Narrative Synthesis ---');
  const narrative = await synthesizeReportSummary('Talfyn Global Corp', aggResult.period, m, []);
  console.log('Generated Narrative Preview:\n', narrative);
  assert(narrative.length > 50);
  assert(narrative.includes('5000') || narrative.includes('invoices') || narrative.includes('cash'));
  console.log('✓ TEST 2 PASSED: Executive narrative synthesized successfully\n');

  // ── TEST 3: Clean Report Published (isReliable: true) ────────────────────────
  console.log('--- TEST 3: Clean Ledger Report Generation (Auto-Published) ---');
  createdReports = [];
  createdApprovals = [];

  const cleanReportRun = await runReportingAgent({}, { companyId });
  assert.strictEqual(cleanReportRun.isReliable, true);
  assert.strictEqual(cleanReportRun.status, 'published');
  assert.strictEqual(cleanReportRun.inconsistencies.length, 0);
  assert.strictEqual(createdApprovals.length, 0); // No human escalation for clean report
  assert.strictEqual(createdReports.length, 1);
  console.log(`Report Created ID: ${createdReports[0]._id}, Status: ${createdReports[0].status}`);
  console.log('✓ TEST 3 PASSED: Clean report published without human escalation\n');

  // ── TEST 4: Data Inconsistency Detection (Orphan Invoice Ref) ───────────────
  console.log('--- TEST 4: Data Inconsistency Detection (Orphan Invoice Ref) ---');
  // Payment references inv_orphan which does NOT exist
  Payment.find = () => ({
    lean: async () => [
      { _id: 'pay_orphan', invoiceId: 'inv_non_existent', amount: 3500, dueDate: new Date() }
    ]
  });

  Invoice.exists = async (filter) => {
    // Return false for the non-existent invoice
    if (filter._id === 'inv_non_existent') return false;
    return true;
  };

  const inconsistentAgg = await aggregateMetrics(companyId);
  console.log(`Inconsistencies Found: ${inconsistentAgg.inconsistencies.length}`);
  assert(inconsistentAgg.inconsistencies.length >= 1);
  assert.strictEqual(inconsistentAgg.inconsistencies[0].type, 'ORPHAN_INVOICE_REF');
  console.log(`Detected Issue: "${inconsistentAgg.inconsistencies[0].description}"`);
  console.log('✓ TEST 4 PASSED: Orphan invoice reference caught by integrity audit\n');

  // ── TEST 5: Unreliable Report Escalation (isReliable: false -> Approval) ────
  console.log('--- TEST 5: Unreliable Report Flagged and Escalated ---');
  createdReports = [];
  createdApprovals = [];

  const flaggedReportRun = await runReportingAgent({}, { companyId });
  assert.strictEqual(flaggedReportRun.isReliable, false);
  assert.strictEqual(flaggedReportRun.status, 'flagged');
  assert(flaggedReportRun.inconsistencies.length >= 1);

  // Verify mandatory human escalation in Approval collection
  assert.strictEqual(createdApprovals.length, 1);
  const approval = createdApprovals[0];
  assert.strictEqual(approval.entityType, 'Report');
  assert.strictEqual(approval.risk_level, 'high');
  assert(approval.reason.includes('ORPHAN_INVOICE_REF'));

  // Verify report summary includes warning
  assert(flaggedReportRun.summary.includes('WARNING') || flaggedReportRun.summary.includes('flagged') || flaggedReportRun.summary.includes('inconsistency'));

  console.log(`Flagged Report ID: ${createdReports[0]._id}, Status: ${createdReports[0].status}`);
  console.log(`Approval Escalation: "${approval.title}" (Risk: ${approval.risk_level})`);
  console.log('✓ TEST 5 PASSED: Unreliable report flagged, not auto-published, escalated to human\n');

  // ── TEST 6: Audit Trail Logging Verification ────────────────────────────────
  console.log('--- TEST 6: Audit Trail Logging ---');
  assert(auditLogs.length >= 4);
  const actions = [...new Set(auditLogs.map(l => l.action))];
  console.log(`Captured Audit Actions: ${actions.join(', ')}`);
  assert(actions.includes('AGGREGATE_METRICS'));
  assert(actions.includes('REPORT_GENERATED'));
  assert(actions.includes('ESCALATE'));
  console.log('✓ TEST 6 PASSED: Complete audit trail recorded in AuditLog\n');

  console.log('=====================================================');
  console.log('ALL 6 REPORTING AGENT TESTS PASSED SUCCESSFULLY! (6/6)');
  console.log('=====================================================');
  process.exit(0);
}

runTests().catch(err => {
  console.error('Test Suite Failed:', err);
  process.exit(1);
});
