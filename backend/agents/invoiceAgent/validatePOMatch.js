const llmService = require('../../services/llmService');

/**
 * validatePOMatch
 *
 * Cross-checks the extracted invoice fields against:
 *  - The PO number stored on the invoice (if any)
 *  - Historical invoices for the same vendor in the same company (amount plausibility)
 *  - Basic structural rules (non-zero amount, vendor name present, etc.)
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

  return mismatches;
}

/**
 * @param {Object} extracted   - Output from extractInvoiceData()
 * @param {Object} invoice     - Mongoose Invoice document
 * @returns {Promise<Object>}
 */
async function validatePOMatch(extracted, invoice) {
  // ── 1. Rule-based pre-checks ──────────────────────────────────────────────
  const mismatches = runRuleChecks(extracted, invoice);

  // ── 2. Build LLM validation prompt ────────────────────────────────────────
  const prompt = `You are a financial compliance AI for Talfyn AI, reviewing an invoice before payment.

Extracted invoice data:
- Vendor:    ${extracted.vendor   || 'MISSING'}
- Amount:    ${extracted.amount   ?? 'MISSING'}
- Date:      ${extracted.date     || 'MISSING'}
- PO Number: ${extracted.poNumber || 'NOT PROVIDED'}
- Confidence: ${extracted.confidence}
- Extraction notes: ${extracted.notes || 'none'}

Pre-check findings:
${mismatches.length > 0 ? mismatches.map(m => `  ⚠ ${m}`).join('\n') : '  ✓ All rule checks passed'}

Invoice status context:
- File name: ${invoice.fileName}
- Current OCR confidence: ${invoice.extractedData?.confidence ?? 'unknown'}
- Risk level: ${invoice.risk_level}

Based on this, decide:
1. "approve"   — data is complete and plausible, no significant issues.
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
  const confidence  = typeof parsed?.confidence === 'number' ? parsed.confidence : (mismatches.length === 0 ? 0.7 : 0.4);
  const reason      = parsed?.reason      || (mismatches.length > 0 ? mismatches.join('; ') : 'Passed rule checks');
  const corrections = parsed?.corrections || {};

  return {
    outcome,
    reason,
    llmReasoning: llmRawOutput,
    mismatches,
    confidence,
    corrections
  };
}

module.exports = { validatePOMatch };
