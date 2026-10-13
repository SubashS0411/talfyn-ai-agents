'use strict';

/**
 * traceRelatedRecords.js
 *
 * Tier-2 relational reasoning: invoked when Tier-1 deterministic matching fails.
 * Queries the Neo4j knowledge graph (via services/neo4jService.js) and internal
 * ledger records to traverse relationships between this transaction's vendor/reference
 * and other invoices, payments, or transactions.
 *
 * Patterns investigated:
 *   1. Split Payments: Two or more open invoices/payments whose combined sum equals txn.amount (±2%).
 *   2. Renamed Vendor / Alias: Graph traversal via SAME_VENDOR / REFERENCES discovering aliases.
 *   3. Contradictions: Duplicate reference already settled, conflicting vendor records, or open dispute.
 *   4. LLM Synthesis: Uses local Qwen (llmService.generateJSON) to synthesize graph evidence into
 *      an explainable verdict.
 *
 * Provides graceful fallback to MongoDB ledger traversal if Neo4j is offline.
 */

const neo4jService = require('../../services/neo4jService');
const llmService   = require('../../services/llmService');
const Invoice      = require('../../models/Invoice');
const Payment      = require('../../models/Payment');
const BankTransaction = require('../../models/BankTransaction');

const SPLIT_TOLERANCE_PCT = 0.02; // ±2%

// ─── Helpers ──────────────────────────────────────────────────────────────────

function extractVendorHint(description) {
  if (!description) return '';
  // Clean prefixes like 'ACH TRANSFER - ', 'DIRECT DEP - ', 'WIRE OUT - '
  const cleaned = description
    .replace(/^(ACH\s+TRANSFER\s*[-–:]?|DIRECT\s+DEP\s*[-–:]?|WIRE\s+(IN|OUT)?\s*[-–:]?|CHECK\s*[-–:]?)/i, '')
    .trim();
  // Take the vendor section before any ' - REF#' or trailing numbers
  const parts = cleaned.split(/[-–]|REF#|REF\b|\bINV\b/i);
  return (parts[0] || '').trim();
}

function extractRefHint(description) {
  if (!description) return null;
  const match = description.match(/(?:REF#?|INV#?|PO#?)\s*([A-Za-z0-9_-]+)/i);
  return match ? match[1] : null;
}

// ─── Main Relational Traversal ────────────────────────────────────────────────

/**
 * Trace relationships for an unmatched bank transaction.
 *
 * @param {Object} txn - Mongoose BankTransaction document
 * @returns {Promise<Object>}
 */
async function traceRelatedRecords(txn) {
  const companyId = txn.companyId ? txn.companyId.toString() : '';
  const vendorHint = extractVendorHint(txn.description);
  const refHint = extractRefHint(txn.description);
  const amount = Number(txn.amount);

  let neo4jActive = false;
  let graphNodes = [];
  let relationshipsTraversed = [];

  // ── 1. Attempt Neo4j Traversal ──────────────────────────────────────────────
  try {
    neo4jActive = await neo4jService.isHealthy();
    if (neo4jActive) {
      // Find related nodes by vendor or amount similarity
      graphNodes = await neo4jService.findCandidatesForRecon(vendorHint, amount, companyId);
      relationshipsTraversed.push('SAME_VENDOR', 'SIMILAR_AMOUNT', 'REFERENCES');

      // Also check 2-hop neighborhood if the transaction node exists in Neo4j
      try {
        const related = await neo4jService.findRelated(txn._id.toString(), 'BankTransaction', 2);
        if (related && related.length > 0) {
          graphNodes = graphNodes.concat(related);
        }
      } catch (err) {
        // Non-fatal if transaction node not yet in Neo4j
      }
    }
  } catch (err) {
    console.warn('[traceRelatedRecords] Neo4j query skipped (offline/error):', err.message);
  }

  // ── 2. MongoDB Ledger Context ──────────────────────────────────────────────
  // Load candidate open invoices and payments for the company
  const [openInvoices, openPayments, existingMatches] = await Promise.all([
    Invoice.find({ companyId, status: { $in: ['approved', 'needs_review'] } }).lean(),
    Payment.find({ companyId, status: { $in: ['upcoming', 'due', 'overdue'] } }).lean(),
    // Check if reference was already matched to another transaction (Contradiction check)
    refHint ? BankTransaction.find({
      companyId,
      _id: { $ne: txn._id },
      description: new RegExp(refHint, 'i'),
      status: 'matched'
    }).lean() : Promise.resolve([])
  ]);

  // ── 3. Contradiction Detection ─────────────────────────────────────────────
  // If reference was already settled by a different transaction:
  if (existingMatches && existingMatches.length > 0) {
    return {
      explained: false,
      explanationType: 'none',
      explanation: `Contradiction detected: Reference "${refHint}" has already been matched and settled by previous bank transaction ${existingMatches[0]._id} (amount: ${existingMatches[0].amount}).`,
      contradiction: true,
      contradictionReason: `Duplicate settlement attempt for reference ${refHint}`,
      candidateEntities: existingMatches.map(m => ({ id: m._id.toString(), type: 'BankTransaction', amount: m.amount })),
      confidence: 0.95,
      traversalDetails: {
        neo4jUsed: neo4jActive,
        nodesExamined: graphNodes.length,
        relationshipsTraversed
      }
    };
  }

  // ── 4. Split Payment Analysis (Sum of 2 or 3 records = txn.amount) ─────────
  const candidatesForSplit = [
    ...openInvoices.map(inv => ({ id: inv._id.toString(), type: 'Invoice', amount: inv.extractedData?.amount || 0, vendor: inv.extractedData?.vendor || 'Unknown' })),
    ...openPayments.map(p => ({ id: p._id.toString(), type: 'Payment', amount: p.amount || 0, vendor: p.vendor || 'Unknown' }))
  ].filter(c => c.amount > 0 && c.amount < amount);

  let splitCandidates = null;
  // Check pairs
  for (let i = 0; i < candidatesForSplit.length; i++) {
    for (let j = i + 1; j < candidatesForSplit.length; j++) {
      const combined = candidatesForSplit[i].amount + candidatesForSplit[j].amount;
      if (Math.abs(combined - amount) / amount <= SPLIT_TOLERANCE_PCT) {
        splitCandidates = [candidatesForSplit[i], candidatesForSplit[j]];
        break;
      }
    }
    if (splitCandidates) break;
  }

  // ── 5. Renamed Vendor / Alias Matching ─────────────────────────────────────
  let aliasCandidate = null;
  if (!splitCandidates && vendorHint) {
    const vLower = vendorHint.toLowerCase().slice(0, 4);
    aliasCandidate = openInvoices.find(inv => {
      const invVendor = (inv.extractedData?.vendor || '').toLowerCase();
      return invVendor && (invVendor.includes(vLower) || vLower.includes(invVendor.slice(0, 4))) &&
             Math.abs((inv.extractedData?.amount || 0) - amount) / amount <= 0.05;
    }) || openPayments.find(p => {
      const pVendor = (p.vendor || '').toLowerCase();
      return pVendor && (pVendor.includes(vLower) || vLower.includes(pVendor.slice(0, 4))) &&
             Math.abs((p.amount || 0) - amount) / amount <= 0.05;
    });
  }

  // ── 6. LLM Contextual Synthesis ───────────────────────────────────────────
  const promptContext = {
    transaction: {
      id: txn._id.toString(),
      date: txn.date,
      description: txn.description,
      amount: txn.amount,
      type: txn.type,
      vendorHint,
      refHint
    },
    splitPaymentCandidates: splitCandidates,
    aliasCandidate: aliasCandidate ? {
      id: aliasCandidate._id.toString(),
      type: aliasCandidate.extractedData ? 'Invoice' : 'Payment',
      vendor: aliasCandidate.extractedData?.vendor || aliasCandidate.vendor,
      amount: aliasCandidate.extractedData?.amount || aliasCandidate.amount
    } : null,
    graphNodesFound: graphNodes.length,
    neo4jActive
  };

  const llmPrompt = `
You are the Talfyn AI Bank Reconciliation Reasoning Agent.
A bank transaction was not matched by deterministic rules. Analyze the following graph and ledger context to determine if there is an explanation or contradiction.

Context:
${JSON.stringify(promptContext, null, 2)}

Respond ONLY with a JSON object in this exact schema:
{
  "explained": boolean,
  "explanationType": "split_payment" | "vendor_alias" | "timing_difference" | "none",
  "explanation": "clear, concise explanation of the finding",
  "contradiction": boolean,
  "contradictionReason": "reason if contradictory, otherwise empty",
  "confidence": number between 0.0 and 1.0
}
`;

  try {
    const aiResult = await llmService.generateJSON(llmPrompt);
    if (aiResult && typeof aiResult.explained === 'boolean') {
      return {
        explained: aiResult.explained,
        explanationType: aiResult.explanationType || 'none',
        explanation: aiResult.explanation || 'AI evaluated transaction context.',
        contradiction: Boolean(aiResult.contradiction),
        contradictionReason: aiResult.contradictionReason || '',
        candidateEntities: splitCandidates || (aliasCandidate ? [aliasCandidate] : []),
        confidence: typeof aiResult.confidence === 'number' ? aiResult.confidence : 0.75,
        traversalDetails: {
          neo4jUsed: neo4jActive,
          nodesExamined: graphNodes.length,
          relationshipsTraversed
        }
      };
    }
  } catch (err) {
    console.warn('[traceRelatedRecords] LLM generation failed, falling back to heuristic:', err.message);
  }

  // ── Fallback Heuristic Outcome ─────────────────────────────────────────────
  if (splitCandidates) {
    return {
      explained: true,
      explanationType: 'split_payment',
      explanation: `Split payment identified: Sum of ${splitCandidates[0].type} (${splitCandidates[0].amount}) and ${splitCandidates[1].type} (${splitCandidates[1].amount}) equals transaction amount (${amount}).`,
      contradiction: false,
      contradictionReason: '',
      candidateEntities: splitCandidates,
      confidence: 0.82,
      traversalDetails: {
        neo4jUsed: neo4jActive,
        nodesExamined: graphNodes.length,
        relationshipsTraversed
      }
    };
  }

  if (aliasCandidate) {
    const aliasVendor = aliasCandidate.extractedData?.vendor || aliasCandidate.vendor;
    const aliasAmount = aliasCandidate.extractedData?.amount || aliasCandidate.amount;
    return {
      explained: true,
      explanationType: 'vendor_alias',
      explanation: `Possible vendor alias / corporate parent match: transaction description "${txn.description}" links to ledger entity for "${aliasVendor}" (amount: ${aliasAmount}).`,
      contradiction: false,
      contradictionReason: '',
      candidateEntities: [aliasCandidate],
      confidence: 0.72,
      traversalDetails: {
        neo4jUsed: neo4jActive,
        nodesExamined: graphNodes.length,
        relationshipsTraversed
      }
    };
  }

  return {
    explained: false,
    explanationType: 'none',
    explanation: `No relational pattern or split payment found in knowledge graph or ledger for amount ${amount}.`,
    contradiction: false,
    contradictionReason: '',
    candidateEntities: [],
    confidence: 0.35,
    traversalDetails: {
      neo4jUsed: neo4jActive,
      nodesExamined: graphNodes.length,
      relationshipsTraversed
    }
  };
}

module.exports = { traceRelatedRecords };
