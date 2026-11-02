'use strict';

/**
 * matchTransactions.js
 *
 * Tier-1 matching: attempts to reconcile a BankTransaction against internal
 * ledger records (Invoices and Payments) using deterministic rules before
 * reaching for Neo4j or the LLM.
 *
 * Matching strategy (priority order):
 *   1. Reference number match — description contains a known invoice PO/file ref
 *   2. Exact amount + vendor keyword match
 *   3. Fuzzy amount match (within AMOUNT_TOLERANCE_PCT) + date proximity
 *
 * Returns:
 * {
 *   matched:        boolean,
 *   matchType:      'reference' | 'exact' | 'fuzzy' | null,
 *   matchedEntityId: string | null,    // MongoDB ObjectId string
 *   matchedEntityType: 'Invoice' | 'Payment' | null,
 *   confidence:     number,            // 0–1
 *   explanation:    string
 * }
 */

const Invoice = require('../../models/Invoice');
const Payment = require('../../models/Payment');
const Expense = require('../../models/Expense');

// Amount tolerance for fuzzy matching (±3%)
const AMOUNT_TOLERANCE_PCT = 0.03;
// Date proximity window for fuzzy matching (±7 days)
const DATE_PROXIMITY_DAYS  = 7;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function dayDiff(dateA, dateB) {
  return Math.abs((new Date(dateA) - new Date(dateB)) / (1000 * 60 * 60 * 24));
}

function amountClose(a, b) {
  if (!a || !b || b === 0) return false;
  return Math.abs(a - b) / b <= AMOUNT_TOLERANCE_PCT;
}

/**
 * Check if the transaction description contains a keyword extracted from
 * the ledger entity (vendor name / file name / PO number).
 */
function descriptionHitsKeyword(description, keywords) {
  const lower = description.toLowerCase();
  return keywords.some(kw => kw && lower.includes(kw.toLowerCase().slice(0, 6)));
}

// ─── Main function ────────────────────────────────────────────────────────────

/**
 * @param {Object} txn       - Mongoose BankTransaction document
 * @returns {Promise<Object>}
 */
async function matchTransactions(txn) {
  const companyId = txn.companyId;

  // ── 1. Load candidate invoices (approved, same company) ────────────────────
  const invoices = await Invoice.find({
    companyId,
    status: { $in: ['approved', 'needs_review'] }
  }).lean();

  // ── 2. Load candidate payments (upcoming/due/overdue, same company) ─────────
  const payments = await Payment.find({
    companyId,
    status: { $in: ['upcoming', 'due', 'overdue'] }
  }).lean();

  // ── 3. Load candidate expenses (approved/needs_review, same company) ────────
  const expenses = await Expense.find({
    companyId,
    status: { $in: ['approved', 'needs_review'] }
  }).lean();

  // ── 4. Exclude entities already settled by existing matched bank transactions ─
  const BankTransaction = require('../../models/BankTransaction');
  const settledTxns = await BankTransaction.find({
    companyId,
    _id: { $ne: txn._id },
    status: 'matched'
  }).lean();
  const settledEntityIds = settledTxns.map(t => t.matchedTo?.entityId).filter(Boolean).map(String);

  const availableInvoices = invoices.filter(inv => !settledEntityIds.includes(String(inv._id)));
  const availablePayments = payments.filter(pay => !settledEntityIds.includes(String(pay._id)));
  const availableExpenses = expenses.filter(exp => !settledEntityIds.includes(String(exp._id)));

  // ── 5. Reference number match (highest confidence) ────────────────────────
  for (const inv of availableInvoices) {
    const refs = [
      inv.extractedData?.poNumber,
      inv.fileName?.replace(/\.[^.]+$/, '')   // filename without extension
    ].filter(Boolean);

    if (descriptionHitsKeyword(txn.description, refs)) {
      return {
        matched:           true,
        matchType:         'reference',
        matchedEntityId:   inv._id.toString(),
        matchedEntityType: 'Invoice',
        confidence:        0.92,
        explanation:       `Transaction description references PO/file "${refs[0]}" from invoice ${inv._id}`
      };
    }
  }

  // ── 6. Exact amount + vendor keyword (Invoice) ────────────────────────────
  for (const inv of availableInvoices) {
    const vendor = inv.extractedData?.vendor;
    const amount = inv.extractedData?.amount;
    if (!amount) continue;

    if (
      txn.amount === amount &&
      descriptionHitsKeyword(txn.description, [vendor])
    ) {
      return {
        matched:           true,
        matchType:         'exact',
        matchedEntityId:   inv._id.toString(),
        matchedEntityType: 'Invoice',
        confidence:        0.88,
        explanation:       `Exact amount match (${amount}) and vendor keyword "${vendor}" found in transaction description`
      };
    }
  }

  // ── 7. Exact amount + vendor keyword (Payment) ────────────────────────────
  for (const pay of availablePayments) {
    if (
      txn.amount === pay.amount &&
      descriptionHitsKeyword(txn.description, [pay.vendor])
    ) {
      return {
        matched:           true,
        matchType:         'exact',
        matchedEntityId:   pay._id.toString(),
        matchedEntityType: 'Payment',
        confidence:        0.85,
        explanation:       `Exact amount match (${pay.amount}) and vendor keyword "${pay.vendor}" found in transaction description`
      };
    }
  }

  // ── 8. Exact amount + expense category keyword (Expense) ───────────────────
  for (const exp of availableExpenses) {
    if (
      txn.amount === exp.amount &&
      (descriptionHitsKeyword(txn.description, [exp.category]) || txn.description.toLowerCase().includes('reimb'))
    ) {
      return {
        matched:           true,
        matchType:         'exact',
        matchedEntityId:   exp._id.toString(),
        matchedEntityType: 'Expense',
        confidence:        0.85,
        explanation:       `Exact amount match (${exp.amount}) and expense reimbursement category "${exp.category}" found in transaction description`
      };
    }
  }

  // ── 9. Fuzzy amount + date proximity (Invoice) ────────────────────────────
  for (const inv of availableInvoices) {
    const amount = inv.extractedData?.amount;
    const date   = inv.createdAt;
    if (!amount) continue;

    if (amountClose(txn.amount, amount) && dayDiff(txn.date, date) <= DATE_PROXIMITY_DAYS) {
      const pctDiff = (Math.abs(txn.amount - amount) / amount * 100).toFixed(1);
      const days    = dayDiff(txn.date, date).toFixed(0);
      return {
        matched:           true,
        matchType:         'fuzzy',
        matchedEntityId:   inv._id.toString(),
        matchedEntityType: 'Invoice',
        confidence:        0.68,
        explanation:       `Fuzzy match: amount differs by ${pctDiff}% (txn: ${txn.amount}, inv: ${amount}) and dates are ${days} day(s) apart`
      };
    }
  }

  // ── 10. Fuzzy amount + date proximity (Payment) ───────────────────────────
  for (const pay of availablePayments) {
    if (amountClose(txn.amount, pay.amount) && dayDiff(txn.date, pay.dueDate) <= DATE_PROXIMITY_DAYS) {
      const pctDiff = (Math.abs(txn.amount - pay.amount) / pay.amount * 100).toFixed(1);
      return {
        matched:           true,
        matchType:         'fuzzy',
        matchedEntityId:   pay._id.toString(),
        matchedEntityType: 'Payment',
        confidence:        0.62,
        explanation:       `Fuzzy amount match (±${pctDiff}%) with payment to "${pay.vendor}" within date window`
      };
    }
  }

  // ── 11. Fuzzy amount + date proximity (Expense) ───────────────────────────
  for (const exp of availableExpenses) {
    if (
      amountClose(txn.amount, exp.amount) &&
      dayDiff(txn.date, exp.date) <= DATE_PROXIMITY_DAYS &&
      (descriptionHitsKeyword(txn.description, [exp.category]) || txn.description.toLowerCase().includes('reimb'))
    ) {
      const pctDiff = (Math.abs(txn.amount - exp.amount) / exp.amount * 100).toFixed(1);
      return {
        matched:           true,
        matchType:         'fuzzy',
        matchedEntityId:   exp._id.toString(),
        matchedEntityType: 'Expense',
        confidence:        0.62,
        explanation:       `Fuzzy match: reimbursement for category "${exp.category}" differs by ±${pctDiff}% within date window`
      };
    }
  }

  // ── No match found ─────────────────────────────────────────────────────────
  return {
    matched:           false,
    matchType:         null,
    matchedEntityId:   null,
    matchedEntityType: null,
    confidence:        0,
    explanation:       `No ledger record found matching amount ${txn.amount} within ±${AMOUNT_TOLERANCE_PCT * 100}% and ±${DATE_PROXIMITY_DAYS} days`
  };
}

module.exports = { matchTransactions };
