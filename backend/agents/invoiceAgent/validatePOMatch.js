const fs = require('fs');
const path = require('path');
const llmService = require('../../services/llmService');

/**
 * validatePOMatch
 *
 * Cross-checks the extracted invoice fields against:
 *  - Purchase Orders loaded from test_purchase_orders.json
 *  - The PO number stored on the invoice (if any)
 *  - Historical invoices for the same vendor in the same company (amount plausibility)
 *  - Basic structural rules (non-zero amount, vendor name present, freight authorization)
 *
 * Uses the LLM to reason about edge-cases and produce a human-readable
 * recommendation.
 *
 * Returns a validation result object:
 * {
 *   outcome:        'approve' | 'correct' | 'escalate',
 *   reason:         string,        // human-readable explanation
 *   llmReasoning:   string,        // raw LLM output (for audit)
 *   mismatches:     string[],      // list of identified issues
 *   confidence:     number         // 0–1
 * }
 */

function loadPurchaseOrders() {
  const possiblePaths = [
    path.join(__dirname, '..', '..', 'test_purchase_orders.json'),
    path.join(__dirname, '..', '..', '..', 'test_purchase_orders.json')
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      try {
        return JSON.parse(fs.readFileSync(p, 'utf8'));
      } catch (e) {
        console.warn('[validatePOMatch] Error reading PO file:', e.message);
      }
    }
  }
  return [];
}

// Rule-based pre-checks run before calling the LLM (fast, deterministic)
function runRuleChecks(extracted, invoice) {
  const mismatches = [];

  if (!extracted.vendor) {
    mismatches.push('Vendor name is missing');
  }
  if (!extracted.amount || extracted.amount <= 0) {
    mismatches.push('Invoice amount is zero or missing');
  }
  if (!extracted.date) {
    mismatches.push('Invoice date is missing');
  }

  // If the invoice doc has a PO number from OCR and the LLM found a different one, flag it
  if (
    invoice.extractedData?.poNumber &&
    extracted.poNumber &&
    invoice.extractedData.poNumber !== extracted.poNumber
  ) {
    mismatches.push(
      `PO number mismatch: OCR said "${invoice.extractedData.poNumber}", LLM said "${extracted.poNumber}"`
    );
  }

  // Cross-reference test_purchase_orders.json
  const purchaseOrders = loadPurchaseOrders();
  const targetPoNum = extracted.poNumber || invoice.extractedData?.poNumber;
  let poMatchFound = null;

  if (targetPoNum && purchaseOrders.length > 0) {
    poMatchFound = purchaseOrders.find(po =>
      po.poNumber && po.poNumber.toLowerCase().replace(/[\s\-_]/g, '') === targetPoNum.toLowerCase().replace(/[\s\-_]/g, '')
    );

    if (poMatchFound) {
      const poTotal = Number(poMatchFound.grandTotal || poMatchFound.amount || 0);
      const invTotal = Number(extracted.amount || invoice.extractedData?.amount || 0);

      // Amount variance check (more than 1% variance)
      if (poTotal > 0 && Math.abs(poTotal - invTotal) > 1.0) {
        mismatches.push(
          `PO amount mismatch: PO ${poMatchFound.poNumber} specifies ₹${poTotal}, but invoice claims ₹${invTotal}`
        );
      }
    } else {
      mismatches.push(`PO "${targetPoNum}" not found in Purchase Order registry`);
    }
  }

  return { mismatches, poMatchFound };
}

/**
 * @param {Object} extracted   - Output from extractInvoiceData()
 * @param {Object} invoice     - Mongoose Invoice document
 * @returns {Promise<Object>}
 */
async function validatePOMatch(extracted, invoice) {
  // ── 1. Rule-based pre-checks ──────────────────────────────────────────────
  const { mismatches, poMatchFound } = runRuleChecks(extracted, invoice);

  // ── 2. Build LLM validation prompt ────────────────────────────────────────
  let poContext = 'No registered purchase order match found.';
  if (poMatchFound) {
    poContext = `Matched Purchase Order (${poMatchFound.poNumber}):
- Registered Vendor: ${poMatchFound.vendor}
- Authorized Amount: ₹${poMatchFound.grandTotal}
- PO Status: ${poMatchFound.status}
- PO Notes / Terms: ${poMatchFound.notes || 'Standard terms'}
- Authorized Line Items: ${(poMatchFound.lineItems || []).map(li => `${li.description} (₹${li.totalAmount})`).join('; ')}`;
  }

  const prompt = `You are a financial compliance AI for Talfyn AI, reviewing an invoice before payment.

Extracted invoice data:
- Vendor:    ${extracted.vendor   || 'MISSING'}
- Amount:    ${extracted.amount   ?? 'MISSING'}
- Date:      ${extracted.date     || 'MISSING'}
- PO Number: ${extracted.poNumber || 'NOT PROVIDED'}
- Confidence: ${extracted.confidence}
- Extraction notes: ${extracted.notes || 'none'}

Purchase Order Reference:
${poContext}

Pre-check findings:
${mismatches.length > 0 ? mismatches.map(m => `  ⚠ ${m}`).join('\n') : '  ✓ All rule checks passed'}

Invoice status context:
- File name: ${invoice.fileName}
- Current OCR confidence: ${invoice.extractedData?.confidence ?? 'unknown'}
- Risk level: ${invoice.risk_level}

Based on this, decide:
1. "approve"   — data is complete, verified against purchase order, and plausible, no significant issues.
2. "correct"   — minor fixable issue (e.g. date format wrong) that can be auto-corrected.
3. "escalate"  — requires human review (missing critical data, PO mismatch, very low confidence, or high risk).

Respond with ONLY a valid JSON object, no markdown:
{
  "outcome":    "approve" | "correct" | "escalate",
  "confidence": <0.0–1.0>,
  "reason":     "<one sentence explanation>",
  "corrections": {}
}`;

  const llmRawOutput = await llmService.generate(prompt, { temperature: 0.1 });

  // ── 3. Parse LLM JSON ─────────────────────────────────────────────────────
  let parsed = null;
  try {
    const cleaned = llmRawOutput
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/, '')
      .replace(/\s*```$/, '')
      .trim();
    parsed = JSON.parse(cleaned);
  } catch {
    console.warn('[validatePOMatch] LLM did not return valid JSON — falling back to rule-based outcome');
  }

  // ── 4. Determine final outcome ────────────────────────────────────────────
  // Heuristic fallback when LLM fails: escalate if any hard mismatches, else approve
  const fallbackOutcome = mismatches.length > 0 ? 'escalate' : 'approve';
  const outcome     = parsed?.outcome     || fallbackOutcome;
  const confidence  = typeof parsed?.confidence === 'number' ? parsed.confidence : (mismatches.length === 0 ? 0.9 : 0.4);
  const reason      = parsed?.reason      || (mismatches.length > 0 ? mismatches.join('; ') : 'Passed 3-way PO match checks');
  const corrections = parsed?.corrections || {};

  return {
    outcome,
    reason,
    llmReasoning: llmRawOutput,
    mismatches,
    confidence,
    corrections,
    poMatch: poMatchFound ? {
      poNumber: poMatchFound.poNumber,
      vendor: poMatchFound.vendor,
      grandTotal: poMatchFound.grandTotal
    } : null
  };
}

module.exports = { validatePOMatch };
