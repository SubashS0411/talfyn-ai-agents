'use strict';

/**
 * test_orchestrator_mock.js
 *
 * Comprehensive in-memory test suite for Module 7: The Central Orchestrator.
 * Tests:
 *   1. Understand → Plan via taskGraph.js (all 6 event types & validation).
 *   2. Single-agent dispatch & audit logging via handleBusinessEvent (sync: true).
 *   3. Dynamic sequential chaining (Bank Reconciliation mismatch → Fraud Agent).
 *   4. Verify → Escalate via escalationManager.js (Approval model & notifications).
 *   5. BullMQ queue integration (Asynchronous queueing vs synchronous execution).
 */

const assert = require('assert');

async function runTests() {
  console.log('=====================================================');
  console.log('STARTING CENTRAL ORCHESTRATOR IN-MEMORY TEST SUITE   ');
  console.log('=====================================================\n');

  const { planTaskGraph, getNextStep, SUPPORTED_EVENTS } = require('./orchestrator/taskGraph');
  const { verifyAndEscalate, isEscalationRequested }      = require('./orchestrator/escalationManager');
  const { handleBusinessEvent, executePipeline }         = require('./orchestrator/index');
  const Approval = require('./models/Approval');
  const AuditLog = require('./models/AuditLog');
  const User     = require('./models/User');

  const companyId = '507f1f77bcf86cd799439011';
  const userId    = '507f1f77bcf86cd799439099';

  // In-memory capture buffers
  let createdApprovals = [];
  let auditLogs = [];

  // Mock User
  User.findOne = async () => ({
    _id: userId,
    name: 'Finance Controller',
    role: 'Admin',
    company_id: companyId,
    status: 'active'
  });

  // Mock Approval
  Approval.create = async (doc) => {
    const record = { _id: 'appr_' + Math.random().toString(36).substr(2, 9), ...doc };
    createdApprovals.push(record);
    return record;
  };
  Approval.findOne = async (query) => {
    return createdApprovals.find(a =>
      a.entityType === query.entityType &&
      String(a.entityId) === String(query.entityId) &&
      a.status === (query.status || 'pending')
    ) || null;
  };
  Approval.findById = async (id) => {
    return createdApprovals.find(a => String(a._id) === String(id)) || null;
  };

  // Mock AuditLog
  AuditLog.prototype.save = async function() {
    const entry = this.toObject ? this.toObject() : { ...this };
    auditLogs.push(entry);
    return this;
  };

  // Mock Agent modules
  const mockInvoiceAgent   = require('./agents/invoiceAgent');
  const mockExpenseAgent   = require('./agents/expenseAgent');
  const mockBankReconAgent = require('./agents/bankReconAgent');
  const mockPaymentAgent   = require('./agents/paymentAgent');
  const mockFraudAgent     = require('./agents/fraudAgent');
  const mockReportingAgent = require('./agents/reportingAgent');

  // ─────────────────────────────────────────────────────────────────────────────
  // TEST 1: taskGraph.js - Understand → Plan across all 6 event types
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('[TEST 1] Task Graph Planning for All 6 Event Types...');

  assert.strictEqual(SUPPORTED_EVENTS.length, 6, 'Should support exactly 6 event types');

  // Test invoice planning
  const invPlan = planTaskGraph('invoice', { invoiceId: 'inv_101', companyId });
  assert.strictEqual(invPlan.steps[0].agent, 'invoiceAgent');
  assert.strictEqual(invPlan.steps[0].input.invoiceId, 'inv_101');

  // Test expense planning
  const expPlan = planTaskGraph('expense', { expenseId: 'exp_202', companyId });
  assert.strictEqual(expPlan.steps[0].agent, 'expenseAgent');
  assert.strictEqual(expPlan.steps[0].input.expenseId, 'exp_202');

  // Test bankTransaction planning
  const bankPlan = planTaskGraph('bankTransaction', { transactionId: 'txn_303', companyId });
  assert.strictEqual(bankPlan.steps[0].agent, 'bankReconAgent');
  assert.strictEqual(bankPlan.steps[0].input.transactionId, 'txn_303');

  // Test payment planning
  const payPlan = planTaskGraph('payment', { companyId });
  assert.strictEqual(payPlan.steps[0].agent, 'paymentAgent');

  // Test fraudCheck planning
  const fraudPlan = planTaskGraph('fraudCheck', { transactionId: 'txn_404', companyId });
  assert.strictEqual(fraudPlan.steps[0].agent, 'fraudAgent');
  assert.strictEqual(fraudPlan.steps[0].input.transactionId, 'txn_404');

  // Test report planning
  const repPlan = planTaskGraph('report', { dateRange: { label: 'Q3 2026' }, companyId });
  assert.strictEqual(repPlan.steps[0].agent, 'reportingAgent');

  // Test validation error on unsupported event
  assert.throws(
    () => planTaskGraph('unknownEvent', { companyId }),
    /Unsupported business event type/,
    'Should throw error on invalid eventType'
  );

  console.log('✅ PASS: Task graph planning correctly plans tasks for all 6 events.\n');

  // ─────────────────────────────────────────────────────────────────────────────
  // TEST 2: Single-Agent Orchestration & End-to-End Audit Logging
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('[TEST 2] Single-Agent Orchestration via handleBusinessEvent (sync: true)...');

  auditLogs = [];
  mockExpenseAgent.runExpenseAgent = async (expenseId) => {
    return {
      decision: 'approved',
      reason: 'Complies with travel policy.',
      expense: { _id: expenseId, amount: 450, category: 'Travel', companyId }
    };
  };

  const expResult = await handleBusinessEvent('expense', {
    expenseId: 'exp_202',
    companyId,
    triggeredBy: 'test-user'
  }, { sync: true });

  assert.strictEqual(expResult.success, true);
  assert.strictEqual(expResult.eventType, 'expense');
  assert.strictEqual(expResult.steps.length, 1);
  assert.strictEqual(expResult.steps[0].agent, 'expenseAgent');
  assert.strictEqual(expResult.steps[0].result.decision, 'approved');
  assert.strictEqual(expResult.escalated, false);

  // Check audit log trail
  const orchLogs = auditLogs.filter(l => l.agent === 'orchestrator');
  const actions = orchLogs.map(l => l.action);
  assert(actions.includes('EVENT_RECEIVED'), 'AuditLog must record EVENT_RECEIVED');
  assert(actions.includes('PLAN_GENERATED'), 'AuditLog must record PLAN_GENERATED');
  assert(actions.includes('ORCHESTRATION_COMPLETED'), 'AuditLog must record ORCHESTRATION_COMPLETED');

  console.log('✅ PASS: Expense agent orchestrated successfully with full audit trail.\n');

  // ─────────────────────────────────────────────────────────────────────────────
  // TEST 3: Dynamic Sequential Chaining (Bank Recon mismatch → Fraud Agent)
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('[TEST 3] Dynamic Sequential Chaining (Bank Recon Mismatch → Fraud Agent)...');

  auditLogs = [];
  createdApprovals = [];

  // Mock bankReconAgent returning an unresolved discrepancy
  mockBankReconAgent.runBankReconAgent = async (txnId) => {
    return {
      decision: 'escalate',
      explanation: 'No ledger match found and amount exceeds materiality threshold.',
      transaction: {
        _id: txnId,
        amount: 8500,
        description: 'Unidentified Wire Transfer',
        status: 'exception',
        companyId
      }
    };
  };

  // Mock fraudAgent investigating the discrepancy
  let fraudAgentInvoked = false;
  mockFraudAgent.runFraudAgent = async (txnId) => {
    fraudAgentInvoked = true;
    return {
      flagged: true,
      riskScore: 82,
      severity: 'critical',
      alert: {
        _id: 'fraud_alert_99',
        relatedTransactionId: txnId,
        riskScore: 82,
        companyId
      },
      recommendation: 'Freeze transaction and confirm counterparty KYC.',
      auditEntries: []
    };
  };

  const chainResult = await handleBusinessEvent('bankTransaction', {
    transactionId: 'txn_mismatch_500',
    companyId,
    triggeredBy: 'recon-cron'
  }, { sync: true });

  assert.strictEqual(chainResult.success, true);
  assert.strictEqual(chainResult.steps.length, 2, 'Should execute 2 sequential steps in chain');
  assert.strictEqual(chainResult.steps[0].agent, 'bankReconAgent');
  assert.strictEqual(chainResult.steps[1].agent, 'fraudAgent');
  assert.strictEqual(fraudAgentInvoked, true, 'Fraud Agent must be invoked after Bank Recon mismatch');

  // Verify CHAIN_TRIGGERED audit entry
  const chainAudit = auditLogs.find(l => l.action === 'CHAIN_TRIGGERED');
  assert(chainAudit, 'AuditLog must record CHAIN_TRIGGERED');
  assert(chainAudit.reasoning.includes('Bank reconciliation mismatch'), 'Reasoning must describe why chain triggered');

  console.log('✅ PASS: Sequential chain automatically triggered Fraud Agent upon reconciliation mismatch.\n');

  // ─────────────────────────────────────────────────────────────────────────────
  // TEST 4: Verify → Escalate (escalationManager.js)
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('[TEST 4] Escalation Manager creates Approval and in-app notification...');

  assert.strictEqual(chainResult.escalated, true, 'Overall workflow must be marked as escalated');
  assert.strictEqual(createdApprovals.length >= 1, true, 'An Approval record must be created');

  const createdApproval = createdApprovals[0];
  assert.strictEqual(createdApproval.status, 'pending');
  assert.strictEqual(String(createdApproval.companyId), companyId);
  assert(createdApproval.title.includes('Bank Recon') || createdApproval.title.includes('Fraud'));

  // Verify notification audit log
  const notifAudit = auditLogs.find(l => l.action === 'ESCALATION_NOTIFICATION_DISPATCHED');
  assert(notifAudit, 'AuditLog must record ESCALATION_NOTIFICATION_DISPATCHED');

  console.log('✅ PASS: Escalation manager created Approval record and dispatched notification.\n');

  // ─────────────────────────────────────────────────────────────────────────────
  // TEST 5: BullMQ Queue Integration (Async Mode vs Sync Mode)
  // ─────────────────────────────────────────────────────────────────────────────
  console.log('[TEST 5] Asynchronous BullMQ Queueing vs Synchronous Execution...');

  mockReportingAgent.runReportingAgent = async () => {
    return {
      isReliable: true,
      status: 'published',
      summary: 'Q3 Financial report generated successfully.',
      report: { _id: 'rep_1', period: { label: 'Q3 2026' }, companyId }
    };
  };

  // Asynchronous call (default)
  const asyncResult = await handleBusinessEvent('report', {
    dateRange: { label: 'Q3 2026' },
    companyId
  }, { sync: false });

  assert.strictEqual(asyncResult.status, 'queued');
  assert(asyncResult.jobId, 'Should return a valid jobId');
  assert(asyncResult.mode === 'bullmq' || asyncResult.mode === 'fallback', 'Mode should be bullmq or fallback');

  // Synchronous call
  const syncResult = await handleBusinessEvent('report', {
    dateRange: { label: 'Q3 2026' },
    companyId
  }, { sync: true });

  assert.strictEqual(syncResult.success, true);
  assert.strictEqual(syncResult.steps[0].agent, 'reportingAgent');
  assert.strictEqual(syncResult.steps[0].result.isReliable, true);

  console.log('✅ PASS: Both async queuing and sync execution function correctly.\n');

  console.log('=====================================================');
  console.log('ALL 5 CENTRAL ORCHESTRATOR TEST SUITES PASSED (100%) ');
  console.log('=====================================================');
  process.exit(0);
}

runTests().catch(err => {
  console.error('\n❌ Test suite failed:', err);
  process.exit(1);
});
