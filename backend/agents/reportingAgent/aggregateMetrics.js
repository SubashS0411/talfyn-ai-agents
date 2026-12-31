'use strict';

/**
 * aggregateMetrics.js
 *
 * Multi-source financial aggregation and cross-collection data consistency audit.
 * Aggregates across Invoices, Expenses, BankTransactions, Payments, and FraudAlerts.
 * Checks for orphan foreign keys, phantom reconciliation targets, and conflicting states.
 */

const Invoice         = require('../../models/Invoice');
const Expense         = require('../../models/Expense');
const BankTransaction = require('../../models/BankTransaction');
const Payment         = require('../../models/Payment');
const FraudAlert      = require('../../models/FraudAlert');

/**
 * Aggregate all financial metrics and run data consistency checks for a company and period.
 *
 * @param {string|Object} companyId
 * @param {Object} [dateRange]
 * @param {Date|string} [dateRange.startDate]
 * @param {Date|string} [dateRange.endDate]
 * @param {string}      [dateRange.label]
 * @returns {Promise<Object>} - { period, metrics, inconsistencies }
 */
async function aggregateMetrics(companyId, dateRange = {}) {
  const startDate = dateRange.startDate ? new Date(dateRange.startDate) : new Date(Date.now() - 30 * 86400000);
  const endDate   = dateRange.endDate ? new Date(dateRange.endDate) : new Date();
  const label     = dateRange.label || `${startDate.toLocaleDateString()} to ${endDate.toLocaleDateString()}`;

  const cId = companyId ? companyId.toString() : null;

  // ── 1. Query Source Collections in Parallel ────────────────────────────────
  const [
    invoices,
    expenses,
    bankTransactions,
    payments,
    fraudAlerts
  ] = await Promise.all([
    Invoice.find({ companyId: cId, createdAt: { $gte: startDate, $lte: endDate } }).lean(),
    Expense.find({ companyId: cId, date: { $gte: startDate, $lte: endDate } }).lean(),
    BankTransaction.find({ companyId: cId, date: { $gte: startDate, $lte: endDate } }).lean(),
    Payment.find({ companyId: cId, dueDate: { $gte: startDate, $lte: endDate } }).lean(),
    FraudAlert.find({ companyId: cId, createdAt: { $gte: startDate, $lte: endDate } }).lean()
  ]);

  // ── 2. Calculate Invoices Metrics ──────────────────────────────────────────
  let invoiceTotalAmount = 0;
  let invoiceApprovedAmount = 0;
  let invoicePendingCount = 0;

  for (const inv of invoices) {
    const amt = Number(inv.extractedData?.amount) || 0;
    invoiceTotalAmount += amt;
    if (inv.status === 'approved') {
      invoiceApprovedAmount += amt;
    } else if (inv.status === 'pending' || inv.status === 'needs_review') {
      invoicePendingCount++;
    }
  }

  // ── 3. Calculate Expenses Metrics & Category Breakdown ──────────────────────
  let expenseTotalAmount = 0;
  const categoriesMap = {};

  for (const exp of expenses) {
    const amt = Number(exp.amount) || 0;
    expenseTotalAmount += amt;
    const cat = exp.category || 'Uncategorized';
    categoriesMap[cat] = (categoriesMap[cat] || 0) + amt;
  }

  const expenseCategories = Object.keys(categoriesMap).map(cat => ({
    category: cat,
    amount:   Number(categoriesMap[cat].toFixed(2))
  })).sort((a, b) => b.amount - a.amount);

  // ── 4. Calculate Bank Reconciliation Metrics ───────────────────────────────
  let reconMatched = 0;
  let totalInflow = 0;
  let totalDebit = 0;

  for (const txn of bankTransactions) {
    const amt = Number(txn.amount) || 0;
    if (txn.type === 'credit') totalInflow += amt;
    else totalDebit += amt;

    if (txn.status === 'matched') {
      reconMatched++;
    }
  }

  const reconCount = bankTransactions.length;
  const reconMatchRate = reconCount > 0 ? Math.round((reconMatched / reconCount) * 100) : 100;

  // ── 5. Calculate Payments Metrics ──────────────────────────────────────────
  let paymentTotalAmount = 0;
  let paymentOverdueCount = 0;
  let paymentDisputedCount = 0;
  const now = new Date();

  for (const pay of payments) {
    const amt = Number(pay.amount) || 0;
    paymentTotalAmount += amt;
    if (pay.status === 'overdue' || (new Date(pay.dueDate) < now && pay.status !== 'completed')) {
      paymentOverdueCount++;
    }
    if (pay.status === 'disputed') {
      paymentDisputedCount++;
    }
  }

  // ── 6. Calculate Fraud Alerts Metrics ──────────────────────────────────────
  let fraudHighRiskCount = 0;
  let fraudOpenCount = 0;

  for (const fa of fraudAlerts) {
    if (fa.severity === 'high' || fa.severity === 'critical' || fa.riskScore >= 70) {
      fraudHighRiskCount++;
    }
    if (fa.status === 'open' || fa.status === 'investigating') {
      fraudOpenCount++;
    }
  }

  // ── 7. Net Cash Movement ───────────────────────────────────────────────────
  const totalOutflow = Number((invoiceApprovedAmount + expenseTotalAmount).toFixed(2));
  const netCashFlow = Number((totalInflow - totalOutflow).toFixed(2));

  const metrics = {
    invoices: {
      count:          invoices.length,
      totalAmount:    Number(invoiceTotalAmount.toFixed(2)),
      approvedAmount: Number(invoiceApprovedAmount.toFixed(2)),
      pendingCount:   invoicePendingCount
    },
    expenses: {
      count:       expenses.length,
      totalAmount: Number(expenseTotalAmount.toFixed(2)),
      categories:  expenseCategories
    },
    bankRecon: {
      count:          reconCount,
      matchedCount:   reconMatched,
      unmatchedCount: reconCount - reconMatched,
      matchRate:      reconMatchRate
    },
    payments: {
      count:         payments.length,
      totalAmount:   Number(paymentTotalAmount.toFixed(2)),
      overdueCount:  paymentOverdueCount,
      disputedCount: paymentDisputedCount
    },
    fraudAlerts: {
      count:         fraudAlerts.length,
      highRiskCount: fraudHighRiskCount,
      openCount:     fraudOpenCount
    },
    cashFlow: {
      totalInflow:  Number(totalInflow.toFixed(2)),
      totalOutflow: totalOutflow,
      netCashFlow:  netCashFlow
    }
  };

  // ── 8. Cross-Collection Consistency Audits ─────────────────────────────────
  const inconsistencies = [];

  // Check 8A: Orphan Invoice References in Payments
  for (const pay of payments) {
    if (pay.invoiceId) {
      const invoiceExists = await Invoice.exists({ _id: pay.invoiceId, companyId: cId });
      if (!invoiceExists) {
        inconsistencies.push({
          type:        'ORPHAN_INVOICE_REF',
          severity:    'error',
          description: `Payment ${pay._id} ($${pay.amount}) references non-existent Invoice ID ${pay.invoiceId}.`,
          entityId:    pay._id.toString()
        });
      }
    }
  }

  // Check 8B: Missing Reconciliation Targets in Bank Transactions
  for (const txn of bankTransactions) {
    if (txn.status === 'matched' && txn.matchedTo?.entityId) {
      const targetId = txn.matchedTo.entityId;
      const model = txn.matchedTo.modelType;

      let targetExists = false;
      if (model === 'Invoice') {
        targetExists = await Invoice.exists({ _id: targetId });
      } else if (model === 'Payment') {
        targetExists = await Payment.exists({ _id: targetId });
      } else if (model === 'Expense') {
        targetExists = await Expense.exists({ _id: targetId });
      }

      if (!targetExists) {
        inconsistencies.push({
          type:        'MISSING_RECON_TARGET',
          severity:    'error',
          description: `Bank transaction ${txn._id} is marked matched to ${model} ID ${targetId}, but the target record does not exist.`,
          entityId:    txn._id.toString()
        });
      }
    }
  }

  // Check 8C: Completed Payment Marked Under Active Fraud Alert
  for (const pay of payments) {
    if (pay.status === 'completed') {
      const activeFraud = fraudAlerts.find(
        fa => fa.relatedTransactionId?.toString() === pay._id.toString() && fa.status === 'open'
      );
      if (activeFraud) {
        inconsistencies.push({
          type:        'COMPLETED_PAYMENT_UNDER_FRAUD_ALERT',
          severity:    'error',
          description: `Payment ${pay._id} ($${pay.amount}) is marked completed despite active open Fraud Alert ${activeFraud._id}.`,
          entityId:    pay._id.toString()
        });
      }
    }
  }

  // Check 8D: Negative Amounts on Approved Invoices or Expenses
  for (const inv of invoices) {
    const amt = Number(inv.extractedData?.amount);
    if (amt < 0) {
      inconsistencies.push({
        type:        'INVALID_NEGATIVE_AMOUNT',
        severity:    'error',
        description: `Invoice ${inv._id} contains negative amount ($${amt}).`,
        entityId:    inv._id.toString()
      });
    }
  }

  return {
    period: { startDate, endDate, label },
    metrics,
    inconsistencies
  };
}

module.exports = { aggregateMetrics };
