'use strict';

/**
 * anomalyDetection.js
 *
 * Pluggable anomaly scoring engine for financial transactions.
 * Evaluates rule-based heuristics across amounts, vendor profiles,
 * timing, velocity, and structuring.
 *
 * Designed with a clean swappable interface so it can easily be augmented
 * or replaced with an external ML/Python model service later.
 */

const BankTransaction = require('../../models/BankTransaction');
const Payment         = require('../../models/Payment');
const Invoice         = require('../../models/Invoice');

// Known typosquatting patterns to watch out for
const TYPOSQUAT_PATTERNS = [
  /micr[o0]s[o0]ft/i,
  /g[o0][o0]gle/i,
  /amaz[o0]n/i,
  /app[l1]e/i,
  /paypa[l1]/i,
  /orac[l1]e/i
];

/**
 * Check if the amount sits just below common audit/reporting thresholds (₹5,000, ₹10,000).
 */
function isStructuring(amount) {
  return (amount >= 4800 && amount < 5000) || (amount >= 9600 && amount < 10000);
}

/**
 * Check if amount is an exact round thousands number (e.g. 5,000, 10,000).
 */
function isRoundNumber(amount) {
  return amount >= 1000 && amount % 1000 === 0;
}

/**
 * Check if transaction occurred during off-hours (12 AM - 5 AM).
 */
function isOffHours(date) {
  const d = new Date(date);
  const hour = d.getHours();
  const utcHour = d.getUTCHours();
  return (hour >= 0 && hour <= 4) || (utcHour >= 0 && utcHour <= 4);
}

/**
 * Check if vendor name exhibits suspicious character patterns or typosquatting.
 */
function checkSuspiciousVendorName(vendor) {
  if (!vendor || typeof vendor !== 'string') return null;
  const trimmed = vendor.trim();

  // Typosquatting check
  for (const pattern of TYPOSQUAT_PATTERNS) {
    if (pattern.test(trimmed) && !/microsoft|google|amazon|apple|paypal|oracle/i.test(trimmed)) {
      return `Potential brand typosquatting detected matching pattern: ${pattern}`;
    }
  }

  // Excessive digits or weird punctuation
  const digits = (trimmed.match(/\d/g) || []).length;
  if (digits > 4 && digits / trimmed.length > 0.4) {
    return 'Vendor name contains unusually high proportion of random digits';
  }

  return null;
}

/**
 * Main Anomaly Scoring Function
 *
 * @param {Object} txn - The transaction document (BankTransaction, Payment, or Invoice)
 * @param {Object} [options]
 * @returns {Promise<Object>} - { riskScore, severity, isFlagged, indicators }
 */
async function scoreAnomaly(txn, options = {}) {
  const amount = Number(txn.amount) || 0;
  const date = txn.date || txn.createdAt || new Date();
  const description = txn.description || '';
  const vendor = txn.vendor || (txn.extractedData?.vendor) || description;
  const companyId = txn.companyId;

  const indicators = [];
  let score = 0;

  // ── 1. Amount Heuristics ───────────────────────────────────────────────────
  if (isStructuring(amount)) {
    score += 35;
    indicators.push({
      category: 'AMOUNT',
      name: 'STRUCTURING_BELOW_THRESHOLD',
      weight: 35,
      detail: `Amount (₹${amount}) sits just below standard reporting thresholds (₹5,000 / ₹10,000).`
    });
  }

  if (isRoundNumber(amount)) {
    score += 15;
    indicators.push({
      category: 'AMOUNT',
      name: 'EXACT_ROUND_NUMBER',
      weight: 15,
      detail: `Amount (₹${amount}) is an exact round thousand figure, statistically rare in commercial invoices.`
    });
  }

  if (amount > 20000) {
    score += 25;
    indicators.push({
      category: 'AMOUNT',
      name: 'HIGH_VALUE_OUTLIER',
      weight: 25,
      detail: `Amount (₹${amount}) exceeds the high-materiality threshold of ₹20,000.`
    });
  }

  // ── 2. Vendor Heuristics ───────────────────────────────────────────────────
  const vendorWarning = checkSuspiciousVendorName(vendor);
  if (vendorWarning) {
    score += 40;
    indicators.push({
      category: 'VENDOR',
      name: 'SUSPICIOUS_VENDOR_NAMING',
      weight: 40,
      detail: vendorWarning
    });
  }

  // Check if vendor has prior history in the company ledger
  if (companyId && vendor) {
    try {
      const priorInvoices = await Invoice.countDocuments({
        companyId,
        _id: { $ne: txn._id },
        'extractedData.vendor': new RegExp(vendor.slice(0, 5), 'i'),
        status: 'approved'
      });
      const priorPayments = await Payment.countDocuments({
        companyId,
        _id: { $ne: txn._id },
        vendor: new RegExp(vendor.slice(0, 5), 'i'),
        status: 'completed'
      });

      if (priorInvoices === 0 && priorPayments === 0 && amount > 2500) {
        score += 20;
        indicators.push({
          category: 'VENDOR',
          name: 'FIRST_TIME_HIGH_VALUE_VENDOR',
          weight: 20,
          detail: `First-time vendor with zero prior transaction history for a significant amount ($${amount}).`
        });
      }
    } catch {
      // Non-fatal if DB query fails during mock/unit test
    }
  }

  // ── 3. Timing & Velocity Heuristics ────────────────────────────────────────
  if (isOffHours(date)) {
    score += 15;
    indicators.push({
      category: 'TIMING',
      name: 'OFF_HOURS_TIMESTAMP',
      weight: 15,
      detail: `Transaction initiated during non-standard commercial business hours (midnight to 5 AM).`
    });
  }

  // Velocity & Duplicate check (multiple transactions for same amount / vendor within 48h)
  if (companyId && amount > 0) {
    try {
      const windowStart = new Date(new Date(date).getTime() - 86400000 * 2);
      const duplicates = await BankTransaction.countDocuments({
        companyId,
        _id: { $ne: txn._id },
        amount,
        createdAt: { $gte: windowStart, $lte: new Date(date) }
      });

      if (duplicates >= 1) {
        score += 30;
        indicators.push({
          category: 'VELOCITY',
          name: 'DUPLICATE_AMOUNT_BURST',
          weight: 30,
          detail: `Identical amount ($${amount}) processed ${duplicates + 1} times within a 48-hour window.`
        });
      }
    } catch {
      // Non-fatal
    }
  }

  // ── 4. Score Normalization & Severity Classification ───────────────────────
  const normalizedScore = Math.min(100, Math.max(0, score));

  let severity = 'low';
  if (normalizedScore >= 85) severity = 'critical';
  else if (normalizedScore >= 70) severity = 'high';
  else if (normalizedScore >= 50) severity = 'medium';

  return {
    riskScore: normalizedScore,
    severity,
    isFlagged: normalizedScore >= 50,
    indicators
  };
}

module.exports = {
  scoreAnomaly,
  isStructuring,
  isRoundNumber,
  isOffHours,
  checkSuspiciousVendorName
};
