'use strict';

/**
 * test_bank_recon_agent_mock.js
 *
 * Standalone in-memory integration test suite for Bank Reconciliation Agent.
 * Tests all matching algorithms, relational graph reasoning, decision trees,
 * escalation rules, and audit logging without requiring a live external database.
 */

const assert = require('assert');

// ─── Step 1: Test matchTransactions directly ─────────────────────────────────
async function testMatchTransactions() {
  console.log('--- Testing matchTransactions logic ---');
  const Invoice = require('./models/Invoice');
  const Payment = require('./models/Payment');
  const Expense = require('./models/Expense');
  const BankTransaction = require('./models/BankTransaction');
  const { matchTransactions } = require('./agents/bankReconAgent/matchTransactions');

  const companyId = '507f1f77bcf86cd799439011';

  // Mock BankTransaction.find
  BankTransaction.find = () => ({ lean: async () => [] });

  // Mock Invoice.find
  Invoice.find = () => ({
    lean: async () => [
      {
        _id: '607f1f77bcf86cd799439012',
        companyId,
        status: 'approved',
        fileName: 'INV-4001.pdf',
        extractedData: { vendor: 'Acme Hardware', amount: 1500, poNumber: 'PO-4001' },
        createdAt: new Date()
      }
    ]
  });

  // Mock Payment.find
  Payment.find = () => ({
    lean: async () => [
      {
        _id: '607f1f77bcf86cd799439013',
        companyId,
        vendor: 'CloudServer Inc',
        amount: 350,
        dueDate: new Date(),
        status: 'due'
      }
    ]
  });

  // Mock Expense.find
  Expense.find = () => ({
    lean: async () => [
      {
        _id: '607f1f77bcf86cd799439014',
        companyId,
        category: 'Travel',
        amount: 85,
        date: new Date(),
        status: 'approved'
      }
    ]
  });

  // Case 1A: Reference Number Match
  const txnRef = {
    _id: '707f1f77bcf86cd799439021',
    companyId,
    description: 'ACH PAYMENT - ACME - PO-4001',
    amount: 1500,
    date: new Date(),
    type: 'debit'
  };
  const res1 = await matchTransactions(txnRef);
  assert.strictEqual(res1.matched, true);
  assert.strictEqual(res1.matchType, 'reference');
  assert.strictEqual(res1.matchedEntityType, 'Invoice');
  console.log('✓ 1A: Reference Number Match passed');

  // Case 1B: Exact Amount + Vendor Match (Payment)
  const txnPay = {
    _id: '707f1f77bcf86cd799439022',
    companyId,
    description: 'DIRECT DEBIT - CLOUDSERVER MONTHLY',
    amount: 350,
    date: new Date(),
    type: 'debit'
  };
  const res2 = await matchTransactions(txnPay);
  assert.strictEqual(res2.matched, true);
  assert.strictEqual(res2.matchType, 'exact');
  assert.strictEqual(res2.matchedEntityType, 'Payment');
  console.log('✓ 1B: Exact Payment Match passed');

  // Case 1C: Expense Reimbursement Match
  const txnExp = {
    _id: '707f1f77bcf86cd799439023',
    companyId,
    description: 'DIRECT DEP REIMB - TRAVEL',
    amount: 85,
    date: new Date(),
    type: 'debit'
  };
  const res3 = await matchTransactions(txnExp);
  assert.strictEqual(res3.matched, true);
  assert.strictEqual(res3.matchType, 'exact');
  assert.strictEqual(res3.matchedEntityType, 'Expense');
  console.log('✓ 1C: Expense Reimbursement Match passed');

  // Case 1D: Unmatched
  const txnUnmatched = {
    _id: '707f1f77bcf86cd799439024',
    companyId,
    description: 'UNKNOWN TRANSACTION',
    amount: 9999,
    date: new Date(),
    type: 'debit'
  };
  const res4 = await matchTransactions(txnUnmatched);
  assert.strictEqual(res4.matched, false);
  console.log('✓ 1D: Non-matching Transaction correctly returns unmatched\n');
}

// ─── Step 2: Test traceRelatedRecords directly ───────────────────────────────
async function testTraceRelatedRecords() {
  console.log('--- Testing traceRelatedRecords logic ---');
  const BankTransaction = require('./models/BankTransaction');
  const Invoice         = require('./models/Invoice');
  const Payment         = require('./models/Payment');
  const { traceRelatedRecords } = require('./agents/bankReconAgent/traceRelatedRecords');

  const companyId = '507f1f77bcf86cd799439011';

  // Case 2A: Split Payment
  Invoice.find = () => ({
    lean: async () => [
      { _id: 'inv1', extractedData: { vendor: 'Alpha Supply', amount: 600 } },
      { _id: 'inv2', extractedData: { vendor: 'Alpha Supply', amount: 900 } }
    ]
  });
  Payment.find = () => ({ lean: async () => [] });
  BankTransaction.find = () => ({ lean: async () => [] });

  const txnSplit = {
    _id: 'txnSplit1',
    companyId,
    description: 'WIRE OUT - ALPHA SUPPLY BATCH',
    amount: 1500, // 600 + 900
    date: new Date(),
    type: 'debit'
  };
  const trace1 = await traceRelatedRecords(txnSplit);
  assert.strictEqual(trace1.explained, true);
  assert.strictEqual(trace1.explanationType, 'split_payment');
  assert.strictEqual(trace1.contradiction, false);
  console.log('✓ 2A: Split Payment detected via sum of candidates');

  // Case 2B: Contradiction Detection (Duplicate settled reference)
  BankTransaction.find = () => ({
    lean: async () => [
      { _id: 'txnPrior', amount: 1500, status: 'matched', description: 'REF#7788' }
    ]
  });

  const txnConflict = {
    _id: 'txnConflict1',
    companyId,
    description: 'WIRE OUT - REF#7788 SECOND ATTEMPT',
    amount: 1500,
    date: new Date(),
    type: 'debit'
  };
  const trace2 = await traceRelatedRecords(txnConflict);
  assert.strictEqual(trace2.contradiction, true);
  console.log('✓ 2B: Contradiction detected when reference was already matched\n');
}

// ─── Step 3: Test runBankReconAgent pipeline ─────────────────────────────────
async function testRunBankReconAgent() {
  console.log('--- Testing runBankReconAgent pipeline ---');
  const BankTransaction = require('./models/BankTransaction');
  const Approval        = require('./models/Approval');
  const User            = require('./models/User');
  const AuditLog        = require('./models/AuditLog');
  const Invoice         = require('./models/Invoice');
  const Payment         = require('./models/Payment');
  const llmService      = require('./services/llmService');
  const { runBankReconAgent } = require('./agents/bankReconAgent/index');

  const companyId = '507f1f77bcf86cd799439011';

  // Ensure no lingering candidates bleed in from earlier steps
  Invoice.find = () => ({ lean: async () => [] });
  Payment.find = () => ({ lean: async () => [] });

  // Mock LLM to return unexplained for materiality tests
  llmService.generateJSON = async () => ({
    explained: false,
    explanationType: 'none',
    explanation: 'No matching records found in knowledge graph or ledger.',
    contradiction: false,
    confidence: 0.3
  });

  // Mock User
  User.findOne = async () => ({ _id: 'user1', name: 'Finance Lead', role: 'Finance Manager' });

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

  // Pipeline Test 3A: High Materiality Unexplained -> Escalate
  let mockDoc3A = {
    _id: 'txn3A',
    companyId,
    amount: 12000, // > 5000 Materiality threshold
    description: 'UNKNOWN OFFSHORE TRANSFER',
    type: 'debit',
    date: new Date(),
    status: 'unmatched',
    save: async function() { return this; }
  };
  BankTransaction.findById = async () => mockDoc3A;
  BankTransaction.find = () => ({ lean: async () => [] });

  const res3A = await runBankReconAgent('txn3A');
  assert.strictEqual(res3A.decision, 'escalate');
  assert.strictEqual(res3A.transaction.status, 'exception');
  assert(createdApprovals.some(a => a.entityId === 'txn3A'));
  console.log('✓ 3A: High Materiality (> ₹5,000) Unexplained transaction escalated to Approval');

  // Pipeline Test 3B: Ordinary Unmatched (<= 5000) -> Unmatched
  createdApprovals = [];
  let mockDoc3B = {
    _id: 'txn3B',
    companyId,
    amount: 120, // <= 5000 Materiality threshold
    description: 'UNKNOWN LOCAL COFFEE EXPENSE',
    type: 'debit',
    date: new Date(),
    status: 'unmatched',
    save: async function() { return this; }
  };
  BankTransaction.findById = async () => mockDoc3B;

  const res3B = await runBankReconAgent('txn3B');
  assert.strictEqual(res3B.decision, 'unmatched');
  assert.strictEqual(res3B.transaction.status, 'unmatched');
  assert.strictEqual(createdApprovals.length, 0);
  console.log('✓ 3B: Low value unexplained transaction marked unmatched without approval escalation');

  // Pipeline Test 3C: Audit Logs Recorded
  assert(auditLogs.length > 0);
  const actions = auditLogs.map(l => l.action);
  console.log(`✓ 3C: Audit trail logged ${auditLogs.length} entries. Actions: ${actions.join(', ')}\n`);
}

async function main() {
  await testMatchTransactions();
  await testTraceRelatedRecords();
  await testRunBankReconAgent();
  console.log('====================================================');
  console.log('ALL IN-MEMORY BANK RECON AGENT TESTS PASSED! (6/6)');
  console.log('====================================================');
  process.exit(0);
}

main().catch(err => {
  console.error('Test failed with error:', err);
  process.exit(1);
});
