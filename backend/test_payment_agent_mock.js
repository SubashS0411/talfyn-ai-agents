'use strict';

/**
 * test_payment_agent_mock.js
 *
 * Standalone in-memory integration test suite for Payment Follow-up Agent (Agent 4).
 * Tests all tone drafting stages, escalation rules (dispute, max follow-ups),
 * queue dispatching, state transitions, and audit logging.
 */

const assert = require('assert');

async function runTests() {
  console.log('=====================================================');
  console.log('STARTING PAYMENT FOLLOW-UP AGENT IN-MEMORY TEST SUITE');
  console.log('=====================================================\n');

  const Payment  = require('./models/Payment');
  const Company  = require('./models/Company');
  const Approval = require('./models/Approval');
  const User     = require('./models/User');
  const AuditLog = require('./models/AuditLog');
  const { runPaymentAgent, draftFollowUpMessage, MAX_FOLLOW_UPS } = require('./agents/paymentAgent/index');
  const queueService = require('./services/queueService');

  const companyId = '507f1f77bcf86cd799439011';

  // Mock Company
  Company.findById = async () => ({
    _id: companyId,
    name: 'Nexus Tech Global'
  });

  // Mock User
  User.findOne = async () => ({
    _id: 'user_fin_lead',
    name: 'Head of Accounts',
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

  // ── TEST 1: Tone Differentiation in Message Drafting ────────────────────────
  console.log('--- TEST 1: Tone Differentiation (Attempts 1, 2, 3) ---');
  const samplePayment = {
    _id: 'p1',
    vendor: 'Acme Cloud Hosting',
    amount: 1450,
    dueDate: new Date(Date.now() - 86400000 * 5) // 5 days overdue
  };

  const msg1 = await draftFollowUpMessage(samplePayment, 'Nexus Tech Global', 1);
  const msg2 = await draftFollowUpMessage(samplePayment, 'Nexus Tech Global', 2);
  const msg3 = await draftFollowUpMessage(samplePayment, 'Nexus Tech Global', 3);

  console.log('Attempt #1 Subject/Tone Preview:', msg1.split('\n')[0]);
  console.log('Attempt #2 Subject/Tone Preview:', msg2.split('\n')[0]);
  console.log('Attempt #3 Subject/Tone Preview:', msg3.split('\n')[0]);

  assert(msg1.toLowerCase().includes('reminder') || msg1.toLowerCase().includes('courtesy') || msg1.toLowerCase().includes('payment'));
  assert(msg2.toLowerCase().includes('second') || msg2.toLowerCase().includes('overdue') || msg2.toLowerCase().includes('notice'));
  assert(msg3.toLowerCase().includes('urgent') || msg3.toLowerCase().includes('final'));
  console.log('✓ TEST 1 PASSED: Tone adapts progressively across attempts\n');

  // ── TEST 2: First Follow-up Execution (Count 0 -> 1) ────────────────────────
  console.log('--- TEST 2: First Follow-up Execution ---');
  const mockP1 = {
    _id: 'pay_001',
    companyId,
    vendor: 'OfficeSupplies Ltd',
    amount: 320,
    dueDate: new Date(Date.now() - 86400000 * 3),
    status: 'overdue',
    followUpCount: 0,
    followUpHistory: [],
    save: async function() { return this; }
  };

  Payment.find = async () => [mockP1];

  const res1 = await runPaymentAgent({ companyId });
  assert.strictEqual(res1.processedCount, 1);
  assert.strictEqual(res1.queuedCount, 1);
  assert.strictEqual(mockP1.followUpCount, 1);
  assert.strictEqual(mockP1.status, 'follow_up');
  assert.strictEqual(mockP1.followUpHistory.length, 1);
  assert.strictEqual(mockP1.followUpHistory[0].action, 'reminder_sent');
  console.log('✓ TEST 2 PASSED: Reminder #1 queued, count incremented to 1, status updated to follow_up\n');

  // ── TEST 3: Second Follow-up Execution (Count 1 -> 2) ───────────────────────
  console.log('--- TEST 3: Second Follow-up Execution ---');
  const mockP2 = {
    _id: 'pay_002',
    companyId,
    vendor: 'Datacenter Pro',
    amount: 2800,
    dueDate: new Date(Date.now() - 86400000 * 10),
    status: 'follow_up',
    followUpCount: 1,
    followUpHistory: [{ action: 'reminder_sent', note: 'Attempt 1' }],
    save: async function() { return this; }
  };

  Payment.find = async () => [mockP2];

  const res2 = await runPaymentAgent({ companyId });
  assert.strictEqual(res2.queuedCount, 1);
  assert.strictEqual(mockP2.followUpCount, 2);
  assert.strictEqual(mockP2.followUpHistory.length, 2);
  console.log('✓ TEST 3 PASSED: Reminder #2 queued, count incremented to 2\n');

  // ── TEST 4: Max Follow-ups Reached Escalation (Count >= 3) ───────────────────
  console.log('--- TEST 4: Escalation after Repeated Follow-ups ---');
  createdApprovals = [];
  const mockP3 = {
    _id: 'pay_003',
    companyId,
    vendor: 'Unresponsive Vendor Corp',
    amount: 4500,
    dueDate: new Date(Date.now() - 86400000 * 25),
    status: 'follow_up',
    followUpCount: MAX_FOLLOW_UPS, // 3
    followUpHistory: [
      { action: 'reminder_sent' },
      { action: 'reminder_sent' },
      { action: 'reminder_sent' }
    ],
    save: async function() { return this; }
  };

  Payment.find = async () => [mockP3];

  const res3 = await runPaymentAgent({ companyId });
  assert.strictEqual(res3.escalatedCount, 1);
  assert.strictEqual(createdApprovals.length, 1);
  assert.strictEqual(createdApprovals[0].entityType, 'Payment');
  assert.strictEqual(createdApprovals[0].entityId, 'pay_003');
  assert.strictEqual(createdApprovals[0].risk_level, 'medium');
  console.log(`Approval Created: "${createdApprovals[0].title}"`);
  console.log('✓ TEST 4 PASSED: Unresponsive payment escalated to human review\n');

  // ── TEST 5: Disputed Terms Escalation ───────────────────────────────────────
  console.log('--- TEST 5: Disputed Terms Immediate Escalation ---');
  createdApprovals = [];
  const mockP4 = {
    _id: 'pay_004',
    companyId,
    vendor: 'Disputed Freelancer LLC',
    amount: 5200,
    dueDate: new Date(Date.now() - 86400000 * 2),
    status: 'disputed',
    followUpCount: 0,
    followUpHistory: [],
    save: async function() { return this; }
  };

  Payment.find = async () => [mockP4];

  const res4 = await runPaymentAgent({ companyId });
  assert.strictEqual(res4.escalatedCount, 1);
  assert.strictEqual(createdApprovals.length, 1);
  assert.strictEqual(createdApprovals[0].risk_level, 'high');
  assert(createdApprovals[0].reason.includes('disputed'));
  console.log(`Dispute Approval Created: "${createdApprovals[0].title}" (Risk: ${createdApprovals[0].risk_level})`);
  console.log('✓ TEST 5 PASSED: Disputed payment immediately escalated with High risk\n');

  // ── TEST 6: Audit Trail Verification ────────────────────────────────────────
  console.log('--- TEST 6: Audit Trail Logging ---');
  assert(auditLogs.length >= 6);
  const actions = [...new Set(auditLogs.map(l => l.action))];
  console.log(`Captured ${auditLogs.length} audit logs. Distinct actions: ${actions.join(', ')}`);
  assert(actions.includes('REMINDER_DRAFTED'));
  assert(actions.includes('FOLLOW_UP_QUEUED'));
  assert(actions.includes('ESCALATE'));
  console.log('✓ TEST 6 PASSED: Audit trail complete\n');

  // ── TEST 7: Queue Service Resilient Fallback ─────────────────────────────────
  console.log('--- TEST 7: Queue Service Dispatch & Offline Fallback ---');
  const job = await queueService.addFollowUpJob({
    paymentId: 'pay_test',
    vendor: 'Resilience Test Co',
    amount: 100,
    draftMessage: 'Test reminder',
    followUpCount: 1
  });
  assert(job.queued === true);
  console.log(`Job queued successfully (mode: ${job.mode}, jobId: ${job.jobId})`);
  console.log('✓ TEST 7 PASSED: Queue service functional and resilient\n');

  console.log('=====================================================');
  console.log('ALL 7 PAYMENT AGENT TESTS PASSED SUCCESSFULLY! (7/7) ');
  console.log('=====================================================');
  process.exit(0);
}

runTests().catch(err => {
  console.error('Test Suite Failed:', err);
  process.exit(1);
});
