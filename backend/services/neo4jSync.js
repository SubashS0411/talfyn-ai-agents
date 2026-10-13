'use strict';

/**
 * services/neo4jSync.js
 *
 * One-way sync from MongoDB → Neo4j.
 * Upserts entity nodes and creates typed relationships after each record is
 * written to MongoDB, so the graph is always a near-real-time mirror of the
 * ledger — ready for agent traversal.
 *
 * Usage (call at the end of any create/update route):
 *
 *   const { syncInvoice, syncPayment, syncBankTransaction } = require('../services/neo4jSync');
 *   await syncInvoice(invoice);
 *   await syncPayment(payment);
 *   await syncBankTransaction(txn);
 *
 * All functions are fire-and-forget safe — they catch their own errors so a
 * Neo4j outage never breaks the main API flow.
 *
 * Relationship types used:
 *   SAME_VENDOR       — Invoice/Payment/BankTransaction nodes sharing the same vendor name
 *   REFERENCES        — Payment → Invoice (invoiceId FK)
 *   SIMILAR_AMOUNT    — BankTransaction → Invoice/Payment with amount within 5%
 *   BANK_MATCHES      — BankTransaction → Invoice/Payment when matched by the recon agent
 */

const { runWrite, runRead } = require('./neo4jService');

// Amount similarity tolerance (±5%)
const AMOUNT_SIMILARITY_PCT = 0.05;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function safe(fn, label) {
  return fn().catch(err =>
    console.warn(`[neo4jSync] ${label} failed (non-fatal):`, err.message)
  );
}

/**
 * Create SAME_VENDOR edges between a newly upserted node and existing nodes
 * that share the same vendor name within the same company.
 */
async function linkSameVendor(mongoId, vendor, companyId) {
  if (!vendor) return;
  const cypher = `
    MATCH (a { mongoId: $mongoId })
    MATCH (b)
    WHERE b.mongoId <> $mongoId
      AND b.companyId = $companyId
      AND toLower(b.vendor) = toLower($vendor)
    MERGE (a)-[:SAME_VENDOR]-(b)
  `;
  await runWrite(cypher, { mongoId, vendor, companyId });
}

/**
 * Create SIMILAR_AMOUNT edges between a newly upserted node and existing
 * nodes whose amount falls within ±AMOUNT_SIMILARITY_PCT of this node's amount.
 */
async function linkSimilarAmount(mongoId, amount, companyId) {
  if (!amount || amount <= 0) return;
  const low  = amount * (1 - AMOUNT_SIMILARITY_PCT);
  const high = amount * (1 + AMOUNT_SIMILARITY_PCT);
  const cypher = `
    MATCH (a { mongoId: $mongoId })
    MATCH (b)
    WHERE b.mongoId <> $mongoId
      AND b.companyId = $companyId
      AND toFloat(b.amount) >= $low
      AND toFloat(b.amount) <= $high
    MERGE (a)-[:SIMILAR_AMOUNT]-(b)
  `;
  await runWrite(cypher, { mongoId, amount, companyId, low, high });
}

// ─── Public sync functions ────────────────────────────────────────────────────

/**
 * Upsert an Invoice node and link it to related nodes.
 * @param {Object} invoice - Mongoose Invoice document
 */
async function syncInvoice(invoice) {
  const mongoId   = invoice._id.toString();
  const companyId = invoice.companyId?.toString();
  const vendor    = invoice.extractedData?.vendor || null;
  const amount    = invoice.extractedData?.amount || null;

  await safe(async () => {
    // Upsert node
    await runWrite(`
      MERGE (n:Invoice { mongoId: $mongoId })
      SET n.companyId  = $companyId,
          n.vendor     = $vendor,
          n.amount     = $amount,
          n.status     = $status,
          n.fileName   = $fileName,
          n.updatedAt  = timestamp()
    `, { mongoId, companyId, vendor, amount: amount || 0, status: invoice.status, fileName: invoice.fileName });

    // Link relationships
    await linkSameVendor(mongoId, vendor, companyId);
    await linkSimilarAmount(mongoId, amount, companyId);
  }, `syncInvoice(${mongoId})`);
}

/**
 * Upsert a Payment node and link it to its Invoice via REFERENCES.
 * @param {Object} payment - Mongoose Payment document
 */
async function syncPayment(payment) {
  const mongoId   = payment._id.toString();
  const companyId = payment.companyId?.toString();
  const vendor    = payment.vendor || null;
  const amount    = payment.amount || null;

  await safe(async () => {
    // Upsert node
    await runWrite(`
      MERGE (n:Payment { mongoId: $mongoId })
      SET n.companyId  = $companyId,
          n.vendor     = $vendor,
          n.amount     = $amount,
          n.status     = $status,
          n.updatedAt  = timestamp()
    `, { mongoId, companyId, vendor, amount: amount || 0, status: payment.status });

    // REFERENCES → Invoice
    if (payment.invoiceId) {
      const invId = payment.invoiceId.toString();
      await runWrite(`
        MATCH (p:Payment  { mongoId: $payId })
        MATCH (i:Invoice  { mongoId: $invId })
        MERGE (p)-[:REFERENCES]->(i)
      `, { payId: mongoId, invId });
    }

    await linkSameVendor(mongoId, vendor, companyId);
    await linkSimilarAmount(mongoId, amount, companyId);
  }, `syncPayment(${mongoId})`);
}

/**
 * Upsert a BankTransaction node and link it to related nodes.
 * @param {Object} txn - Mongoose BankTransaction document
 */
async function syncBankTransaction(txn) {
  const mongoId   = txn._id.toString();
  const companyId = txn.companyId?.toString();
  const amount    = txn.amount || null;

  // Extract a vendor-like string from description (first segment before dash/number)
  const vendorHint = (txn.description || '').split(/[-–\d]/)[0].trim().toLowerCase() || null;

  await safe(async () => {
    // Upsert node
    await runWrite(`
      MERGE (n:BankTransaction { mongoId: $mongoId })
      SET n.companyId   = $companyId,
          n.amount      = $amount,
          n.type        = $type,
          n.status      = $status,
          n.description = $description,
          n.vendor      = $vendorHint,
          n.updatedAt   = timestamp()
    `, { mongoId, companyId, amount: amount || 0, type: txn.type, status: txn.status, description: txn.description, vendorHint });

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

    await linkSameVendor(mongoId, vendorHint, companyId);
    await linkSimilarAmount(mongoId, amount, companyId);
  }, `syncBankTransaction(${mongoId})`);
}

/**
 * Write a BANK_MATCHES edge after the recon agent confirms a match.
 *
 * @param {string} txnMongoId     - BankTransaction._id string
 * @param {string} targetMongoId  - Invoice/Payment._id string
 * @param {string} targetLabel    - 'Invoice' | 'Payment'
 */
async function markBankMatch(txnMongoId, targetMongoId, targetLabel = 'Invoice') {
  await safe(async () => {
    await runWrite(`
      MATCH (t:BankTransaction { mongoId: $txnId })
      MATCH (e:${targetLabel}  { mongoId: $targetId })
      MERGE (t)-[:BANK_MATCHES]->(e)
    `, { txnId: txnMongoId, targetId: targetMongoId });
  }, `markBankMatch(${txnMongoId} → ${targetMongoId})`);
}

module.exports = { syncInvoice, syncPayment, syncBankTransaction, markBankMatch };
