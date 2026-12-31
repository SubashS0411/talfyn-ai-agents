'use strict';

/**
 * gatherEvidence.js
 *
 * Tier-2 relational evidence gathering for suspected fraud.
 * Queries Neo4j (via services/neo4jService.js) and cross-ledger records
 * to discover shared beneficiary accounts, rapid velocity chains,
 * duplicate claims, and prior dispute history.
 *
 * Synthesizes gathered evidence and produces an actionable human-ready
 * recommendation via the local Qwen LLM (services/llmService.js).
 */

const neo4jService = require('../../services/neo4jService');
const llmService   = require('../../services/llmService');
const BankTransaction = require('../../models/BankTransaction');
const Payment         = require('../../models/Payment');
const Invoice         = require('../../models/Invoice');

/**
 * Gather graph & ledger evidence for a flagged transaction.
 *
 * @param {Object} txn            - Mongoose transaction document
 * @param {Object} anomalyResult  - Output from scoreAnomaly (riskScore, severity, indicators)
 * @returns {Promise<Object>}     - { title, description, evidence, recommendation, confidence }
 */
async function gatherEvidence(txn, anomalyResult) {
  const companyId = txn.companyId ? txn.companyId.toString() : '';
  const amount = Number(txn.amount) || 0;
  const description = txn.description || '';
  const vendor = txn.vendor || txn.extractedData?.vendor || description;
  const txnIdStr = txn._id.toString();

  let neo4jUsed = false;
  let graphNodes = [];
  const evidenceList = [];

  // Seed initial evidence from anomaly detection indicators
  for (const ind of anomalyResult.indicators) {
    evidenceList.push({
      type: ind.category,
      name: ind.name,
      description: ind.detail,
      weight: ind.weight,
      source: 'ANOMALY_HEURISTICS'
    });
  }

  // ── 1. Query Neo4j Knowledge Graph ──────────────────────────────────────────
  try {
    const isNeo4jHealthy = await neo4jService.isHealthy();
    if (isNeo4jHealthy) {
      neo4jUsed = true;

      // 1A. Traverse 2-hop neighborhood of this node
      try {
        const related = await neo4jService.findRelated(txnIdStr, 'BankTransaction', 2);
        if (related && related.length > 0) {
          graphNodes = graphNodes.concat(related);
          evidenceList.push({
            type: 'GRAPH_RELATIONSHIP',
            name: 'SUBGRAPH_CLUSTER_FOUND',
            description: `Neo4j traversal identified ${related.length} linked nodes within 2 hops.`,
            details: related.map(n => ({ id: n.id, labels: n.labels, rels: n.relationshipTypes })),
            source: 'NEO4J'
          });
        }
      } catch {
        // Transaction node may not yet be in Neo4j
      }

      // 1B. Query for shared vendor nodes
      if (vendor) {
        const vendorNodes = await neo4jService.findByVendor(vendor.slice(0, 6), companyId);
        if (vendorNodes && vendorNodes.length > 1) {
          evidenceList.push({
            type: 'GRAPH_PATTERN',
            name: 'SHARED_VENDOR_NETWORK',
            description: `Found ${vendorNodes.length} nodes associated with vendor pattern "${vendor.slice(0, 6)}".`,
            details: vendorNodes.map(v => ({ id: v.id, properties: v.properties })),
            source: 'NEO4J'
          });
        }
      }
    }
  } catch (err) {
    console.warn('[gatherEvidence] Neo4j traversal skipped (offline/error):', err.message);
  }

  // ── 2. Query MongoDB Cross-Ledger Context ──────────────────────────────────
  try {
    // Check for prior disputes for this vendor
      const mongoose = require('mongoose');
      const validTxnId = mongoose.Types.ObjectId.isValid(txn._id);
      const [disputedPayments, recentSameAmount] = await Promise.all([
        Payment.find({
          companyId,
          vendor: new RegExp(vendor.slice(0, 6), 'i'),
          status: 'disputed'
        }).limit(5).lean(),
        validTxnId ? BankTransaction.find({
          companyId,
          _id: { $ne: txn._id },
          amount
        }).sort({ createdAt: -1 }).limit(5).lean() : Promise.resolve([])
      ]);

    if (disputedPayments.length > 0) {
      evidenceList.push({
        type: 'HISTORICAL_DISPUTE',
        name: 'PRIOR_DISPUTED_TRANSACTIONS',
        description: `Vendor "${vendor}" has ${disputedPayments.length} prior disputed payment record(s) on file.`,
        details: disputedPayments.map(p => ({ id: p._id, amount: p.amount, date: p.createdAt })),
        source: 'MONGODB_LEDGER'
      });
    }

    if (recentSameAmount.length > 0) {
      evidenceList.push({
        type: 'DUPLICATE_FREQUENCY',
        name: 'IDENTICAL_AMOUNT_HISTORY',
        description: `Found ${recentSameAmount.length} other transaction(s) with identical amount of $${amount}.`,
        details: recentSameAmount.map(t => ({ id: t._id, description: t.description, date: t.date })),
        source: 'MONGODB_LEDGER'
      });
    }
  } catch (err) {
    console.warn('[gatherEvidence] Ledger query warning:', err.message);
  }

  // ── 3. LLM Actionable Recommendation Synthesis ─────────────────────────────
  const promptContext = {
    transaction: {
      id: txnIdStr,
      vendor,
      amount,
      description,
      date: txn.date || txn.createdAt
    },
    riskScore: anomalyResult.riskScore,
    severity: anomalyResult.severity,
    evidenceGathered: evidenceList,
    neo4jUsed
  };

  const llmPrompt = `
You are the Senior Fraud & Risk Investigation AI for Talfyn AI.
Analyze the following flagged financial transaction and evidence to produce an actionable investigation report.

Context:
${JSON.stringify(promptContext, null, 2)}

Respond ONLY with a JSON object in this exact schema:
{
  "title": "Concise headline (e.g. 'Suspected Structuring and Typosquatted Vendor Alert: ₹4,950')",
  "description": "2-3 sentences explaining the core risk factors discovered and why this was flagged",
  "recommendation": "Concrete, actionable mitigation steps for human reviewers (e.g. 'Freeze transaction immediately. Place account on hold and verify beneficiary credentials.')",
  "confidence": number between 0.0 and 1.0
}
`;

  try {
    const aiResult = await llmService.generateJSON(llmPrompt);
    if (aiResult && aiResult.title && aiResult.recommendation) {
      return {
        title: aiResult.title,
        description: aiResult.description || `Transaction flagged with risk score ${anomalyResult.riskScore}/100.`,
        evidence: evidenceList,
        recommendation: aiResult.recommendation,
        confidence: typeof aiResult.confidence === 'number' ? aiResult.confidence : 0.88,
        graphNodesFound: graphNodes.length,
        neo4jUsed
      };
    }
  } catch (err) {
    console.warn('[gatherEvidence] LLM synthesis failed, using deterministic template:', err.message);
  }

  // ── Deterministic Fallback Recommendation ──────────────────────────────────
  const primaryAnomaly = anomalyResult.indicators[0]?.name || 'SUSPICIOUS_ACTIVITY';
  let defaultRec = `Freeze payment release immediately. Contact ${vendor} through official phone directory to verify bank account details and invoice validity before approval.`;

  if (anomalyResult.indicators.some(i => i.name === 'STRUCTURING_BELOW_THRESHOLD')) {
    defaultRec = `Hold disbursement. Review recent transactions for vendor "${vendor}" for structured smurfing patterns below ₹5,000 threshold. Escalate to Compliance Officer.`;
  } else if (anomalyResult.indicators.some(i => i.name === 'SUSPICIOUS_VENDOR_NAMING')) {
    defaultRec = `HALT TRANSACTION. Potential brand impersonation detected in vendor name "${vendor}". Do not disburse funds until vendor legal entity registration is independently validated.`;
  }

  return {
    title: `Fraud Alert: ${primaryAnomaly.replace(/_/g, ' ')} detected for ${vendor} (₹${amount})`,
    description: `Transaction of ₹${amount} scored risk level ${anomalyResult.riskScore}/100 based on ${anomalyResult.indicators.length} risk factor(s).`,
    evidence: evidenceList,
    recommendation: defaultRec,
    confidence: 0.85,
    graphNodesFound: graphNodes.length,
    neo4jUsed
  };
}

module.exports = { gatherEvidence };
