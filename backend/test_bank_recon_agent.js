'use strict';

require('dotenv').config({ path: '../.env' });
const mongoose = require('mongoose');

const Company         = require('./models/Company');
const BankTransaction = require('./models/BankTransaction');
const Invoice         = require('./models/Invoice');
const Payment         = require('./models/Payment');
const Approval        = require('./models/Approval');
const AuditLog        = require('./models/AuditLog');
const { runBankReconAgent } = require('./agents/bankReconAgent/index');

const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URL || 'mongodb://localhost:27017/talfynai';

async function runTests() {
  console.log('Connecting to MongoDB at:', mongoUri ? mongoUri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@') : 'undefined');
  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB.\n');

  // Create or retrieve a test company
  let company = await Company.findOne({ name: 'BankReconTestCorp' });
  if (!company) {
    company = await Company.create({
      name: 'BankReconTestCorp',
      companyIdString: 'BANKRECON-TEST-' + Date.now(),
      industry: 'Technology',
      currency: 'USD'
    });
  }
  const companyId = company._id;

  const testIds = [];

  try {
    // ── TEST 1: Tier-1 Reference Match ─────────────────────────────────────────
    console.log('--- TEST 1: Tier-1 Reference Number Match ---');
    const dummyUserId = new mongoose.Types.ObjectId();
    const testInv1 = await Invoice.create({
      uploadedBy: dummyUserId,
      fileUrl: '/uploads/test-9901.pdf',
      companyId,
      status: 'approved',
      fileName: 'INV-TEST-9901.pdf',
      extractedData: {
        vendor: 'Acme Cloud Services',
        amount: 1250,
        poNumber: 'PO-9901'
      }
    });
    testIds.push({ model: Invoice, id: testInv1._id });

    const txn1 = await BankTransaction.create({
      companyId,
      date: new Date(),
      description: 'ACH PAYMENT - ACME CLOUD - REF#PO-9901',
      amount: 1250,
      type: 'debit',
      status: 'unmatched'
    });
    testIds.push({ model: BankTransaction, id: txn1._id });

    const res1 = await runBankReconAgent(txn1._id.toString());
    console.log(`Decision: ${res1.decision}`);
    console.log(`Matched To: ${res1.transaction.matchedTo?.modelType} (${res1.transaction.matchedTo?.entityId})`);
    console.log(`Confidence: ${res1.confidence}`);
    console.log(`Explanation: ${res1.explanation}`);
    if (res1.decision !== 'matched' || res1.transaction.status !== 'matched') {
      throw new Error(`Test 1 Failed: Expected matched, got ${res1.decision}`);
    }
    console.log('✓ TEST 1 PASSED\n');

    // ── TEST 2: Tier-1 Exact Amount + Vendor Match (Payment) ───────────────────
    console.log('--- TEST 2: Exact Amount + Vendor Keyword Match (Payment) ---');
    const testPay1 = await Payment.create({
      companyId,
      vendor: 'Datadog Monitors',
      amount: 450,
      dueDate: new Date(),
      status: 'due'
    });
    testIds.push({ model: Payment, id: testPay1._id });

    const txn2 = await BankTransaction.create({
      companyId,
      date: new Date(),
      description: 'DEBIT - DATADOG - MONTHLY SUB',
      amount: 450,
      type: 'debit',
      status: 'unmatched'
    });
    testIds.push({ model: BankTransaction, id: txn2._id });

    const res2 = await runBankReconAgent(txn2._id.toString());
    console.log(`Decision: ${res2.decision}`);
    console.log(`Matched To: ${res2.transaction.matchedTo?.modelType}`);
    console.log(`Confidence: ${res2.confidence}`);
    console.log(`Explanation: ${res2.explanation}`);
    if (res2.decision !== 'matched' || res2.transaction.matchedTo?.modelType !== 'Payment') {
      throw new Error(`Test 2 Failed: Expected matched to Payment, got ${res2.decision}`);
    }
    console.log('✓ TEST 2 PASSED\n');

    // ── TEST 3: Relational Graph Trace: Split Payment ─────────────────────────
    console.log('--- TEST 3: Relational Trace: Split Payment ---');
    const testInvSplitA = await Invoice.create({
      uploadedBy: dummyUserId,
      fileName: 'test-split-a.pdf',
      fileUrl: '/uploads/test-split-a.pdf',
      companyId,
      status: 'approved',
      extractedData: { vendor: 'Global Logistics', amount: 800 }
    });
    const testInvSplitB = await Invoice.create({
      uploadedBy: dummyUserId,
      fileName: 'test-split-b.pdf',
      fileUrl: '/uploads/test-split-b.pdf',
      companyId,
      status: 'approved',
      extractedData: { vendor: 'Global Logistics', amount: 1200 }
    });
    testIds.push({ model: Invoice, id: testInvSplitA._id });
    testIds.push({ model: Invoice, id: testInvSplitB._id });

    // Bank transaction pays both: 800 + 1200 = 2000
    const txn3 = await BankTransaction.create({
      companyId,
      date: new Date(),
      description: 'WIRE OUT - GLOBAL LOGISTICS BATCH',
      amount: 2000,
      type: 'debit',
      status: 'unmatched'
    });
    testIds.push({ model: BankTransaction, id: txn3._id });

    const res3 = await runBankReconAgent(txn3._id.toString());
    console.log(`Decision: ${res3.decision}`);
    console.log(`Status: ${res3.transaction.status}`);
    console.log(`Explanation: ${res3.explanation}`);
    if (res3.decision !== 'explained-unmatched' || res3.transaction.status !== 'needs_review') {
      throw new Error(`Test 3 Failed: Expected explained-unmatched, got ${res3.decision}`);
    }
    console.log('✓ TEST 3 PASSED\n');

    // ── TEST 4: Contradiction Detection Escalation ────────────────────────────
    console.log('--- TEST 4: Contradiction Escalation ---');
    // Pre-existing matched transaction with the same reference
    const oldMatchedTxn = await BankTransaction.create({
      companyId,
      date: new Date(Date.now() - 86400000 * 5),
      description: 'ACH SETTLEMENT - REF#DUPLICATE-777',
      amount: 1500,
      type: 'debit',
      status: 'matched'
    });
    testIds.push({ model: BankTransaction, id: oldMatchedTxn._id });

    // New transaction attempting to claim the same reference
    const conflictingTxn = await BankTransaction.create({
      companyId,
      date: new Date(),
      description: 'WIRE OUT - REF#DUPLICATE-777 SECOND CLAIM',
      amount: 1500,
      type: 'debit',
      status: 'unmatched'
    });
    testIds.push({ model: BankTransaction, id: conflictingTxn._id });

    const res4 = await runBankReconAgent(conflictingTxn._id.toString());
    console.log(`Decision: ${res4.decision}`);
    console.log(`Status: ${res4.transaction.status}`);
    console.log(`Explanation: ${res4.explanation}`);
    const approval4 = await Approval.findOne({ entityId: conflictingTxn._id });
    console.log(`Approval Record Created: ${approval4 ? approval4.title : 'None'}`);
    if (res4.decision !== 'escalate' || res4.transaction.status !== 'exception' || !approval4) {
      throw new Error(`Test 4 Failed: Expected escalate with Approval, got ${res4.decision}`);
    }
    testIds.push({ model: Approval, id: approval4._id });
    console.log('✓ TEST 4 PASSED\n');

    // ── TEST 5: High Materiality Threshold Escalation (> 5,000) ───────────────
    console.log('--- TEST 5: High Materiality Unexplained Escalation ---');
    const largeUnmatchedTxn = await BankTransaction.create({
      companyId,
      date: new Date(),
      description: 'UNIDENTIFIED WIRE TRANSFER - UNKNOWN ENTITY',
      amount: 18500,
      type: 'debit',
      status: 'unmatched'
    });
    testIds.push({ model: BankTransaction, id: largeUnmatchedTxn._id });

    const res5 = await runBankReconAgent(largeUnmatchedTxn._id.toString());
    console.log(`Decision: ${res5.decision}`);
    console.log(`Status: ${res5.transaction.status}`);
    console.log(`Explanation: ${res5.explanation}`);
    const approval5 = await Approval.findOne({ entityId: largeUnmatchedTxn._id });
    console.log(`Approval Record Created: ${approval5 ? approval5.title : 'None'}`);
    if (res5.decision !== 'escalate' || res5.transaction.status !== 'exception' || !approval5) {
      throw new Error(`Test 5 Failed: Expected escalate for high materiality, got ${res5.decision}`);
    }
    testIds.push({ model: Approval, id: approval5._id });
    console.log('✓ TEST 5 PASSED\n');

    // ── TEST 6: Audit Log Verification ────────────────────────────────────────
    console.log('--- TEST 6: Audit Trail Logging Verification ---');
    const auditLogs = await AuditLog.find({
      agent: 'bankReconAgent',
      companyId
    }).sort({ createdAt: -1 });
    console.log(`Total Audit Log entries created for company: ${auditLogs.length}`);
    const actions = [...new Set(auditLogs.map(l => l.action))];
    console.log(`Recorded Actions: ${actions.join(', ')}`);
    if (auditLogs.length < 5) {
      throw new Error(`Test 6 Failed: Expected >= 5 audit logs, found ${auditLogs.length}`);
    }
    console.log('✓ TEST 6 PASSED\n');

    console.log('====================================');
    console.log('ALL 6 TESTS COMPLETED SUCCESSFULLY! ');
    console.log('====================================');

  } finally {
    // Clean up test records
    console.log('Cleaning up test documents...');
    for (const item of testIds) {
      await item.model.findByIdAndDelete(item.id).catch(() => null);
    }
    await AuditLog.deleteMany({ agent: 'bankReconAgent', companyId }).catch(() => null);
    await mongoose.disconnect();
    console.log('MongoDB connection closed.');
  }
}

runTests().catch(err => {
  console.error('Test Suite Failed:', err);
  process.exit(1);
});
