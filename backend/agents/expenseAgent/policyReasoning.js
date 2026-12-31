'use strict';

const Policy   = require('../../models/Policy');
const llmService = require('../../services/llmService');

/**
 * policyReasoning
 *
 * Loads all active Policy documents for a company and category, then uses
 * the LLM to reason contextually — not just match thresholds — over whether
 * this particular expense claim is compliant, borderline, or a clear violation.
 *
 * The LLM receives the full policy text as context so it can handle:
 *   - Reasonable exceptions ("client dinner exceeds per-meal limit but reason is valid")
 *   - Ambiguous categories ("should team-building be under 'Entertainment' or 'Training'?")
 *   - High-value edge cases where a flat rule would be too blunt
 *
 * Returns:
 * {
 *   decision:       'approve' | 'reject' | 'escalate',
 *   confidence:     number,             // 0–1
 *   violations:     string[],           // specific policy rules triggered
 *   explanation:    string,             // human-readable LLM reasoning
 *   llmRawOutput:   string,             // full LLM response (stored in audit)
 *   policiesUsed:   string[],           // names of policies consulted
 *   isAmbiguous:    boolean             // true when escalation is due to ambiguity
 * }
 */

// ─── Thresholds that trigger automatic escalation regardless of LLM output ───
const HIGH_VALUE_THRESHOLD = 50_000; // always escalate expenses above ₹50,000
const BORDERLINE_BAND_PCT  = 0.10;   // ±10% of a detected limit = borderline → escalate

/**
 * Try to extract a numeric per-day / per-item limit from policy text.
 * Returns null if no pattern found.
 * @param {string} policyText
 * @returns {number|null}
 */
function extractLimitFromPolicy(policyText) {
  // Matches: ₹5,000 / Rs.5000 / 5000 INR etc.
  const match = policyText.match(/(?:₹|rs\.?|inr|\$)\s*([\d,]+)/i);
  if (match) return parseFloat(match[1].replace(/,/g, ''));
  // Plain number followed by "limit" / "cap" / "maximum"
  const plain = policyText.match(/([\d,]+)\s*(?:limit|cap|maximum|max)/i);
  if (plain) return parseFloat(plain[1].replace(/,/g, ''));
  return null;
}

function isPolicyRelevant(policy, expenseCategory) {
  if (!expenseCategory) return true;
  const cat = expenseCategory.toLowerCase().trim();
  const name = (policy.name || '').toLowerCase();
  const pCat = (policy.category || '').toLowerCase();
  const content = (policy.content || '').toLowerCase();
  
  if (name.includes(cat) || cat.includes(name)) return true;
  if (pCat && (pCat.includes(cat) || cat.includes(pCat))) return true;
  
  // Word level check for multi-word categories (e.g. "Travel & Accommodation" vs "Travel")
  const catWords = cat.split(/[\s,&/]+/).filter(w => w.length > 3);
  return catWords.some(w => name.includes(w) || pCat.includes(w) || content.includes(w));
}

/**
 * Perform rule-based pre-screening before hitting the LLM.
 * Returns list of pre-check findings (not decisions).
 */
function preScreen(expense, policies) {
  const findings = [];

  // Filter policies relevant to this expense category
  const relevantPolicies = policies.filter(p => isPolicyRelevant(p, expense.category));
  const activeRelevant = relevantPolicies.length > 0 ? relevantPolicies : policies;

  // 1. High-value unconditional flag (unless explicitly allowed by an approved benefit cap)
  const maxAllowedCap = Math.max(0, ...activeRelevant.map(p => p.benefitDetails?.allowance || extractLimitFromPolicy(p.content) || 0));
  const effectiveHighValue = Math.max(HIGH_VALUE_THRESHOLD, maxAllowedCap);
  if (expense.amount > effectiveHighValue) {
    findings.push(`Amount ₹${expense.amount} exceeds high-value threshold (₹${effectiveHighValue})`);
  }

  // 2. Scan relevant policies for a detectable numeric limit
  for (const p of activeRelevant) {
    const limit = p.benefitDetails?.allowance || extractLimitFromPolicy(p.content);
    if (limit === null || limit <= 0) continue;

    if (expense.amount > limit) {
      findings.push(`Exceeds limit in policy "${p.name}" (limit: ₹${limit}, claimed: ₹${expense.amount})`);
    } else if (expense.amount > limit * (1 - BORDERLINE_BAND_PCT)) {
      findings.push(`Borderline — within ${Math.round(BORDERLINE_BAND_PCT * 100)}% of limit in policy "${p.name}" (limit: ₹${limit}, claimed: ₹${expense.amount})`);
    }
  }

  return findings;
}

/**
 * @param {Object} expense    - Mongoose Expense document
 * @param {string} [category] - Override category (defaults to expense.category)
 * @returns {Promise<Object>}
 */
async function policyReasoning(expense, category) {
  const expenseCategory = category || expense.category;

  // ── 1. Load active policies for this company ────────────────────────────────
  const policies = await Policy.find({
    companyId: expense.companyId,
    $or: [{ status: 'active' }, { isActive: true }]
  });

  const policiesUsed = policies.map(p => p.name);

  // ── 2. Pre-screen with rules ────────────────────────────────────────────────
  const preFindings = preScreen(expense, policies);

  // ── 3. Build policy context block for the LLM ──────────────────────────────
  let policyContext;
  if (policies.length === 0) {
    policyContext = 'No expense policies have been defined for this company. Use general financial prudence standards.';
  } else {
    policyContext = policies
      .map((p, i) => `Policy ${i + 1} — ${p.name}:\n${p.content}`)
      .join('\n\n');
  }

  // ── 4. Build the LLM reasoning prompt ──────────────────────────────────────
  const prompt = `You are a financial compliance AI for Talfyn AI, reviewing an employee expense claim.

Your job is to reason carefully — not just match rules — and consider context, intent,
and whether the claim is a legitimate exception before making a decision.

=== EXPENSE CLAIM ===
Category:  ${expenseCategory}
Amount:    ₹${expense.amount}
Date:      ${expense.date ? new Date(expense.date).toDateString() : 'not specified'}
Receipt:   ${expense.receiptUrl ? 'attached' : 'NOT ATTACHED'}

=== COMPANY EXPENSE POLICIES ===
${policyContext}

=== PRE-SCREENING FINDINGS ===
${preFindings.length > 0 ? preFindings.map(f => `⚠ ${f}`).join('\n') : '✓ No automatic rule violations detected'}

=== INSTRUCTIONS ===
Reason step-by-step:
1. Which policy (if any) applies to this category?
2. Does the amount comply strictly? If not, is there a reasonable contextual exception?
3. Is the claim ambiguous (category mismatch, missing receipt, borderline amount)?
4. What is your final decision?

Decision options:
- "approve"  → clearly compliant or a legitimate exception
- "reject"   → clear policy violation with no valid exception
- "escalate" → ambiguous, borderline, missing evidence, or requires human judgement

Respond with ONLY a valid JSON object, no markdown fences:
{
  "decision":    "approve" | "reject" | "escalate",
  "confidence":  <0.0–1.0>,
  "violations":  ["<violation 1>", "..."],
  "explanation": "<step-by-step reasoning, 2–4 sentences>",
  "isAmbiguous": true | false
}`;

  // ── 5. Call LLM ─────────────────────────────────────────────────────────────
  let llmRawOutput = '';
  let parsed = null;

  try {
    llmRawOutput = await llmService.generate(prompt, { temperature: 0.15 });

    const cleaned = llmRawOutput
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/, '')
      .replace(/\s*```$/, '')
      .trim();

    parsed = JSON.parse(cleaned);
  } catch (err) {
    console.warn('[policyReasoning] LLM call or JSON parse failed:', err.message);
  }

  // ── 6. Compose result with fallback heuristics ──────────────────────────────
  // If LLM fails, fall back to rule-based outcome
  const fallbackDecision = expense.amount >= HIGH_VALUE_THRESHOLD
    ? 'escalate'
    : preFindings.some(f => f.startsWith('Exceeds'))
      ? 'reject'
      : preFindings.some(f => f.startsWith('Borderline'))
        ? 'escalate'
        : 'approve';

  let decision = parsed?.decision || fallbackDecision;

  // Financial Safety Guard: Deterministic policy limits & borderline flags take precedence over LLM
  if (preFindings.some(f => f.startsWith('Borderline'))) {
    decision = 'escalate';
  } else if (preFindings.some(f => f.startsWith('Exceeds') || f.includes('high-value'))) {
    decision = expense.amount >= HIGH_VALUE_THRESHOLD ? 'escalate' : 'reject';
  }

  const confidence  = typeof parsed?.confidence === 'number'
                        ? Math.min(1, Math.max(0, parsed.confidence))
                        : (parsed ? 0.6 : 0.4);
  const violations  = Array.isArray(parsed?.violations)
                        ? parsed.violations
                        : preFindings.filter(f => f.startsWith('Exceeds'));
  const explanation = parsed?.explanation || preFindings.join('; ') || 'Fallback rule-based assessment';
  const isAmbiguous = parsed?.isAmbiguous ?? (decision === 'escalate');

  return {
    decision,
    confidence,
    violations,
    explanation,
    llmRawOutput,
    policiesUsed,
    isAmbiguous,
    preFindings
  };
}

module.exports = { policyReasoning };
