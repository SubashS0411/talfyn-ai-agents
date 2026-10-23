'use strict';

/**
 * test_expense_agent_mock.js
 *
 * Standalone in-memory integration test suite for Expense Management Agent (Agent 2).
 * Tests multi-policy reasoning, receipt thresholds, rule pre-screening,
 * auto-approvals, policy rejections, ambiguity escalation, and audit logging.
 */

const assert = require('assert');

async function runTests() {
  console.log('=====================================================');
  console.log('STARTING EXPENSE MANAGEMENT AGENT IN-MEMORY TESTS    ');
  console.log('=====================================================\n');

  const Expense  = require('./models/Expense');
  const Policy   = require('./models/Policy');
  const Approval = require('./models/Approval');
  const User     = require('./models/User');
  const AuditLog = require('./models/AuditLog');
  const llmService = require('./services/llmService');
  const { runExpenseAgent } = require('./agents/expenseAgent/index');
  const { policyReasoning } = require('./agents/expenseAgent/policyReasoning');

  const companyId = '507f1f77bcf86cd799439011';

  // Mock User
  User.findOne = async () => ({
    _id: 'user_dept_head',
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

  // Standard Company Policies
  const samplePolicies = [
    {
      _id: 'pol_meals',
      companyId,
      name: 'Meals & Subsistence Policy',
      category: 'Meals',
      content: 'Employees may claim up to ₹1,500 per day for meals during business travel. Alcohol is strictly non-reimbursable.',
      isActive: true
    },
    {
      _id: 'pol_travel',
      companyId,
      name: 'Local Travel Policy',
      category: 'Travel',
      content: 'Daily local transit or taxi claims are capped at ₹2,500 limit. Itemized ride receipts must be attached for claims over ₹1,000.',
      isActive: true
    }
  ];

  Policy.find = async () => samplePolicies;

  // ── TEST 1: Standard Compliant Expense Auto-Approval ────────────────────────
  console.log('--- TEST 1: Standard Compliant Expense Auto-Approval ---');
  createdApprovals = [];
  auditLogs = [];

  const compliantExpense = {
    _id: 'exp_clean_01',
    companyId,
    category: 'Meals',
    amount: 850, // Well within ₹1,500 limit
    date: new Date('2026-10-18'),
    receiptUrl: '/uploads/lunch_receipt.jpg',
    uploadedBy: 'user_emp_1',
    status: 'pending',
    save: async function() { return this; }
  };

  Expense.findById = (id) => ({
    populate: async () => compliantExpense,
    then: (resolve) => resolve(compliantExpense)
  });

  llmService.generate = async () => JSON.stringify({
    decision: 'approve',
    confidence: 0.95,
    violations: [],
    explanation: 'Lunch expense of ₹850 is well within the ₹1,500 daily allowance with valid receipt attached.',
    isAmbiguous: false
  });

  const res1 = await runExpenseAgent('exp_clean_01');
  assert.strictEqual(res1.decision, 'approve');
  assert.strictEqual(compliantExpense.status, 'approved');
  assert.strictEqual(createdApprovals.length, 0);
  console.log(`Decision: ${res1.decision}, Reason: "${res1.reason}"`);
  console.log('✓ TEST 1 PASSED: Compliant expense automatically approved without escalation\n');

  // ── TEST 2: Clear Policy Violation Rejection ────────────────────────────────
  console.log('--- TEST 2: Clear Policy Violation Rejection (Alcohol / Excessive) ---');
  createdApprovals = [];

  const violatingExpense = {
    _id: 'exp_violating_02',
    companyId,
    category: 'Meals',
    amount: 4200, // Exceeds ₹1,500 limit
    date: new Date('2026-10-19'),
    receiptUrl: '/uploads/bar_dinner_receipt.jpg',
    uploadedBy: 'user_emp_2',
    status: 'pending',
    save: async function() { return this; }
  };

  Expense.findById = (id) => ({
    populate: async () => violatingExpense,
    then: (resolve) => resolve(violatingExpense)
  });

  llmService.generate = async () => JSON.stringify({
    decision: 'reject',
    confidence: 0.92,
    violations: ['Claim exceeds ₹1,500 daily meals cap', 'Alcohol charges detected on receipt'],
    explanation: 'Expense ₹4,200 significantly exceeds the ₹1,500 daily meal allowance and includes prohibited bar expenses.',
    isAmbiguous: false
  });

  const res2 = await runExpenseAgent('exp_violating_02');
  assert.strictEqual(res2.decision, 'reject');
  assert.strictEqual(violatingExpense.status, 'rejected');
  assert.strictEqual(violatingExpense.risk_level, 'high');
  assert(res2.violations.length >= 1);
  console.log(`Decision: ${res2.decision}, Violations: ${res2.violations.join(', ')}`);
  console.log('✓ TEST 2 PASSED: Policy violation correctly rejected\n');

  // ── TEST 3: Missing Receipt on High-Value Expense (> ₹5,000) ─────────────────
  console.log('--- TEST 3: Missing Receipt on High-Value Expense (> ₹5,000) ---');
  createdApprovals = [];

  const missingReceiptExpense = {
    _id: 'exp_no_receipt_03',
    companyId,
    category: 'Equipment',
    amount: 7500, // > ₹5,000 threshold
    date: new Date('2026-10-20'),
    receiptUrl: null, // MISSING RECEIPT
    uploadedBy: 'user_emp_3',
    status: 'pending',
    save: async function() { return this; }
  };

  Expense.findById = (id) => ({
    populate: async () => missingReceiptExpense,
    then: (resolve) => resolve(missingReceiptExpense)
  });

  const res3 = await runExpenseAgent('exp_no_receipt_03');
  assert.strictEqual(res3.decision, 'escalated');
  assert.strictEqual(missingReceiptExpense.status, 'escalated');
  assert.strictEqual(createdApprovals.length, 1);
  assert(createdApprovals[0].title.includes('human review required'));
  console.log(`Decision: ${res3.decision}, Reason: "${res3.reason}"`);
  console.log('✓ TEST 3 PASSED: Missing receipt on high-value expense immediately escalated\n');

  // ── TEST 4: Borderline / Ambiguous Claim Escalation ──────────────────────────
  console.log('--- TEST 4: Borderline / Ambiguous Claim Escalated to Human ---');
  createdApprovals = [];

  const borderlineExpense = {
    _id: 'exp_borderline_04',
    companyId,
    category: 'Travel',
    amount: 2450, // Borderline near ₹2,500 cap
    date: new Date('2026-10-20'),
    receiptUrl: '/uploads/taxi_trip.pdf',
    uploadedBy: 'user_emp_4',
    status: 'pending',
    save: async function() { return this; }
  };

  Expense.findById = (id) => ({
    populate: async () => borderlineExpense,
    then: (resolve) => resolve(borderlineExpense)
  });

  llmService.generate = async () => JSON.stringify({
    decision: 'escalate',
    confidence: 0.70,
    violations: ['Borderline within 5% of daily travel cap'],
    explanation: 'Amount ₹2,450 is within 2% of the ₹2,500 maximum cap for local travel; requires manager confirmation of intercity travel.',
    isAmbiguous: true
  });

  const res4 = await runExpenseAgent('exp_borderline_04');
  assert.strictEqual(res4.decision, 'escalated');
  assert.strictEqual(borderlineExpense.status, 'escalated');
  assert.strictEqual(createdApprovals.length, 1);
  console.log(`Decision: ${res4.decision}, Escalation Reason: "${res4.reason}"`);
  console.log('✓ TEST 4 PASSED: Borderline expense flagged and routed to manager review\n');

  // ── TEST 5: High-Value Unconditional Threshold (₹50,000) ────────────────────
  console.log('--- TEST 5: High-Value Threshold Rule Pre-screening (₹50,000+) ---');
  const megaExpense = {
    companyId,
    category: 'Travel',
    amount: 65000, // > ₹50,000 unconditional threshold
    date: new Date(),
    receiptUrl: '/uploads/intl_flight.pdf'
  };

  // Mock LLM failure or fallback
  llmService.generate = async () => { throw new Error('Offline fallback test'); };

  const reasonResult = await policyReasoning(megaExpense);
  assert.strictEqual(reasonResult.decision, 'escalate');
  assert(reasonResult.explanation.includes('50000'));
  console.log(`Decision: ${reasonResult.decision}, Fallback Explanation: "${reasonResult.explanation}"`);
  console.log('✓ TEST 5 PASSED: High-value unconditional threshold correctly triggers escalation\n');

  // ── TEST 6: Audit Trail Logging ─────────────────────────────────────────────
  console.log('--- TEST 6: Audit Trail Verification ---');
  assert(auditLogs.length >= 8);
  const distinctActions = [...new Set(auditLogs.map(l => l.action))];
  console.log(`Captured ${auditLogs.length} audit logs. Actions: ${distinctActions.join(', ')}`);
  assert(distinctActions.includes('LOAD'));
  assert(distinctActions.includes('RECEIPT_CHECK'));
  assert(distinctActions.includes('POLICY_REASON'));
  assert(distinctActions.includes('DECIDE'));
  console.log('✓ TEST 6 PASSED: Comprehensive audit trail preserved\n');

  console.log('=====================================================');
  console.log('ALL 6 EXPENSE AGENT TESTS PASSED SUCCESSFULLY! (6/6) ');
  console.log('=====================================================');
  process.exit(0);
}

runTests().catch(err => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
