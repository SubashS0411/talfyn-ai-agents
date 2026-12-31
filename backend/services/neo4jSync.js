'use strict';

/**
 * services/neo4jSync.js
 *
 * One-way sync from MongoDB → Neo4j.
 * Upserts entity nodes and creates typed relationships after records are
 * written to MongoDB, keeping the graph a real-time mirror of the financial ledger.
 *
 * Relationship types used:
 *   SAME_VENDOR       — Nodes sharing the same vendor name within a company
 *   REFERENCES        — Payment → Invoice (invoiceId FK)
 *   SIMILAR_AMOUNT    — Nodes with amount within ±5% of each other
 *   BANK_MATCHES      — BankTransaction → Invoice/Payment confirmed by Recon Agent
 *
 * All functions are non-blocking and safe: failures are caught and logged
 * without interrupting the HTTP transaction lifecycle.
 */

const { runWrite, initSchema, isHealthy } = require('./neo4jService');

// Amount similarity tolerance (±5%)
const AMOUNT_SIMILARITY_PCT = 0.05;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function safe(fn, label) {
  return fn().catch(err =>
    console.warn(`[neo4jSync] ${label} failed (non-fatal):`, err.message)
  );
}

/**
 * Create SAME_VENDOR directed edges between a newly upserted node and existing
 * nodes that share the same vendor name within the same company.
 */
async function linkSameVendor(mongoId, vendor, companyId, sourceLabel = 'Invoice') {
  if (!vendor || !companyId) return;
  const cleanVendor = String(vendor).trim();
  if (cleanVendor.length < 2) return;

  const cypher = `
    MATCH (a:${sourceLabel} { mongoId: $mongoId })
    MATCH (b)
    WHERE (b:Invoice OR b:Payment OR b:BankTransaction OR b:Expense)
      AND b.mongoId <> $mongoId
      AND b.companyId = $companyId
      AND toLower(coalesce(b.vendor, '')) = toLower($vendor)
    WITH a, b LIMIT 25
    MERGE (a)-[:SAME_VENDOR]->(b)
  `;
  await runWrite(cypher, { mongoId, vendor: cleanVendor, companyId });
}

/**
 * Create SIMILAR_AMOUNT edges between a newly upserted node and existing
 * nodes whose amount falls within ±AMOUNT_SIMILARITY_PCT.
 */
async function linkSimilarAmount(mongoId, amount, companyId, sourceLabel = 'Invoice') {
  const numAmount = Number(amount);
  if (!numAmount || numAmount <= 0 || !companyId) return;

  const low  = numAmount * (1 - AMOUNT_SIMILARITY_PCT);
  const high = numAmount * (1 + AMOUNT_SIMILARITY_PCT);

  const cypher = `
    MATCH (a:${sourceLabel} { mongoId: $mongoId })
    MATCH (b)
    WHERE (b:Invoice OR b:Payment OR b:BankTransaction OR b:Expense)
      AND b.mongoId <> $mongoId
      AND b.companyId = $companyId
      AND b.amount >= $low
      AND b.amount <= $high
    WITH a, b LIMIT 25
    MERGE (a)-[:SIMILAR_AMOUNT]->(b)
  `;
  await runWrite(cypher, { mongoId, companyId, low, high });
}

// ─── Public Sync Functions ────────────────────────────────────────────────────

/**
 * Upsert an Invoice node and link it to related graph nodes.
 * @param {Object} invoice - Mongoose Invoice document
 */
async function syncInvoice(invoice) {
  if (!invoice || !invoice._id) return;
  const mongoId   = invoice._id.toString();
  const companyId = invoice.companyId ? invoice.companyId.toString() : '';
  const vendor    = invoice.extractedData?.vendor || null;
  const amount    = Number(invoice.extractedData?.amount) || 0;

  await safe(async () => {
    await runWrite(`
      MERGE (n:Invoice { mongoId: $mongoId })
      SET n.companyId  = $companyId,
          n.vendor     = $vendor,
          n.amount     = toFloat($amount),
          n.status     = $status,
          n.fileName   = $fileName,
          n.updatedAt  = timestamp()
    `, {
      mongoId,
      companyId,
      vendor,
      amount,
      status: invoice.status || 'pending',
      fileName: invoice.fileName || ''
    });

    if (vendor) {
      await linkSameVendor(mongoId, vendor, companyId, 'Invoice');
    }
    if (amount > 0) {
      await linkSimilarAmount(mongoId, amount, companyId, 'Invoice');
    }
  }, `syncInvoice(${mongoId})`);
}

/**
 * Upsert a Payment node and link it to its Invoice via REFERENCES.
 * @param {Object} payment - Mongoose Payment document
 */
async function syncPayment(payment) {
  if (!payment || !payment._id) return;
  const mongoId   = payment._id.toString();
  const companyId = payment.companyId ? payment.companyId.toString() : '';
  const vendor    = payment.vendor || null;
  const amount    = Number(payment.amount) || 0;

  await safe(async () => {
    await runWrite(`
      MERGE (n:Payment { mongoId: $mongoId })
      SET n.companyId  = $companyId,
          n.vendor     = $vendor,
          n.amount     = toFloat($amount),
          n.status     = $status,
          n.updatedAt  = timestamp()
    `, {
      mongoId,
      companyId,
      vendor,
      amount,
      status: payment.status || 'upcoming'
    });

    // Link REFERENCES -> Invoice
    if (payment.invoiceId) {
      const invId = payment.invoiceId.toString();
      await runWrite(`
        MATCH (p:Payment { mongoId: $payId })
        MATCH (i:Invoice { mongoId: $invId })
        MERGE (p)-[:REFERENCES]->(i)
      `, { payId: mongoId, invId });
    }

    if (vendor) {
      await linkSameVendor(mongoId, vendor, companyId, 'Payment');
    }
    if (amount > 0) {
      await linkSimilarAmount(mongoId, amount, companyId, 'Payment');
    }
  }, `syncPayment(${mongoId})`);
}

/**
 * Upsert a BankTransaction node and link it to related nodes.
 * @param {Object} txn - Mongoose BankTransaction document
 */
async function syncBankTransaction(txn) {
  if (!txn || !txn._id) return;
  const mongoId   = txn._id.toString();
  const companyId = txn.companyId ? txn.companyId.toString() : '';
  const amount    = Number(txn.amount) || 0;

  // Extract a vendor-like string from description
  const vendorHint = (txn.description || '').split(/[-–\d]/)[0].trim().toLowerCase() || null;

  await safe(async () => {
    await runWrite(`
      MERGE (n:BankTransaction { mongoId: $mongoId })
      SET n.companyId   = $companyId,
          n.amount      = toFloat($amount),
          n.type        = $type,
          n.status      = $status,
          n.description = $description,
          n.vendor      = $vendorHint,
          n.updatedAt   = timestamp()
    `, {
      mongoId,
      companyId,
      amount,
      type: txn.type || 'debit',
      status: txn.status || 'unmatched',
      description: txn.description || '',
      vendorHint
    });

    // If already matched in Mongo, create BANK_MATCHES edge
    if (txn.matchedTo?.entityId) {
      const targetId = txn.matchedTo.entityId.toString();
      const label    = txn.matchedTo.modelType || 'Invoice';
      await runWrite(`
        MATCH (t:BankTransaction { mongoId: $txnId })
        MATCH (e:${label}        { mongoId: $targetId })
        MERGE (t)-[:BANK_MATCHES]->(e)
      `, { txnId: mongoId, targetId });
    }

    if (vendorHint) {
      await linkSameVendor(mongoId, vendorHint, companyId, 'BankTransaction');
    }
    if (amount > 0) {
      await linkSimilarAmount(mongoId, amount, companyId, 'BankTransaction');
    }
  }, `syncBankTransaction(${mongoId})`);
}

/**
 * Upsert an Expense node.
 * @param {Object} expense - Mongoose Expense document
 */
async function syncExpense(expense) {
  if (!expense || !expense._id) return;
  const mongoId   = expense._id.toString();
  const companyId = expense.companyId ? expense.companyId.toString() : '';
  const amount    = Number(expense.amount) || 0;

  await safe(async () => {
    await runWrite(`
      MERGE (n:Expense { mongoId: $mongoId })
      SET n.companyId  = $companyId,
          n.category   = $category,
          n.amount     = toFloat($amount),
          n.status     = $status,
          n.risk_level = $riskLevel,
          n.updatedAt  = timestamp()
    `, {
      mongoId,
      companyId,
      category: expense.category || 'General',
      amount,
      status: expense.status || 'pending',
      riskLevel: expense.risk_level || 'low'
    });

    if (amount > 0) {
      await linkSimilarAmount(mongoId, amount, companyId, 'Expense');
    }
  }, `syncExpense(${mongoId})`);
}

/**
 * Write a BANK_MATCHES edge after the recon agent confirms a match.
 */
async function markBankMatch(txnMongoId, targetMongoId, targetLabel = 'Invoice') {
  if (!txnMongoId || !targetMongoId) return;
  const safeLabel = ['Invoice', 'Payment'].includes(targetLabel) ? targetLabel : 'Invoice';
  await safe(async () => {
    await runWrite(`
      MATCH (t:BankTransaction { mongoId: $txnId })
      MATCH (e:${safeLabel}    { mongoId: $targetId })
      MERGE (t)-[:BANK_MATCHES]->(e)
    `, { txnId: String(txnMongoId), targetId: String(targetMongoId) });
  }, `markBankMatch(${txnMongoId} → ${targetMongoId})`);
}

/**
 * Delete a node from Neo4j when deleted in MongoDB.
 */
async function deleteNode(mongoId) {
  if (!mongoId) return;
  await safe(async () => {
    await runWrite(`
      MATCH (n { mongoId: $mongoId })
      DETACH DELETE n
    `, { mongoId: String(mongoId) });
  }, `deleteNode(${mongoId})`);
}

/**
 * Backfill all existing MongoDB records to Neo4j.
 * Automatically runs schema constraints first.
 * @returns {Promise<Object>} Counts of synced documents
 */
async function syncAllToNeo4j() {
  const healthy = await isHealthy();
  if (!healthy) {
    console.warn('[neo4jSync] Cannot sync: Neo4j is offline.');
    return { success: false, reason: 'offline' };
  }

  // Ensure indexes & constraints exist
  await initSchema();

  const Invoice         = require('../models/Invoice');
  const Payment         = require('../models/Payment');
  const BankTransaction = require('../models/BankTransaction');
  const Expense         = require('../models/Expense');

  const [invoices, payments, bankTxns, expenses] = await Promise.all([
    Invoice.find({}).lean(),
    Payment.find({}).lean(),
    BankTransaction.find({}).lean(),
    Expense.find({}).lean()
  ]);

  let countInvoices = 0;
  let countPayments = 0;
  let countBankTxns = 0;
  let countExpenses = 0;

  for (const inv of invoices) {
    await syncInvoice(inv);
    countInvoices++;
  }

  for (const pay of payments) {
    await syncPayment(pay);
    countPayments++;
  }

  for (const txn of bankTxns) {
    await syncBankTransaction(txn);
    countBankTxns++;
  }

  for (const exp of expenses) {
    await syncExpense(exp);
    countExpenses++;
  }

  return {
    success: true,
    synced: {
      invoices: countInvoices,
      payments: countPayments,
      bankTransactions: countBankTxns,
      expenses: countExpenses,
      total: countInvoices + countPayments + countBankTxns + countExpenses
    }
  };
}

module.exports = {
  syncInvoice,
  syncPayment,
  syncBankTransaction,
  syncExpense,
  markBankMatch,
  deleteNode,
  syncAllToNeo4j,
  initNeo4j: async () => {
    if (await isHealthy()) {
      await initSchema();
    }
  }
};
